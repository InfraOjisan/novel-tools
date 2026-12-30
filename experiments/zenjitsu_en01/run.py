"""前日譚の場面を英語で書かせる。使い方: python3 run.py [モデル短縮名 ...]"""
import json,os,sys,time,urllib.request,urllib.error,concurrent.futures as cf
H=os.path.dirname(os.path.abspath(__file__)); K=os.environ.get("NANOGPT_API_KEY","00000000-0000-4000-8000-000000000000")
M={"garnetV2":("Gemma-4-31B-GarnetV2",{"temperature":1.0,"min_p":0.05}),
"garnet":("gemma-4-31b-it-garnet",{"temperature":1.0,"min_p":0.05}),
"meromero2":("Gemma-4-31B-MeroMero-v2",{"temperature":0.9,"min_p":0.05}),
"garnet6":("gemma-4-31b-it-garnet",{"temperature":1.0,"min_p":0.05}),
"garnetV26":("Gemma-4-31B-GarnetV2",{"temperature":1.0,"min_p":0.05}),
"k1v5":("Gemma-4-31B-K1-v5",{"temperature":0.9,"min_p":0.05}),
"antislop":("qwen/qwen3.8-27b-antislop",{"temperature":0.9})}
P=open(H+"/brief_en.md").read()
def one(n,i):
    f=f"{H}/out/{n}_{i}.json"
    if os.path.exists(f): return f"{n}_{i} 済み"
    mid,s=M[n]; b=json.dumps({"model":mid,"max_tokens":16000,"messages":[{"role":"user","content":P}],**s}).encode(); e=""
    for t in range(4):
        t0=time.time()
        try:
            r=urllib.request.Request("https://nano-gpt.com/api/subscription/v1/chat/completions",b,{"Authorization":"Bearer "+K,"Content-Type":"application/json","User-Agent":"novel-tools"})
            d=json.load(urllib.request.urlopen(r,timeout=240)); c=d["choices"][0]; x=(c["message"].get("content") or "").strip()
            if len(x.split())<300: e=f"短い {len(x.split())}語 {c.get('finish_reason')}"; continue
            json.dump({"model":mid,"settings":s,"finish":c.get("finish_reason"),"usage":d.get("usage"),"sec":round(time.time()-t0),"text":x},open(f,"w"),ensure_ascii=False,indent=1)
            return f"{n}_{i} {len(x.split())}語 {c.get('finish_reason')} {time.time()-t0:.0f}秒"
        except urllib.error.HTTPError as x: e=f"{x.code} {x.read()[:120]}"
        except Exception as x: e=repr(x)[:120]
        time.sleep(20)
    return f"{n}_{i} 失敗 {e}"
def lane(n): 
    for i in (1,2): print(one(n,i),flush=True)
if __name__=="__main__":
    with cf.ThreadPoolExecutor(4) as x: list(x.map(lane,sys.argv[1:] or M))
