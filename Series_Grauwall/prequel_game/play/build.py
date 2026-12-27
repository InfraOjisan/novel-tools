"""cards.yaml から cards.js を作る。--single を付けると、絵も入れた一枚の HTML も書き出す。
python3 build.py            → cards.js（play/index.html を開けば遊べる）
python3 build.py --single 出力先.html
"""
import base64, json, pathlib, re, sys
import yaml

HERE = pathlib.Path(__file__).parent
D = yaml.safe_load((HERE / "../cards/cards.yaml").read_text())
TOPIC = {k: v["名"].replace("ルル", "頭巾の娘") for k, v in D["話題"].items()}  # 画面に名前は出さない
# 裏づけと見分けは作り手用なので、画面には渡さない
data = {
    "topics": TOPIC,
    "places": {k: {"name": p["名"], "ruby": p["紅玉"]} for k, p in D["場所"].items()},
    "cards": [{"id": c["id"], "title": c["題"], "who": c["話し手"].split("（")[0], "fig": None if c["絵"] == "なし" else c["絵"],
               "when": c["いつ"], "sure": c["確かさ"], "text": c["台詞"].strip(), "mind": c["受け止め"]} for c in D["札"]],
}
(HERE / "cards.js").write_text("// build.py が ../cards/cards.yaml から書き出したもの。直すときは cards.yaml を直す\nconst CARDS = "
                               + json.dumps(data, ensure_ascii=False, indent=1) + ";\nif (typeof module !== 'undefined') module.exports = CARDS;\n")
if "--single" in sys.argv:
    out = pathlib.Path(sys.argv[sys.argv.index("--single") + 1])
    html = (HERE / "index.html").read_text()
    html = re.sub(r'<script src="([\w.]+)"></script>', lambda m: "<script>\n" + (HERE / m[1]).read_text() + "</script>", html)
    used = sorted(set(re.findall(r"'(\d\d_\w+)'", (HERE / "core.js").read_text() + (HERE / "story.js").read_text())))
    figs = sorted({c["fig"] for c in data["cards"] if c["fig"]} | {"roujin", "gorm", "zukin"} | set(re.findall(r"fig: '(\w+)'", (HERE / "story.js").read_text())))
    files = [f"bg/{b}.jpg" for b in used] + [f"chara/{f}.png" for f in figs] + [f"ui/{p.name}" for p in sorted((HERE / "../art/ui").glob("*.png"))]
    mime = {"jpg": "image/jpeg", "png": "image/png"}
    art = {f: f"data:{mime[f[-3:]]};base64," + base64.b64encode((HERE / "../art" / f).read_bytes()).decode() for f in files}
    html = html.replace("const ART = null;", "const ART = " + json.dumps(art, indent=0) + ";")
    out.write_text(html)
    print(out, f"{out.stat().st_size / 1e6:.1f} MB")
