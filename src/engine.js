// Motor dos simulados: monta questões a partir do banco de afirmativas,
// controla a fila de revisão e corrige. Não depende de React nem do navegador.
import t01 from "./data/t01.js";
import t02 from "./data/t02.js";
import t03 from "./data/t03.js";
import t04 from "./data/t04.js";
import t05 from "./data/t05.js";
import t06 from "./data/t06.js";
import t07 from "./data/t07.js";
import t08 from "./data/t08.js";
import t09 from "./data/t09.js";
import t10 from "./data/t10.js";
import CTX from "./data/ctx.js";
import FIXAS from "./data/fixas.js";
import { paraFala } from "./fala.js";

export const TEXTOS = [
  ["Araujo e Frigotto (2015)", "Araujo e Frigotto (2015), em “Práticas pedagógicas e ensino integrado”"],
  ["Ciavatta (2023)", "Ciavatta (2023), em “História da Educação Profissional: esperanças, lutas e (in)dependências”"],
  ["Duarte (2010)", "Duarte (2010), em “O debate contemporâneo das teorias pedagógicas”"],
  ["Frigotto (2007)", "Frigotto (2007), em “A relação da educação profissional e tecnológica com a universalização da educação básica”"],
  ["Kuenzer e Grabowski (2016)", "Kuenzer e Grabowski (2016), em “A produção do conhecimento no campo da Educação Profissional no regime de acumulação flexível”"],
  ["Cruz e Santos (2022)", "Cruz e Santos (2022), em “A escola única do trabalho e a experiência educacional de Moisey M. Pistrak”"],
  ["Leite e Borges", "Leite e Borges, em “Escola Única do Trabalho pós-Revolução Russa de 1917 e o trabalho como princípio educativo”"],
  ["Oliveira (2023)", "Oliveira (2023), em “O materialismo histórico e dialético e a pesquisa em educação”"],
  ["Souza, Brito e Coelho (2026)", "Souza, Brito e Coelho (2026), em “Normativas, memória e disputas de projetos formativos na EPT pós-LDB (1996-2026)”"],
  ["Souza e Dalvi (2026)", "Souza e Dalvi (2026), em “Pedagogia Histórico-Crítica e Institutos Federais”"],
];

// Banco: id estável = texto-grupo-v (não muda quando novas afirmativas forem acrescentadas no fim)
export const AT = {};
const POR_TEXTO = [t01, t02, t03, t04, t05, t06, t07, t08, t09, t10].map((arr, t) => {
  const ordem = [];
  const ids = arr.map(([v, g, s, j]) => {
    if (!ordem.includes(g)) ordem.push(g);
    const id = `${t}-${g}-${v}`;
    if (AT[id]) throw new Error("Afirmativa duplicada: " + id);
    AT[id] = { id, t, v: !!v, g, s, j };
    return id;
  });
  return { ids, ordem };
});
export const TOTAL_AFIRMATIVAS = Object.keys(AT).length;
export const TOTAL_FIXAS = FIXAS.length;

// Blocos de contexto (áudio) que cada questão fixa usa
const CTX_FIXAS = { fx01: [1], fx02: [2], fx03: [4], fx04: [2, 3, 4], fx05: [2], fx06: [5], fx07: [4], fx08: [4], fx09: [3, 4], fx10: [4] };

export const novoEstado = () => ({ use: {}, seen: {}, fixUsed: {}, queue: [], hist: [], exam: null, last: null });

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
export const shuf = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Escolhe n afirmativas (v = verdadeiras ou falsas) do texto t, preferindo as menos vistas
// e evitando grupos já usados na mesma questão.
function pick(S, t, v, n, grupos) {
  const out = [];
  const cands = POR_TEXTO[t].ids
    .filter((id) => AT[id].v === v)
    .map((id) => [id, (S.use[id] || 0) + Math.random() * 0.9])
    .sort((a, b) => a[1] - b[1]);
  for (const [id] of cands) {
    if (out.length === n) break;
    if (grupos.has(AT[id].g)) continue;
    grupos.add(AT[id].g);
    out.push(id);
  }
  return out;
}

const seqTxt = (m) => m.map((b) => (b ? "V" : "F")).join(" – ");
const romTxt = (m) => {
  const r = ["I", "II", "III", "IV"].filter((x, i) => m[i]);
  if (r.length === 4) return "I, II, III e IV";
  if (r.length === 1) return "apenas " + r[0];
  return "apenas " + r.slice(0, -1).join(", ") + " e " + r[r.length - 1];
};
const difs = (a, b) => a.filter((x, i) => x !== b[i]).length;

function montarAfirmativas(S, t) {
  for (let k = 0; k < 30; k++) {
    const tipo = rnd(["vf", "vf", "rom", "rom", "cor", "inc"]);
    const grupos = new Set();
    let at, opts, ans;
    if (tipo === "cor" || tipo === "inc") {
      const certa = pick(S, t, tipo === "cor", 1, grupos);
      const outras = pick(S, t, tipo !== "cor", 3, grupos);
      at = shuf([...certa, ...outras]);
      if (at.length < 4) continue;
      opts = at.map((id) => AT[id].s);
      ans = at.indexOf(certa[0]);
    } else {
      const nv = tipo === "vf" ? 1 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 4);
      at = shuf([...pick(S, t, true, nv, grupos), ...pick(S, t, false, 4 - nv, grupos)]);
      if (at.length < 4) continue;
      const m = at.map((id) => AT[id].v);
      const cands = [];
      for (let x = 0; x < 16; x++) {
        const c = [0, 1, 2, 3].map((b) => !!((x >> b) & 1));
        if (c.join() !== m.join() && (tipo === "vf" || c.some(Boolean))) cands.push(c);
      }
      cands.sort((a, b) => difs(a, m) - difs(b, m) + Math.random() - 0.5);
      const todas = shuf([m, ...cands.slice(0, 3)]);
      ans = todas.findIndex((c) => c.join() === m.join());
      opts = todas.map(tipo === "vf" ? seqTxt : romTxt);
    }
    const id = tipo + ":" + at.join("|");
    if (S.seen[id] && k < 29) continue;
    S.seen[id] = 1;
    at.forEach((a) => (S.use[a] = (S.use[a] || 0) + 1));
    return { id, t, tipo, at, opts, ans };
  }
  return null;
}

function montarFixa(S, t) {
  const livres = FIXAS.filter((f) => f.t === t && !S.fixUsed[f.id]);
  if (!livres.length) return null;
  const f = rnd(livres);
  S.fixUsed[f.id] = 1;
  return { id: f.id, t, tipo: "fixa", rotulo: f.tipo, st: f.st, opts: f.opts.slice(), ans: f.ans, com: f.com };
}

export function montarQuestao(S, t) {
  if (Math.random() < 0.15) {
    const f = montarFixa(S, t);
    if (f) return f;
  }
  return montarAfirmativas(S, t);
}

// Cria um simulado: até metade vem da fila de revisão (as mais antigas primeiro);
// o restante são questões novas, distribuídas de forma equilibrada entre os 10 textos.
export function novoSimulado(S, n, modo, texto = null) {
  // texto: índice de um texto da bibliografia (simulado só daquele texto) ou null (todos)
  const daFila = texto === null ? S.queue : S.queue.filter((q) => q.t === texto);
  const rev = daFila.slice(0, Math.floor(n / 2));
  const cnt = Array(10).fill(0);
  rev.forEach((q) => cnt[q.t]++);
  const novas = [];
  let ordem = [...Array(10).keys()], falhas = 0;
  while (novas.length < n - rev.length && falhas < 200) {
    ordem = ordem.sort((a, b) => cnt[a] - cnt[b] || Math.random() - 0.5);
    const t = texto === null ? ordem[0] : texto;
    const q = montarQuestao(S, t);
    cnt[t]++;
    if (q) novas.push(q); else falhas++;
  }
  const itens = shuf([...rev.map((q) => ({ q, rev: 1 })), ...novas.map((q) => ({ q, rev: 0 }))]).map((x) => ({
    ...x,
    perm: shuf([0, 1, 2, 3]),
    r: null,
    mk: 0,
  }));
  const num = S.hist.length + 1;
  S.exam = { num, n, modo, texto, itens, i: 0, inicio: Date.now(), fim: modo === "prova" ? Date.now() + n * 4 * 60000 : null };
  return S.exam;
}

export function corrigir(S) {
  const E = S.exam;
  if (!E) return null;
  const por = TEXTOS.map(() => [0, 0]);
  let ac = 0, rv = 0, rvac = 0;
  E.itens.forEach((x) => {
    x.ok = x.r !== null && x.perm[x.r] === x.q.ans;
    por[x.q.t][1]++;
    if (x.ok) { ac++; por[x.q.t][0]++; }
    const naFila = S.queue.findIndex((q) => q.id === x.q.id);
    if (x.rev) {
      rv++;
      if (x.ok) { rvac++; if (naFila >= 0) S.queue.splice(naFila, 1); }
      else if (naFila >= 0) { const [q] = S.queue.splice(naFila, 1); S.queue.push(q); } // volta para o fim da fila
    } else if (!x.ok && naFila < 0) S.queue.push(x.q);
  });
  const d = new Date();
  const dt = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  S.hist.push({ num: E.num, dt, n: E.n, modo: E.modo, texto: E.texto ?? null, ac, rv, rvac, por, min: Math.max(1, Math.round((Date.now() - E.inicio) / 60000)) });
  S.last = { ...E, por, ac, rv, rvac, fila: S.queue.length };
  S.exam = null;
  return S.last;
}

// ---------- Textos para exibição e para o áudio ----------
export function enunciado(q) {
  const ref = TEXTOS[q.t][1];
  if (q.tipo === "fixa") return { intro: q.st, itens: [], fecho: "" };
  if (q.tipo === "cor") return { intro: `Com base em ${ref}, assinale a alternativa correta.`, itens: [], fecho: "" };
  if (q.tipo === "inc") return { intro: `Com base em ${ref}, assinale a alternativa incorreta.`, itens: [], fecho: "" };
  const itens = q.at.map((a, k) => (q.tipo === "vf" ? "( ) " : ["I", "II", "III", "IV"][k] + ". ") + AT[a].s);
  return q.tipo === "vf"
    ? { intro: `Com base em ${ref}, assinale V (verdadeiro) ou F (falso).`, itens, fecho: "A sequência correta, de cima para baixo, é" }
    : { intro: `Com base em ${ref}, analise as afirmativas.`, itens, fecho: "Estão corretas" };
}

export function contextoAudio(q) {
  const C = CTX[q.t];
  let idx;
  if (q.tipo === "fixa") idx = CTX_FIXAS[q.id] || [];
  else {
    const ordem = POR_TEXTO[q.t].ordem;
    idx = C.blocos
      .map((b, i) => [i, ordem.indexOf(b[0][0]), ordem.indexOf(b[0][1])])
      .filter(([, a, z]) => q.at.some((id) => { const p = ordem.indexOf(AT[id].g); return p >= a && p <= z; }))
      .map(([i]) => i);
  }
  return falar([C.intro, ...idx.map((i) => C.blocos[i][1])].join(" "));
}

const falar = paraFala;
export function questaoAudio(q, perm) {
  const e = enunciado(q);
  const num = (s) => (q.tipo === "rom" ? s.replace(/\b(IV|III|II|I)\b/g, (r) => ({ I: "um", II: "dois", III: "três", IV: "quatro" })[r]) : s);
  const alts = perm.map((o, d) => `Alternativa ${"ABCD"[d]}: ${num(q.opts[o])}`).join(". ");
  const itens = e.itens.map((s, k) => `Afirmativa ${["um", "dois", "três", "quatro"][k]}: ` + s.replace(/^(\( \) |(IV|III|II|I)\. )/, "")).join(". ");
  return falar([e.intro, itens, e.fecho, alts].filter(Boolean).join(". "));
}

export function comentarioAudio(x) {
  const q = x.q, certa = "ABCD"[x.perm.indexOf(q.ans)];
  let s = `${x.ok ? "Você acertou." : "Você errou."} A resposta correta é a alternativa ${certa}. `;
  if (q.tipo === "fixa") s += q.com;
  else s += q.at.map((a) => `${AT[a].v ? "Verdadeira" : "Falsa"}: ${AT[a].s} ${AT[a].j}`).join(" ");
  return falar(s);
}

// ---------- Áudio gravado (voz Alex): cada fala é uma lista de clipes ----------
const NUM = ["um", "dois", "três", "quatro"];
const mascara = (q, txt) => q.tipo === "vf"
  ? txt.split(" – ").map((x) => (x === "V" ? 1 : 0)).join("")
  : [/\bI\b/, /\bII\b/, /\bIII\b/, /\bIV\b/].map((r) => (r.test(txt) ? 1 : 0)).join("");
const ESTEMAS = {
  cor: (ref) => `Com base em ${ref}, assinale a alternativa correta.`,
  inc: (ref) => `Com base em ${ref}, assinale a alternativa incorreta.`,
  vf: (ref) => `Com base em ${ref}, assinale verdadeiro ou falso em cada afirmativa.`,
  rom: (ref) => `Com base em ${ref}, analise as afirmativas.`,
};

export function contextoClips(q) {
  const C = CTX[q.t];
  let idx;
  if (q.tipo === "fixa") idx = CTX_FIXAS[q.id] || [];
  else {
    const ordem = POR_TEXTO[q.t].ordem;
    idx = C.blocos
      .map((b, i) => [i, ordem.indexOf(b[0][0]), ordem.indexOf(b[0][1])])
      .filter(([, a, z]) => q.at.some((id) => { const p = ordem.indexOf(AT[id].g); return p >= a && p <= z; }))
      .map(([i]) => i);
  }
  return [`c${q.t}-i`, ...idx.map((i) => `c${q.t}-${i}`)];
}

export function questaoClips(q, perm) {
  if (q.tipo === "fixa") return [`x-${q.id}-st`, ...perm.flatMap((o, d) => [`l-${d}`, `x-${q.id}-o${o}`])];
  const out = [`e${q.t}-${q.tipo}`];
  if (q.tipo === "vf" || q.tipo === "rom") {
    q.at.forEach((a, k) => out.push(`n-${k}`, `a-${a}`));
    out.push(`f-${q.tipo}`);
    perm.forEach((o, d) => out.push(`l-${d}`, `p-${q.tipo}-${mascara(q, q.opts[o])}`));
  } else perm.forEach((o, d) => out.push(`l-${d}`, `a-${q.at[o]}`));
  return out;
}

export function comentarioClips(x) {
  const q = x.q;
  const out = [x.ok ? "v-ok" : "v-no", `v-c${x.perm.indexOf(q.ans)}`];
  if (q.tipo === "fixa") out.push(`x-${q.id}-com`);
  else q.at.forEach((a) => out.push(AT[a].v ? "v-V" : "v-F", `a-${a}`, `j-${a}`));
  return out;
}

// Lista de todos os clipes com o texto a narrar (usada pelo gerador de áudio).
export function todosOsClipes() {
  const L = [];
  const add = (k, t, grupo) => L.push({ k, t: paraFala(t), grupo });
  CTX.forEach((C, t) => { add(`c${t}-i`, C.intro, `contexto${t + 1}`); C.blocos.forEach((b, i) => add(`c${t}-${i}`, b[1], `contexto${t + 1}`)); });
  TEXTOS.forEach((T, t) => Object.entries(ESTEMAS).forEach(([tipo, f]) => add(`e${t}-${tipo}`, f(T[1]), "geral")));
  add("f-vf", "A sequência correta, de cima para baixo, é:", "geral");
  add("f-rom", "Estão corretas:", "geral");
  NUM.forEach((n, k) => add(`n-${k}`, `Afirmativa ${n}.`, "geral"));
  "ABCD".split("").forEach((l, d) => { add(`l-${d}`, `Alternativa ${l}.`, "geral"); add(`v-c${d}`, `A resposta correta é a alternativa ${l}.`, "geral"); });
  for (let x = 0; x < 16; x++) {
    const m = [0, 1, 2, 3].map((b) => (x >> b) & 1);
    add(`p-vf-${m.join("")}`, m.map((v) => (v ? "verdadeira" : "falsa")).join(", ") + ".", "geral");
    if (x) {
      const r = NUM.filter((_, i) => m[i]);
      add(`p-rom-${m.join("")}`, (r.length === 4 ? "um, dois, três e quatro" : "apenas " + (r.length === 1 ? r[0] : r.slice(0, -1).join(", ") + " e " + r[r.length - 1])) + ".", "geral");
    }
  }
  add("v-ok", "Você acertou.", "geral");
  add("v-no", "Você errou.", "geral");
  add("v-V", "Verdadeira.", "geral");
  add("v-F", "Falsa.", "geral");
  FIXAS.forEach((f) => {
    add(`x-${f.id}-st`, f.st.replace(/\n/g, " "), "geral");
    f.opts.forEach((o, i) => add(`x-${f.id}-o${i}`, o, "geral"));
    add(`x-${f.id}-com`, f.com, "geral");
  });
  Object.values(AT).forEach((a) => { add(`a-${a.id}`, a.s, `texto${a.t + 1}`); add(`j-${a.id}`, a.j, `texto${a.t + 1}`); });
  return L;
}
