# Narra res/*.json (cada parte vira um MP3) assim que aparecem. Para quando existe aud/FIM e não há pendentes.
import os, re, json, time, subprocess, numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
M=os.environ.get("VOZ_ALEX_MODELOS","scripts/audio/modelos/"); R="scripts/biblio/resumos/"; A="scripts/biblio/cache/"
OUT="public/biblio/"
o=ort.SessionOptions(); o.intra_op_num_threads=2
tts=Kokoro.from_session(ort.InferenceSession(M+"kokoro-v1.0.onnx",o,providers=["CPUExecutionProvider"]),M+"voices-v1.0.bin")
def frases(t):
    fs=re.split(r"(?<=[.!?;:])\s+",t); out=[]; cur=""
    for f in fs:
        if len(cur)+len(f)<260: cur=(cur+" "+f).strip()
        else:
            if cur: out.append(cur)
            cur=f
    if cur: out.append(cur)
    return out
while True:
    pend=[]
    for n in sorted(os.listdir(R)):
        if not n.endswith(".json"): continue
        k=n[:-5]; j=A+k+".fala.json"
        if not os.path.exists(j) or os.path.getmtime(j)<os.path.getmtime(R+n):
            subprocess.run(["node","scripts/biblio/falar.mjs",R+n,j],check=True)
        for i,p in enumerate(json.load(open(j))):
            mp3=f"{OUT}{k}-p{i+1}.mp3"
            if not os.path.exists(mp3) or os.path.getmtime(mp3)<os.path.getmtime(j): pend.append((mp3,p["fala"]))
    if not pend:
        if os.path.exists(A+"FIM"): break
        time.sleep(20); continue
    mp3,t=pend[0]; t0=time.time(); partes=[]
    for f in frases(t):
        s,r=tts.create(f,voice="pm_alex",speed=0.95,lang="pt-br"); partes+= [s,np.zeros(int(0.28*r),dtype=s.dtype)]
    a=np.concatenate(partes); pcm=(np.clip(a,-1,1)*32767).astype("<i2").tobytes()
    tmp=mp3[:-4]+".tmp.mp3"
    subprocess.run(["ffmpeg","-y","-v","error","-f","s16le","-ar",str(r),"-ac","1","-i","-","-c:a","libmp3lame","-b:a","48k",tmp],input=pcm,check=True)
    os.replace(tmp,mp3); print(os.path.basename(mp3),round(len(a)/r),"s em",round(time.time()-t0),"s",flush=True)
