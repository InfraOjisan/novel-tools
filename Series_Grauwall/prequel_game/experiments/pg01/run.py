#!/usr/bin/env python3
"""pg01 の実行：書き手モデルに正常ルートを書かせ（write）、別の会社の読者モデルに読ませる（read）。

  python3 run.py plan              # 誰が書き、誰が読むかを表示するだけ
  python3 run.py prompts           # 送る文面を out/prompts/ に書き出す（Hermes・agy・omp などに手で渡すとき）
  python3 run.py write [id ...]    # 書き手を呼ぶ。out/scenario_<id>.md がある書き手は飛ばす
  python3 run.py read  [id ...]    # 読者を呼ぶ。out/reader_<scenario>__<reader>.md がある組は飛ばす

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


def writers(ids=None):
    return [w for w in CFG["writers"] if (not ids or w["id"] in ids)]


def assign():
    """各シナリオに、書き手と別の会社の読者を readers_per_scenario 人ずつ、偏らないよう順に割り当てる。"""
    plan, turn = {}, 0
    readers = [r for r in CFG["readers"] if r["slug"]]
    for w in CFG["writers"]:
        cands = [r for r in readers if r["company"] != w["company"]]
        pick = []
        for i in range(len(cands)):
            r = cands[(turn + i) % len(cands)]
            if len(pick) < CFG["readers_per_scenario"]:
                pick.append(r)
        turn += 1
        plan[w["id"]] = pick
    return plan


def save(path, text, meta):
    path.parent.mkdir(exist_ok=True)
    path.write_text(text, encoding="utf-8")
    log = OUT / "runs.jsonl"
    with log.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"file": path.name, **meta}, ensure_ascii=False) + "\n")


def main():
    cmd, ids = (sys.argv[1] if len(sys.argv) > 1 else "plan"), sys.argv[2:]
    pack = (HERE / "INPUT_PACK.md").read_text(encoding="utf-8")
    rpack = (HERE / "READER_PACK.md").read_text(encoding="utf-8")
    plan = assign()
    if cmd == "plan":
        for w in CFG["writers"]:
            print(f"{w['id']:8} slug={w['slug'] or '（未設定）':32} 読者: {', '.join(r['id'] for r in plan[w['id']])}")
    elif cmd == "prompts":
        d = OUT / "prompts"
        d.mkdir(parents=True, exist_ok=True)
        (d / "writer.md").write_text(fill("writer.md", INPUT_PACK=pack), encoding="utf-8")
        print(f"{d / 'writer.md'}（読者の文面は、シナリオができてから read が組み立てる）")
    elif cmd == "write":
        for w in writers(ids):
            out = OUT / f"scenario_{w['id']}.md"
            if not w["slug"] or out.exists():
                print(f"飛ばす: {w['id']}")
                continue
            print(f"書く: {w['id']} ({w['slug']})")
            text, meta = call(w["slug"], fill("writer.md", INPUT_PACK=pack), "writer")
            save(out, text, {"role": "writer", "id": w["id"], "slug": w["slug"], **meta})
    elif cmd == "read":
        for w in writers(ids):
            sc = OUT / f"scenario_{w['id']}.md"
            if not sc.exists():
                continue
            for r in plan[w["id"]]:
                out = OUT / f"reader_{w['id']}__{r['id']}.md"
                if out.exists():
                    continue
                print(f"読む: {r['id']} ← {w['id']}")
                prompt = fill("reader.md", READER_PACK=rpack, SCENARIO=sc.read_text(encoding="utf-8"))
                text, meta = call(r["slug"], prompt, "reader")
                save(out, text, {"role": "reader", "id": r["id"], "scenario": w["id"], "slug": r["slug"], **meta})
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
