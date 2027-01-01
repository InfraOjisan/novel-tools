"""章の指示 brief/chNN.md を場面ごとに MeroMero v2 へ渡し、en/chNN.md に書き出す。使い方: python3 write.py ch01
場面は「=== SCENE」で区切る。途中まで書けていれば続きから。書き直すときは raw/chNN.json を消す。"""
import json,os,sys,time,urllib.request,urllib.error
H=os.path.dirname(os.path.abspath(__file__)); c=sys.argv[1]
KEY=os.environ.get("NANOGPT_API_KEY","00000000-0000-4000-8000-000000000000")  # クラウド環境では通信の途中で本物に替わる
MODEL="Gemma-4-31B-MeroMero-v2"
head,*sc=[x.strip() for x in open(f"{H}/brief/{c}.md").read().split("=== SCENE")]
head=head or open(f"{H}/brief/_共通.md").read().strip()  # 章に前書きがなければ共通の指示を使う
f=f"{H}/raw/{c}.json"; got=json.load(open(f)) if os.path.exists(f) else []
NUDGE="\n\n(About 450 words. Not a list of short statements: let sentences run on and join up, let small talk wander, give him one dry observation nobody asked for, and let the reader see the room or the road.)"
def ask(m,least=300):
    best=""; short=0   # 短い答えが3回続いたら、その中で一番長いものを採る
    for t in range(12):
        try:
            b=json.dumps({"model":MODEL,"temperature":0.9,"min_p":0.05,"max_tokens":6000,"messages":m}).encode()
            r=urllib.request.Request("https://nano-gpt.com/api/subscription/v1/chat/completions",b,{"Authorization":"Bearer "+KEY,"Content-Type":"application/json","User-Agent":"novel-tools"})
            a=json.load(urllib.request.urlopen(r,timeout=240))["choices"][0]; x=(a["message"].get("content") or "").strip()
            if a.get("finish_reason")=="stop" and len(x.split())>=least: return x
            e=f"{len(x.split())}語 {a.get('finish_reason')}"
            if a.get("finish_reason")=="stop":
                best=max(best,x,key=len); short+=1
                if short>=3: return best
        except urllib.error.HTTPError as x: e=x.code
        except Exception as x: e=repr(x)[:80]
        print("再試行",e,flush=True); time.sleep(15)
    sys.exit("書けませんでした")
m=[]
for i,s in enumerate(sc):
    m.append({"role":"user","content":(head+"\n\n" if i==0 else "")+f"SCENE {i+1} of {len(sc)}:\n{s}"+("" if "VERY SHORT" in s else NUDGE)})
    if i>=len(got): got.append(ask(m,90 if "VERY SHORT" in s else 300)); json.dump(got,open(f,"w"),ensure_ascii=False,indent=1); print(i+1,len(got[i].split()),"語",flush=True)
    m.append({"role":"assistant","content":got[i]})
open(f"{H}/en/{c}.md","w").write("\n\n* * *\n\n".join(got)+"\n")
