import json,sys,base64,urllib.request,concurrent.futures as C
S=" Photorealistic, natural light, fine film grain, muted winter colours, medieval low-fantasy world, no text, no lettering, no signature, no modern objects."
P={
"kitamon":"Book cover, vertical composition. The north gate of an old walled city at dawn in early winter: a tall weathered grey stone wall with two square watchtowers flanking a heavy iron-studded wooden gate standing half open. Seen from outside. A lone man past fifty in a plain worn travelling coat with a small backpack, seen from behind and small in the frame, walks away from the gate toward the viewer's side road, a narrow frozen dirt road. Light snow, bare moorland, empty pale sky in the upper third.",
"ibara":"Book cover, vertical composition. Close view of a waist-high thicket of dry thorny thistle scrub with many small bright red spiny burrs, dusted with fresh snow, on a wide desolate winter moor. Behind it, out of focus, a narrow road and one old stone milestone. A single line of footprints leads away through the snow. Overcast dawn light, the red burrs are the only strong colour, empty pale sky in the upper third.",
"sakaba":"Book cover, vertical composition. Winter evening in an old river port town built on a slope: a small riverside tavern of dark timber and stone with warm yellow lamplight in its windows, mossy stone steps going down to the black river, a small wooden boat tied at the bottom. Above it, rows of lit windows climb the hill. At the foot of the steps a lone traveller in a worn coat, seen from behind, looks up at the light. Light snow, blue dusk, empty dark sky in the upper third."}
M={"z-image-turbo":"1024*1536","chroma":"1024x1536"}
def f(a):
    k,m=a
    d={"model":m,"prompt":P[k]+S,"size":M[m],"n":1,"response_format":"b64_json"}
    q=urllib.request.Request("https://nano-gpt.com/v1/images/generations",json.dumps(d).encode(),{"Content-Type":"application/json","Authorization":"Bearer 00000000-0000-4000-8000-000000000000","User-Agent":"Mozilla/5.0"})
    try:
        r=json.load(urllib.request.urlopen(q,timeout=170)); x=r["data"][0]
        b=base64.b64decode(x["b64_json"]) if x.get("b64_json") else urllib.request.urlopen(x["url"]).read()
        open(f"{k}_{m}.png","wb").write(b); return k,m,len(b),{x:y for x,y in r.items() if x!="data"}
    except urllib.error.HTTPError as e: return k,m,e.code,e.read()[:300]
    except Exception as e: return k,m,repr(e)
J=[(k,m) for k in P for m in M] if len(sys.argv)<2 else [tuple(sys.argv[1:3])]
with C.ThreadPoolExecutor(3) as x:
    for r in x.map(f,J): print(r,flush=True)
