#!/usr/bin/env python3
"""pg01 の実行：書き手モデルに正常ルートを書かせ（write）、別の会社の読者モデルに読ませる（read）。

  python3 run.py plan              # 見つかったシナリオと、それぞれを誰が読むかを表示するだけ
  python3 run.py prompts           # 書き手の文面を out/prompts/writer.md に書き出す
  python3 run.py reader-prompts    # 読者の文面を out/prompts/reader/<シナリオ>__<読者>.md に書き出す（ハーネスに手で渡すとき）
  python3 run.py read  [id ...]    # 読者を OpenRouter で呼ぶ。out/readers/<シナリオ>__<読者>.md がある組は飛ばす

- シナリオは out/<ハーネス>/scenario_<モデル>_<推論の強さ>.md（例 out/omp/scenario_kimi31p_high.md）から自動で見つける。
  拡張子が欠けたもの（.m など）も拾う。シナリオの id はファイル名の scenario_ より後ろ（例 kimi31p_high）。
- 読者の答えは out/readers/<シナリオ id>__<読者 id>.md に置く（手で動かしたときも同じ名前で置く）。

- 前提：先に build_pack.py で INPUT_PACK.md / READER_PACK.md を作る。
- API：OpenRouter（OpenAI 互換）。キーは環境変数 OPENROUTER_API_KEY、なければ上の階層の .env を探す。
- 標準ライブラリだけで動く。
"""
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
CFG = json.loads((HERE / "models.json").read_text(encoding="utf-8"))
BASE = os.environ.get("NOVEL_LLM_BASE_URL", "https://openrouter.ai/api/v1")


def api_key():
    if os.environ.get("OPENROUTER_API_KEY"):
        return os.environ["OPENROUTER_API_KEY"]
    for d in [HERE, *HERE.parents]:
        env = d / ".env"
        if env.exists():
            for line in env.read_text(encoding="utf-8").splitlines():
                k, _, v = line.partition("=")
                if k.strip() in ("OPENROUTER_API_KEY", "NOVEL_PROVIDER_APIKEY") and v.strip():
                    return v.strip().strip('"').strip("'")
    sys.exit("OPENROUTER_API_KEY が見つかりません")


def call(slug, prompt, role):
    body = json.dumps({
        "model": slug,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": CFG["temperature"][role],
        "max_tokens": CFG["max_tokens"][role],
    }).encode()
    req = urllib.request.Request(BASE + "/chat/completions", data=body, headers={
        "Authorization": "Bearer " + api_key(), "Content-Type": "application/json"})
    for attempt in range(3):
        try:
            t0 = time.time()
            with urllib.request.urlopen(req, timeout=1200) as r:
                data = json.loads(r.read())
            text = data["choices"][0]["message"]["content"]
            usage = data.get("usage", {})
            return text, {"sec": round(time.time() - t0), **usage}
        except Exception as e:  # 一時的な失敗は二回まで投げ直す
            print(f"  失敗 {attempt + 1}/3: {e}", file=sys.stderr)
            time.sleep(10 * (attempt + 1))
    raise SystemExit(f"{slug} を三回呼べませんでした")


def fill(tmpl, **kw):
    t = (HERE / "prompts" / tmpl).read_text(encoding="utf-8")
    for k, v in kw.items():
        t = t.replace("{" + k + "}", v)
    return t


def scenarios(ids=None):
    """out/ の下の scenario_* を探す。返すのは [(id, path, company)]。"""
    found = []
    for p in sorted(OUT.glob("**/scenario_*")):
        if p.is_dir() or "prompts" in p.parts:
            continue
        sid = p.name[len("scenario_"):].split(".")[0]
        model = sid.split("_")[0]
        comp = CFG["companies"].get(model, "?" + model)
        if not ids or sid in ids or model in ids:
            found.append((sid, p, comp))
    return found


def assign(scs):
    """各シナリオに、書き手と別の会社の読者を readers_per_scenario 人ずつ、読む本数が偏らないよう割り当てる。"""
    load = {r["id"]: 0 for r in CFG["readers"]}
    plan = {}
    for sid, _, comp in scs:
        cands = sorted((r for r in CFG["readers"] if r["company"] != comp), key=lambda r: (load[r["id"]], r["id"]))
        pick = cands[:CFG["readers_per_scenario"]]
        for r in pick:
            load[r["id"]] += 1
        plan[sid] = pick
    return plan, load


def save(path, text, meta):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    log = OUT / "runs.jsonl"
    with log.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"file": path.name, **meta}, ensure_ascii=False) + "\n")


def main():
    cmd, ids = (sys.argv[1] if len(sys.argv) > 1 else "plan"), sys.argv[2:]
    rpack = (HERE / "READER_PACK.md").read_text(encoding="utf-8")
    scs = scenarios(ids)
    plan, load = assign(scs)
    if cmd == "plan":
        for sid, p, comp in scs:
            print(f"{sid:22} {comp:10} {len(p.read_text(encoding='utf-8')):6}字  読者: {', '.join(r['id'] for r in plan[sid])}")
        print("読む本数:", ", ".join(f"{k}={v}" for k, v in load.items()))
        unknown = [sid for sid, _, c in scs if c.startswith("?")]
        if unknown:
            print("会社が分からない（models.json の companies に足す）:", ", ".join(unknown))
    elif cmd == "prompts":
        d = OUT / "prompts"
        d.mkdir(parents=True, exist_ok=True)
        pack = (HERE / "INPUT_PACK.md").read_text(encoding="utf-8")
        (d / "writer.md").write_text(fill("writer.md", INPUT_PACK=pack), encoding="utf-8")
        print(d / "writer.md")
    elif cmd in ("reader-prompts", "read"):
        for sid, p, _ in scs:
            for r in plan[sid]:
                name = f"{sid}__{r['id']}.md"
                prompt = fill("reader.md", READER_PACK=rpack, SCENARIO=p.read_text(encoding="utf-8"))
                if cmd == "reader-prompts":
                    d = OUT / "prompts" / "reader"
                    d.mkdir(parents=True, exist_ok=True)
                    (d / name).write_text(prompt, encoding="utf-8")
                    continue
                out = OUT / "readers" / name
                if out.exists() or not r["slug"]:
                    print(f"飛ばす: {name}")
                    continue
                print(f"読む: {r['id']} ← {sid}")
                text, meta = call(r["slug"], prompt, "reader")
                save(out, text, {"role": "reader", "id": r["id"], "scenario": sid, "slug": r["slug"], **meta})
        if cmd == "reader-prompts":
            print(f"{OUT / 'prompts' / 'reader'} に書き出しました")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
