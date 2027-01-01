"""絵の上に空を継ぎ足し、題と副題を載せて 表紙.jpg を作る。使い方: python3 表紙を組む.py 絵.png 書体.ttf（Shippori Mincho SemiBold で作った）"""
import os,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
H=os.path.dirname(os.path.abspath(__file__)); W,T,UP=1600,2560,330
src=Image.open(sys.argv[1]).convert("RGB").resize((W,2400),Image.LANCZOS).crop((0,14,W,2400))
im=Image.new("RGB",(W,T))
im.paste(src.crop((0,10,W,70)).resize((W,UP+90)).filter(ImageFilter.GaussianBlur(40)),(0,0))
m=Image.linear_gradient("L").resize((W,60)); full=Image.new("L",src.size,255); full.paste(m,(0,0)); im.paste(src,(0,UP),full)
d=ImageDraw.Draw(im)
def yoko(s,y,z,sp):
    f=ImageFont.truetype(sys.argv[2],z); x=(W-sum(f.getlength(c) for c in s)-sp*(len(s)-1))/2
    for c in s: d.text((x,y),c,font=f,fill=(38,36,38)); x+=f.getlength(c)+sp
yoko("北門からの旅",90,170,34); yoko("グラウヴァル幕間",330,58,24)
im.save(f"{H}/表紙.jpg",quality=92)
