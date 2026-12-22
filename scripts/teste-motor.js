// Teste do motor: simula 100 simulados de 30 questões com ~60% de acerto.
import { novoEstado, novoSimulado, corrigir, AT, TOTAL_AFIRMATIVAS, contextoAudio, questaoAudio } from "../src/engine.js";
const S = novoEstado();
let repetidasNovas = 0, gruposRepetidos = 0, filaOk = true, maxCtx = 0;
const vistas = new Set();
for (let s = 1; s <= 100; s++) {
  const filaAntes = S.queue.map(q => q.id);
  const E = novoSimulado(S, 30, "estudo");
  const revs = E.itens.filter(x => x.rev).map(x => x.q.id);
  if (revs.length !== Math.min(15, filaAntes.length)) filaOk = false;
  for (const x of E.itens) {
    if (!x.rev) { if (vistas.has(x.q.id)) repetidasNovas++; vistas.add(x.q.id); }
    if (x.q.at) { const g = x.q.at.map(a => AT[a].g); if (new Set(g).size !== g.length) gruposRepetidos++; }
    maxCtx = Math.max(maxCtx, contextoAudio(x.q).length);
    x.r = Math.random() < 0.6 ? x.perm.indexOf(x.q.ans) : (x.perm.indexOf(x.q.ans) + 1) % 4;
  }
  const R = corrigir(S);
  // regra da fila: revisadas e acertadas saem; erradas permanecem
  for (const x of R.itens) {
    const na = S.queue.some(q => q.id === x.q.id);
    if (x.ok && na) filaOk = false;
    if (!x.ok && !na) filaOk = false;
  }
  if ([1, 2, 3, 10, 50, 100].includes(s)) console.log(`S${s}: ${R.ac}/30, revisão ${R.rvac}/${R.rv}, fila ${S.queue.length}`);
}
const usadas = Object.keys(S.use).length;
console.log({ TOTAL_AFIRMATIVAS, usadas, questoesDistintas: vistas.size, repetidasNovas, gruposRepetidos, filaOk, maxCtxCaracteres: maxCtx });
const ex = novoSimulado(S, 10, "estudo").itens[0];
console.log("\nExemplo de áudio da questão:\n" + questaoAudio(ex.q, ex.perm).slice(0, 500));
console.log("\nExemplo de contexto:\n" + contextoAudio(ex.q).slice(0, 400));
