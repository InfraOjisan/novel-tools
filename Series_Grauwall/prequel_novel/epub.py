"""ja/chNN.md から縦書きEPUBを作る（Novel_base の make_epub.py を仮の作品フォルダで動かす）。使い方: python3 epub.py"""
import glob,json,os,shutil,subprocess,tempfile
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(H))
with tempfile.TemporaryDirectory() as T:
    for d in("tools","chapters","output","canon"): os.makedirs(f"{T}/{d}")
    shutil.copy(f"{R}/Novel_base/tools/make_epub.py",f"{T}/tools/")
    ch=sorted(glob.glob(f"{H}/ja/ch*.md"))
    for f in ch: open(f"{T}/chapters/{os.path.basename(f)}","w").write(open(f).read().replace("\n　","\n"))
    open(f"{T}/canon/CANON.md","w").write("タイトル：二十日あまり（試読）\n"); open(f"{T}/BRIEF.md","w").close()
    json.dump({"chapters":len(ch),"publish":{"ai_disclosure":"英語の下書き MeroMero v2（Gemma4 31B）、日本語 Gemini 4 Neon、指示と校正 Claude"}},open(f"{T}/config.json","w"),ensure_ascii=False)
    subprocess.run(["python3","tools/make_epub.py"],cwd=T,check=True)
    shutil.copy(glob.glob(f"{T}/output/*.epub")[0],f"{H}/二十日あまり_試読.epub")
