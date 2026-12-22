// Leitura em voz alta com a voz em português do próprio navegador (Web Speech API).
const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
export const temVoz = !!synth;

function vozPt() {
  const vs = synth.getVoices();
  return vs.find((v) => /pt-BR/i.test(v.lang) && /google|natural|online/i.test(v.name)) ||
    vs.find((v) => /pt-BR/i.test(v.lang)) || vs.find((v) => /^pt/i.test(v.lang)) || null;
}

// Divide em trechos curtos: alguns navegadores cortam falas longas.
function trechos(texto) {
  const frases = texto.match(/[^.!?;:]+[.!?;:]?/g) || [texto];
  const out = [];
  let atual = "";
  for (const f of frases) {
    if ((atual + f).length > 220 && atual) { out.push(atual.trim()); atual = ""; }
    atual += f;
  }
  if (atual.trim()) out.push(atual.trim());
  return out;
}

let fila = [], aoTerminar = null;
export function falar(texto, { velocidade = 1, onFim } = {}) {
  if (!synth) return;
  parar();
  fila = trechos(texto);
  aoTerminar = onFim;
  const voz = vozPt();
  const prox = () => {
    if (!fila.length) { const f = aoTerminar; aoTerminar = null; f && f(); return; }
    const u = new SpeechSynthesisUtterance(fila.shift());
    u.lang = "pt-BR";
    if (voz) u.voice = voz;
    u.rate = velocidade;
    u.onend = prox;
    u.onerror = prox;
    synth.speak(u);
  };
  prox();
}
export function parar() {
  if (!synth) return;
  fila = [];
  const f = aoTerminar; aoTerminar = null;
  synth.cancel();
  f && f();
}
if (synth) synth.onvoiceschanged = () => {};
