"""ja/chNN.md から縦書きEPUBを作る（Novel_base の make_epub.py を仮の作品フォルダで動かす）。使い方: python3 epub.py"""
import glob,json,os,re,shutil,subprocess,tempfile,zipfile
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(H))
with tempfile.TemporaryDirectory() as T:
    for d in("tools","chapters","output","canon"): os.makedirs(f"{T}/{d}")
    shutil.copy(f"{R}/Novel_base/tools/make_epub.py",f"{T}/tools/")
    ch=sorted(glob.glob(f"{H}/ja/ch*.md"))
    for f in ch: open(f"{T}/chapters/{os.path.basename(f)}","w").write(open(f).read().replace("\n　","\n"))
    open(f"{T}/canon/CANON.md","w").write("タイトル：北門からの旅　グラウヴァル幕間\n"); open(f"{T}/BRIEF.md","w").close()
    pic={}
    for k,n in(("cover_image","表紙"),("frontispiece_image","口絵")):   # 絵/ に置けば入る
        if os.path.exists(f"{H}/絵/{n}.jpg"): shutil.copy(f"{H}/絵/{n}.jpg",f"{T}/output/{k}.jpg"); pic[k]=f"output/{k}.jpg"
    json.dump({"chapters":len(ch),"publish":{**pic,"ai_disclosure":"英語の下書き MeroMero v2（Gemma4 31B）、日本語 Gemini 4 Neon、指示と校正 Claude、絵 Chroma"}},open(f"{T}/config.json","w"),ensure_ascii=False)
    subprocess.run(["python3","tools/make_epub.py"],cwd=T,check=True)
    shutil.copy(glob.glob(f"{T}/output/*.epub")[0],f"{H}/北門からの旅.epub")
# 絵/第N章の挿絵.jpg があれば、その章の前に一枚ものの頁として足す
E=f"{H}/北門からの旅.epub"; z=zipfile.ZipFile(E); f=[(i,z.read(i)) for i in z.infolist()]; z.close(); new=[]
for p in sorted(glob.glob(f"{H}/絵/第*章の挿絵.jpg")):
    n=int(re.search(r"第(\d+)章",p).group(1)); k=f"ill{n:02d}"
    front=next(d for i,d in f if i.filename=="OEBPS/frontis.xhtml").decode()
    new+=[(f"OEBPS/{k}.xhtml",front.replace("images/frontis.jpg",f"images/{k}.jpg").replace("口絵","挿絵").encode()),(f"OEBPS/images/{k}.jpg",open(p,"rb").read())]
    for j,(i,d) in enumerate(f):
        if i.filename=="OEBPS/content.opf":
            d=d.decode(); ref=f'<itemref idref="c{n}"/>'; assert ref in d
            d=d.replace(ref,f'<itemref idref="{k}"/>'+ref).replace("</manifest>",f'<item id="{k}-img" href="images/{k}.jpg" media-type="image/jpeg"/><item id="{k}" href="{k}.xhtml" media-type="application/xhtml+xml" properties="svg"/></manifest>')
            f[j]=(i,d.encode())
with zipfile.ZipFile(E,"w",zipfile.ZIP_DEFLATED) as z:
    for i,d in f: z.writestr(i,d)   # mimetype は先頭・無圧縮のまま
    for a,d in new: z.writestr(a,d)
