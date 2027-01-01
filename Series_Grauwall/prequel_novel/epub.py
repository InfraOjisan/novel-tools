"""ja/chNN.md から縦書きEPUBを作る（Novel_base の make_epub.py を仮の作品フォルダで動かす）。使い方: python3 epub.py"""
import glob,json,os,shutil,subprocess,tempfile
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(H))
with tempfile.TemporaryDirectory() as T:
    for d in("tools","chapters","output","canon"): os.makedirs(f"{T}/{d}")
    shutil.copy(f"{R}/Novel_base/tools/make_epub.py",f"{T}/tools/")
    ch=sorted(glob.glob(f"{H}/ja/ch*.md"))
    for f in ch: open(f"{T}/chapters/{os.path.basename(f)}","w").write(open(f).read().replace("\n　","\n"))
    open(f"{T}/canon/CANON.md","w").write("タイトル：北門からの旅（試読）\n"); open(f"{T}/BRIEF.md","w").close()
    pic={}
    for k,n in(("cover_image","表紙"),("frontispiece_image","口絵")):   # 絵/ に置けば入る
        if os.path.exists(f"{H}/絵/{n}.jpg"): shutil.copy(f"{H}/絵/{n}.jpg",f"{T}/output/{k}.jpg"); pic[k]=f"output/{k}.jpg"
    json.dump({"chapters":len(ch),"publish":{**pic,"ai_disclosure":"英語の下書き MeroMero v2（Gemma4 31B）、日本語 Gemini 4 Neon、指示と校正 Claude、絵 Chroma"}},open(f"{T}/config.json","w"),ensure_ascii=False)
    subprocess.run(["python3","tools/make_epub.py"],cwd=T,check=True)
    shutil.copy(glob.glob(f"{T}/output/*.epub")[0],f"{H}/北門からの旅_試読.epub")
