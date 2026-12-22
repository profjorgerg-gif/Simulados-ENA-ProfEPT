"""Junta os clipes narrados (cache/*.wav) em poucos arquivos .mp3 e gera public/audio/clipes.json.
Assim o site tem só uns 21 arquivos de áudio (fácil de enviar pelo navegador ao GitHub).
Precisa do ffmpeg.  Uso:  python empacotar_audio.py"""
import json, os, shutil, subprocess, sys
import numpy as np, soundfile as sf

AQUI = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(AQUI, "cache")
SAIDA = os.path.join(AQUI, "..", "..", "public", "audio")
TAXA, PAUSA = 24000, 0.35
if not shutil.which("ffmpeg"):
    sys.exit("Instale o ffmpeg (Windows: winget install ffmpeg) e rode de novo.")
os.makedirs(SAIDA, exist_ok=True)

clipes = json.load(open(os.path.join(AQUI, "clipes.json"), encoding="utf-8"))
grupos = {}
for c in clipes:
    grupos.setdefault(c["grupo"], []).append(c["k"])

manifesto, faltam = {}, 0
silencio = np.zeros(int(PAUSA * TAXA), dtype=np.float32)
for g, ks in grupos.items():
    partes, pos = [silencio], PAUSA
    for k in ks:
        arq = os.path.join(CACHE, k + ".wav")
        if not os.path.exists(arq):
            faltam += 1
            continue
        s, taxa = sf.read(arq, dtype="float32")
        dur = len(s) / taxa
        manifesto[k] = [g, round(max(0, pos - 0.05), 3), round(dur + 0.1, 3)]
        partes += [s, silencio]
        pos += dur + PAUSA
    if len(partes) == 1:
        continue
    tmp = os.path.join(SAIDA, g + ".tmp.wav")
    sf.write(tmp, np.concatenate(partes), TAXA)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ac", "1", "-ar", "24000",
                    "-c:a", "libmp3lame", "-b:a", "48k", os.path.join(SAIDA, g + ".mp3")], check=True)
    os.remove(tmp)
    print(f"✔ {g}.mp3  ({pos / 60:.1f} min)")

json.dump({"voz": "Alex (Kokoro pm_alex)", "clipes": manifesto}, open(os.path.join(SAIDA, "clipes.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(f"\nPronto: {len(manifesto)} clipes em public/audio. Ainda sem narração: {faltam}.")
