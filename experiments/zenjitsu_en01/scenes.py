"""場面ごとに3回に分けて書かせる。前の場面の本文を会話として渡す。使い方: python3 scenes.py [モデル:本数目 ...]"""
import json,os,sys,time,urllib.request,urllib.error,concurrent.futures as cf
from run import M,K,P,H
P=P.replace("about 2,500 to 3,200 words","in three parts, about 900 to 1,200 words each")
HEAD="\n\nThe passage is written part by part. Take each part slowly, as a lived scene with dialogue and physical detail, not as a synopsis. Keep first person, past tense throughout. Write only the part asked for, then stop.\n\n"
MIN=int(os.environ.get("MIN","450"))
S=["Write PART ONE now: events 1 and 2 only, about 900 to 1,200 words. End at the sluice, with him counting the footsteps behind him for the second time.",
"Write PART TWO now: events 3 and 4 only, about 900 to 1,200 words. Begin from the moment the footsteps are no longer there. End with him on the boat going back up to Nebel.",
"Write PART THREE now: events 5 and 6 only, about 900 to 1,200 words. The conversation at the landing should take its time."]
def call(mid,s,msgs):
    e=""
    for t in range(6):
        try:
            b=json.dumps({"model":mid,"max_tokens":12000,"messages":msgs,**s}).encode()
            r=urllib.request.Request("https://nano-gpt.com/api/subscription/v1/chat/completions",b,{"Authorization":"Bearer "+K,"Content-Type":"application/json","User-Agent":"novel-tools"})
            c=json.load(urllib.request.urlopen(r,timeout=240))["choices"][0]; x=(c["message"].get("content") or "").strip()
            if len(x.split())>MIN and c.get("finish_reason")=="stop": return x
            e=f"{len(x.split())}語 {c.get('finish_reason')}"
        except urllib.error.HTTPError as x: e=f"{x.code}"
        except Exception as x: e=repr(x)[:80]
        print("  再試行",mid,e,flush=True); time.sleep(15)
    raise RuntimeError(e)
def go(a):
    n,i=a.split(":"); mid,s=M[n]; f=f"{H}/out/{n}_{i}.json"
    d=json.load(open(f)) if os.path.exists(f) else {"model":mid,"settings":s,"parts":[]}
    msgs=[]
    for k,q in enumerate(S):
        msgs.append({"role":"user","content":(P+HEAD if k==0 else "")+q})
        if k>=len(d["parts"]):
            try: d["parts"].append(call(mid,s,msgs))
            except RuntimeError as e: print(a,"失敗",e,flush=True); return
            json.dump(d,open(f,"w"),ensure_ascii=False,indent=1)
        msgs.append({"role":"assistant","content":d["parts"][k]})
    print(a,[len(x.split()) for x in d["parts"]],flush=True)
if __name__=="__main__":
    with cf.ThreadPoolExecutor(4) as x: list(x.map(lambda l:[go(a) for a in l.split(",")],sys.argv[1:]))  # カンマ区切りは順番に、空白区切りは並行に
