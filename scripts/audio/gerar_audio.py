"""Narra todos os clipes com a voz Alex (Kokoro pm_alex) em scripts/audio/cache/*.wav.
Pode ser interrompido e rodado de novo: pula o que já existe.
Uso:  python gerar_audio.py              (tudo)
      python gerar_audio.py contexto     (só os grupos que começam com "contexto")"""
import json, os, sys, time
import onnxruntime as ort, soundfile as sf
from kokoro_onnx import Kokoro

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELOS = os.environ.get("VOZ_ALEX_MODELOS", os.path.join(AQUI, "modelos"))
CACHE = os.path.join(AQUI, "cache")
os.makedirs(CACHE, exist_ok=True)
FILTRO = sys.argv[1] if len(sys.argv) > 1 else ""

opts = ort.SessionOptions()
opts.intra_op_num_threads = int(os.environ.get("THREADS", "0"))  # 0 = todos os núcleos
sess = ort.InferenceSession(os.path.join(MODELOS, "kokoro-v1.0.onnx"), opts, providers=["CPUExecutionProvider"])
tts = Kokoro.from_session(sess, os.path.join(MODELOS, "voices-v1.0.bin"))

def prioridade(g):
    return 0 if g.startswith("contexto") else 1 if g == "geral" else 2
clipes = json.load(open(os.path.join(AQUI, "clipes.json"), encoding="utf-8"))
clipes.sort(key=lambda c: (prioridade(c["grupo"]), c["grupo"]))
meus = [c for c in clipes if c["grupo"].startswith(FILTRO)]
t0, feitos = time.time(), 0
for c in meus:
    dest = os.path.join(CACHE, c["k"] + ".wav")
    if os.path.exists(dest):
        continue
    s, taxa = tts.create(c["t"], voice="pm_alex", speed=1.0, lang="pt-br")
    sf.write(dest + ".tmp.wav", s, taxa)
    os.replace(dest + ".tmp.wav", dest)
    feitos += 1
    if feitos % 25 == 0:
        print(f"{feitos} clipes em {int(time.time() - t0)} s", flush=True)
print(f"Concluído: {feitos} novos clipes", flush=True)
