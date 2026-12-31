"""neon/chNN_翻訳の頼み方.md を Gemini 4 Neon に渡し、raw/chNN_neon.md に書き出す。使い方: python3 neon.py ch01
Google AI Studio の従量枠を使う。使った量を表示する。クラウド環境では鍵は通信の途中で付く（Mac では GEMINI_API_KEY）。"""
import json,os,sys,urllib.request,urllib.error
H=os.path.dirname(os.path.abspath(__file__)); c=sys.argv[1]; o=f"{H}/raw/{c}_neon.md"
if os.path.exists(o): sys.exit(f"{o} がもうあります。訳し直すなら名前を変えてください。")
p=open(f"{H}/neon/{c}_翻訳の頼み方.md").read()
b=json.dumps({"model":"gemini-4-neon","messages":[{"role":"user","content":p}]}).encode()
r=urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",b,{"Authorization":"Bearer "+os.environ.get("GEMINI_API_KEY","00000000-0000-4000-8000-000000000000"),"Content-Type":"application/json"})
try: d=json.load(urllib.request.urlopen(r,timeout=280))
except urllib.error.HTTPError as e: sys.exit(f"{e.code} {e.read().decode()[:600]}")
x=d["choices"][0]; t=x["message"]["content"].strip(); open(o,"w").write(t+"\n")
print(x.get("finish_reason"),d.get("usage"),len(t),"字")
