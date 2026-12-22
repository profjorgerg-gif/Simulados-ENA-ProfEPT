// Toca as narrações gravadas com a voz Alex (arquivos em public/audio).
// Cada arquivo .mp3 junta vários clipes; clipes.json diz onde cada um começa e quanto dura.
// Se o áudio gravado não estiver disponível, usa a voz do navegador como reserva.
import { falar as falarNavegador, parar as pararNavegador, temVoz } from "./speech.js";

let manifesto = null, carregando = null;
const players = {};
let sessao = 0, atual = null, aoTerminar = null;

export function carregarAudio() {
  if (manifesto || carregando) return carregando;
  carregando = fetch("audio/clipes.json").then((r) => (r.ok ? r.json() : null)).then((m) => (manifesto = m)).catch(() => null);
  return carregando;
}
export const temAudio = () => temVoz || !!manifesto;

function player(arquivo) {
  if (!players[arquivo]) { players[arquivo] = new Audio(`audio/${arquivo}.mp3`); players[arquivo].preload = "auto"; }
  return players[arquivo];
}

export function parar() {
  sessao++;
  if (atual) { atual.pause(); atual = null; }
  pararNavegador();
  const f = aoTerminar; aoTerminar = null; f && f();
}

// clipes: lista de chaves; reserva: texto para a voz do navegador se faltar algum clipe
export async function tocar(clipes, reserva, { velocidade = 1, onFim } = {}) {
  parar();
  const minha = ++sessao;
  aoTerminar = onFim;
  await carregarAudio();
  if (minha !== sessao) return;
  if (!manifesto || clipes.some((k) => !manifesto.clipes[k])) {
    falarNavegador(reserva, { velocidade, onFim: () => { if (minha === sessao) { const f = aoTerminar; aoTerminar = null; f && f(); } } });
    return;
  }
  for (const k of clipes) {
    if (minha !== sessao) return;
    const [arq, ini, dur] = manifesto.clipes[k];
    const a = player(arq);
    atual = a;
    a.playbackRate = velocidade;
    await new Promise((ok) => {
      const fim = ini + dur;
      const vigia = () => {
        if (minha !== sessao) return ok();
        if (a.currentTime >= fim || a.ended) { a.pause(); return ok(); }
        setTimeout(vigia, 30);
      };
      const comecar = () => { a.currentTime = ini; a.play().then(() => setTimeout(vigia, 30)).catch(() => ok()); };
      if (a.readyState >= 1) comecar(); else a.addEventListener("loadedmetadata", comecar, { once: true });
    });
  }
  if (minha === sessao) { atual = null; const f = aoTerminar; aoTerminar = null; f && f(); }
}
