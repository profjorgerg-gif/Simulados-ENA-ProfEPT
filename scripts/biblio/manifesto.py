import json, os, subprocess, sys
R="scripts/biblio/resumos/"; B="public/biblio/"
man={}; faltam=0
for n in sorted(os.listdir(R)):
    if not n.endswith(".json"): continue
    k=n[:-5]; partes=[]
    for i,p in enumerate(json.load(open(R+n))):
        f=f"{k}-p{i+1}.mp3"
        if not os.path.exists(B+f): faltam+=1; continue
        d=float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",B+f],capture_output=True,text=True).stdout)
        partes.append({"titulo":p["titulo"],"arquivo":f,"dur":round(d,1)})
    man[k]=partes
json.dump(man,open(B+"manifesto.json","w"),ensure_ascii=False)
print("faltam",faltam,"| total min:",round(sum(p["dur"] for v in man.values() for p in v)/60,1))
