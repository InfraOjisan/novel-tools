"""Garnet 用。出来事の一覧を先に見せると一気に終わりまで書くので、一つずつ渡して6回に分ける。
使い方: python3 beats.py garnet6:1"""
import re,sys,scenes
head,rest=scenes.P.split("EVENTS, IN THIS ORDER"); ev,style=rest.split("\nSTYLE\n")
E=[x.strip() for x in re.split(r"\n(?=\d\. )",ev.strip())]; assert len(E)==6
scenes.P=head.replace("in three parts, about 900 to 1,200 words each","in six scenes, about 400 to 600 words each")+"STYLE\n"+style
scenes.HEAD="\n\nI will give you the scenes one at a time. Write only that scene, slowly, with dialogue and physical detail, in first person, past tense, then stop. Do not run ahead.\n\n"
scenes.S=[f"SCENE {i+1} of 6:\n{e[3:]}" for i,e in enumerate(E)]
if __name__=="__main__":
    for a in sys.argv[1:]: scenes.go(a)
