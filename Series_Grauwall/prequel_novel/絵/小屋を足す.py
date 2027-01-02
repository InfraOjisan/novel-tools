import json,base64,urllib.request,concurrent.futures as C,io
from PIL import Image
im=Image.open("kitamon_chroma.png").convert("RGB"); b=io.BytesIO(); im.save(b,"JPEG",quality=92)
U="data:image/jpeg;base64,"+base64.b64encode(b.getvalue()).decode()
E="Add one small humble old cottage of rough grey stone with a low thatched or shingled roof, a plain wooden door and a thin line of chimney smoke, built directly against the outside of the city wall, immediately beside the right-hand gate tower. It is a poor gatekeeper's house, much lower than the tower. Keep everything else exactly the same: the gate, the towers, the lone man seen from behind, the snow, the road, the pale sky, the light and the photographic style."
T="Book cover, vertical composition. The north gate of an old walled city in early winter, seen from outside: two tall square weathered grey stone watchtowers flank a heavy iron-studded wooden gate standing half open, long crenellated city wall. Built directly against the wall right beside the right-hand tower is one small humble old gatekeeper's cottage of rough stone with a low shingled roof, a plain wooden door, one small lit window and thin chimney smoke. A lone man past fifty in a plain worn long coat with a small backpack, seen from behind and small in the frame, stands on the snowy dirt road. Light snow, dry grass, empty pale overcast sky in the upper third. Photorealistic, natural light, fine film grain, muted winter colours, medieval low-fantasy world, no text, no lettering, no modern objects."
J=[("edit1",{"model":"qwen-image","prompt":E,"size":"auto","imageDataUrl":U}),("edit2",{"model":"qwen-image","prompt":E,"size":"auto","imageDataUrl":U}),("new1",{"model":"chroma","prompt":T,"size":"1024x1536"}),("new2",{"model":"chroma","prompt":T,"size":"1024x1536"})]
def f(a):
    k,d=a; d.update(n=1,response_format="b64_json")
    q=urllib.request.Request("https://nano-gpt.com/api/v1/images/generations",json.dumps(d).encode(),{"Content-Type":"application/json","Authorization":"Bearer 00000000-0000-4000-8000-000000000000","User-Agent":"Mozilla/5.0"})
    try:
        x=json.load(urllib.request.urlopen(q,timeout=100))["data"][0]
        open(k+".png","wb").write(base64.b64decode(x["b64_json"]) if x.get("b64_json") else urllib.request.urlopen(x["url"]).read()); return k,Image.open(k+".png").size
    except urllib.error.HTTPError as e: return k,e.code,e.read()[:300]
    except Exception as e: return k,repr(e)
with C.ThreadPoolExecutor(2) as p:
    for r in p.map(f,J): print(r,flush=True)
import os
s=Image.new("RGB",(1640,620))
for i,(k,_) in enumerate(J):
    if os.path.exists(k+".png"): s.paste(Image.open(k+".png").convert("RGB").resize((410,615)),(i*410,0))
s.save("sheet2.jpg")
