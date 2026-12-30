"""ja/*.md を場面で組み替え、縦書きEPUBにする（Novel_base の make_epub.py を仮の作品フォルダで動かす）"""
import json,os,shutil,subprocess,tempfile
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(H))
T=os.path.join(tempfile.mkdtemp(),"w")
for d in("tools","chapters","output","canon"): os.makedirs(f"{T}/{d}")
shutil.copy(f"{R}/Novel_base/tools/make_epub.py",f"{T}/tools/")
src={"い":"k1v5","ろ":"meromero2","は":"garnetV2"}
split={k:[s.strip() for s in open(f"{H}/ja/{v}.md").read().split("＊")] for k,v in src.items()}
land={"い":2,"ろ":2,"は":4}   # 船着き場の場面がどこから始まるか
ch=[(f"ネーベルの船着き場（{k}）",split[k][land[k]:]) for k in src]+[(f"ハウゼンの夜と川下り（{k}）",split[k][:land[k]]) for k in src]
for i,(t,b) in enumerate(ch,1): open(f"{T}/chapters/ch{i:02d}.md","w").write(f"# 第{i}章　{t}\n\n"+"\n\n＊\n\n".join(b))
open(f"{T}/canon/CANON.md","w").write("タイトル：前日譚の試し書き 三本\n"); open(f"{T}/BRIEF.md","w").write("")
json.dump({"chapters":6,"publish":{"ai_disclosure":"英語の本文は三つのAIモデル、日本語への仕上げは Claude Opus 5.6。モデル名は RESULT の末尾。"}},open(f"{T}/config.json","w"),ensure_ascii=False)
r=subprocess.run(["python3","tools/make_epub.py"],cwd=T,capture_output=True,text=True); print(r.stdout[-400:],r.stderr[-600:])
for f in os.listdir(f"{T}/output"):
    if f.endswith(".epub"): shutil.copy(f"{T}/output/{f}",f"{H}/前日譚の試し書き三本.epub")
