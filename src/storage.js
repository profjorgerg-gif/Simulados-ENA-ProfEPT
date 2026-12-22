// Salvamento e cadastro.
// Com Firebase configurado: login Google, perfis (professor/administrador, pendente/liberado/bloqueado)
// e progresso de cada pessoa no Firestore. Sem configuração: modo local, no navegador, sem login.
import { firebaseConfig } from "./firebaseConfig.js";
import { ADMIN_EMAILS } from "./config.js";
import { novoEstado } from "./engine.js";

export const temFirebase = !!firebaseConfig.apiKey;
const CHAVE = "ena27-simulados-v1";
let fb = null;

async function F() {
  if (fb) return fb;
  const [{ initializeApp }, auth, store] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
  const app = initializeApp(firebaseConfig);
  fb = { auth, s: store, a: auth.getAuth(app), db: store.getFirestore(app) };
  return fb;
}

// ---------- Login ----------
export async function observarUsuario(cb) {
  if (!temFirebase) return cb(null);
  const f = await F();
  return f.auth.onAuthStateChanged(f.a, cb);
}
export async function entrar() {
  const f = await F();
  const p = new f.auth.GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  await f.auth.signInWithPopup(f.a, p);
}
export async function sair() { const f = await F(); await f.auth.signOut(f.a); }

// ---------- Perfis ----------
export const ehAdminPrincipal = (user) => !!user?.email && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(user.email.toLowerCase());

// Cria o cadastro na primeira entrada (pendente) e acompanha mudanças em tempo real
// (assim que o administrador libera, a tela do professor abre sozinha).
export async function observarPerfil(user, cb, erro) {
  const f = await F();
  const ref = f.s.doc(f.db, "perfis", user.uid);
  const snap = await f.s.getDoc(ref);
  const principal = ehAdminPrincipal(user);
  if (!snap.exists()) {
    await f.s.setDoc(ref, {
      nome: user.displayName || "", email: user.email || "", foto: user.photoURL || "",
      status: principal ? "liberado" : "pendente", papel: principal ? "admin" : "professor",
      criado: f.s.serverTimestamp(), ultimoAcesso: f.s.serverTimestamp(),
    });
  } else {
    const d = snap.data();
    if (principal && (d.papel !== "admin" || d.status !== "liberado")) await f.s.updateDoc(ref, { papel: "admin", status: "liberado" });
    else await f.s.updateDoc(ref, { nome: user.displayName || d.nome || "", foto: user.photoURL || "", ultimoAcesso: f.s.serverTimestamp() }).catch(() => {});
  }
  return f.s.onSnapshot(ref, (s) => cb(s.exists() ? { uid: user.uid, ...s.data() } : null), erro);
}

export async function observarPerfis(cb) {
  const f = await F();
  return f.s.onSnapshot(f.s.collection(f.db, "perfis"), (q) => {
    const l = q.docs.map((d) => ({ uid: d.id, ...d.data() }));
    l.sort((a, b) => (a.status === "pendente" ? 0 : 1) - (b.status === "pendente" ? 0 : 1) || (a.nome || "").localeCompare(b.nome || ""));
    cb(l);
  });
}
export async function atualizarPerfil(uid, campos) { const f = await F(); await f.s.updateDoc(f.s.doc(f.db, "perfis", uid), campos); }
export async function excluirPerfil(uid) { const f = await F(); await f.s.deleteDoc(f.s.doc(f.db, "perfis", uid)); }

export async function resumoDe(uid) {
  const f = await F();
  const snap = await f.s.getDoc(f.s.doc(f.db, "progresso", uid));
  if (!snap.exists()) return { feitos: 0, media: null, fila: 0 };
  const S = JSON.parse(snap.data().dados || "{}");
  const h = S.hist || [];
  return { feitos: h.length, media: h.length ? Math.round((h.reduce((s, x) => s + x.ac / x.n, 0) / h.length) * 100) : null, fila: (S.queue || []).length };
}

// ---------- Progresso ----------
const completar = (S) => ({ ...novoEstado(), ...(S || {}) });
export async function carregar(user) {
  if (user) {
    const f = await F();
    const snap = await f.s.getDoc(f.s.doc(f.db, "progresso", user.uid));
    return snap.exists() ? completar(JSON.parse(snap.data().dados || "null")) : novoEstado();
  }
  try { return completar(JSON.parse(localStorage.getItem(CHAVE))); } catch { return novoEstado(); }
}

let timer = null;
export function salvar(user, S, imediato) {
  const fazer = async () => {
    const dados = JSON.stringify(S);
    if (user) {
      const f = await F();
      await f.s.setDoc(f.s.doc(f.db, "progresso", user.uid), { dados, atualizado: f.s.serverTimestamp() });
    } else {
      try { localStorage.setItem(CHAVE, dados); } catch {}
    }
  };
  clearTimeout(timer);
  if (imediato) return fazer().catch((e) => console.error("Falha ao salvar", e));
  timer = setTimeout(() => fazer().catch((e) => console.error("Falha ao salvar", e)), 1200);
}

// ---------- Suporte ----------
// Cada chamado é um documento suporte/{codigo}. As mensagens ficam numa lista (usuário e administrador).
const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const novoCodigo = () => "SUP-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => LETRAS[b % LETRAS.length]).join("");

export async function abrirChamado(user, dados) {
  const f = await F();
  const codigo = novoCodigo();
  await f.s.setDoc(f.s.doc(f.db, "suporte", codigo), {
    codigo, uid: user.uid, nome: user.displayName || "", email: user.email || "",
    categoria: dados.categoria, assunto: dados.assunto, contexto: dados.contexto || {},
    status: "aberto", lidoUsuario: true, lidoAdmin: false,
    criado: f.s.serverTimestamp(), atualizado: f.s.serverTimestamp(),
    mensagens: [{ de: "usuario", nome: user.displayName || user.email || "", texto: dados.texto, em: Date.now() }],
  });
  return codigo;
}
// Chamados da própria pessoa (ou todos, para o administrador), em tempo real
export async function observarChamados(user, todos, cb, erro) {
  const f = await F();
  const col = f.s.collection(f.db, "suporte");
  const q = todos ? col : f.s.query(col, f.s.where("uid", "==", user.uid));
  return f.s.onSnapshot(q, (r) => {
    const l = r.docs.map((d) => ({ id: d.id, ...d.data() }));
    l.sort((a, b) => (b.atualizado?.toMillis?.() || 0) - (a.atualizado?.toMillis?.() || 0));
    cb(l);
  }, erro);
}
export async function responderChamado(ch, autor, texto, comoAdmin, status) {
  const f = await F();
  const msg = { de: comoAdmin ? "admin" : "usuario", nome: autor, texto, em: Date.now() };
  const campos = { mensagens: [...(ch.mensagens || []), msg], atualizado: f.s.serverTimestamp() };
  if (comoAdmin) Object.assign(campos, { status: status || "respondido", lidoUsuario: false, lidoAdmin: true });
  else Object.assign(campos, { status: "aberto", lidoAdmin: false, lidoUsuario: true });
  await f.s.updateDoc(f.s.doc(f.db, "suporte", ch.id), campos);
}
export async function atualizarChamado(id, campos) {
  const f = await F();
  await f.s.updateDoc(f.s.doc(f.db, "suporte", id), campos);
}
export async function excluirChamado(id) { const f = await F(); await f.s.deleteDoc(f.s.doc(f.db, "suporte", id)); }
