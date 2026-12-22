import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { abrirChamado, observarChamados, responderChamado, atualizarChamado, excluirChamado } from "./storage.js";

// Suporte: o usuário abre chamados com código (SUP-XXXXXX) e acompanha as respostas;
// o administrador responde, muda a situação, imprime/salva e prepara o texto para enviar ao Claude.
export const CATEGORIAS = ["Acesso e cadastro", "Simulados e questões", "Áudio", "Ouvir a bibliografia", "Erro ou travamento", "Sugestão", "Outro"];
const SITUACAO = { aberto: "Aberto", analise: "Em análise", respondido: "Respondido", fechado: "Fechado" };
const SITE = "https://profjorgerg-gif.github.io/Simulados-ENA-ProfEPT/";
const REPO = "profjorgerg-gif/Simulados-ENA-ProfEPT";

const dataHora = (v) => {
  const d = v?.toDate ? v.toDate() : typeof v === "number" ? new Date(v) : null;
  return d ? d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "–";
};
const naoLidos = (l, admin) => l.filter((c) => (admin ? !c.lidoAdmin && c.status !== "fechado" : !c.lidoUsuario)).length;

// Contador para o botão do cabeçalho
export function useChamados(user, admin) {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!user) return;
    let parar_ = null, vivo = true;
    observarChamados(user, admin, (l) => vivo && setLista(l), (e) => console.error(e)).then((u) => { parar_ = u; if (!vivo) u(); });
    return () => { vivo = false; parar_ && parar_(); };
  }, [user, admin]);
  return { lista, pendentes: naoLidos(lista, admin) };
}

function contextoTecnico(extra) {
  return {
    versao: typeof __VERSAO__ !== "undefined" ? __VERSAO__ : "",
    navegador: navigator.userAgent,
    tela: `${window.innerWidth}x${window.innerHeight}`,
    endereco: location.href,
    ...extra,
  };
}

function Conversa({ ch }) {
  return (
    <ol className="sup-msgs">
      {(ch.mensagens || []).map((m, i) => (
        <li key={i} className={m.de === "admin" ? "sup-msg admin" : "sup-msg"}>
          <p className="small"><b>{m.de === "admin" ? "Administrador" : m.nome || "Usuário"}</b> · {dataHora(m.em)}</p>
          <p className="sup-texto">{m.texto}</p>
        </li>
      ))}
    </ol>
  );
}

// ---------- Usuário ----------
export function SuporteUsuario({ user, lista, contexto }) {
  const [form, setForm] = useState({ categoria: CATEGORIAS[0], assunto: "", texto: "" });
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [aberto, setAberto] = useState(null);
  const [resp, setResp] = useState("");

  // marca como lida a resposta que a pessoa abriu
  useEffect(() => {
    const ch = lista.find((c) => c.id === aberto);
    if (ch && !ch.lidoUsuario) atualizarChamado(ch.id, { lidoUsuario: true }).catch(() => {});
  }, [aberto, lista]);

  const enviar = async (e) => {
    e.preventDefault();
    if (!form.assunto.trim() || form.texto.trim().length < 10) { setAviso("Preencha o assunto e descreva o problema (pelo menos 10 caracteres)."); return; }
    setEnviando(true); setAviso("");
    try {
      const codigo = await abrirChamado(user, { ...form, assunto: form.assunto.trim(), texto: form.texto.trim(), contexto: contextoTecnico(contexto) });
      setForm({ categoria: CATEGORIAS[0], assunto: "", texto: "" });
      setAviso(`Chamado ${codigo} enviado. Guarde este código; a resposta do administrador aparece aqui.`);
      setAberto(codigo);
    } catch (err) {
      console.error(err);
      setAviso(`Não foi possível enviar (${err.code || err.message}). Tente de novo em instantes.`);
    }
    setEnviando(false);
  };
  const responder = async (ch) => {
    if (resp.trim().length < 2) return;
    await responderChamado(ch, user.displayName || user.email, resp.trim(), false).catch((e) => setAviso(e.code || String(e)));
    setResp("");
  };

  return (
    <div className="sup">
      <h2 className="sup-h">Suporte</h2>
      <p className="sup-intro">Descreva a dúvida ou o problema. Você recebe um código de atendimento e acompanha a resposta do administrador nesta página.</p>
      <form className="sup-form" onSubmit={enviar}>
        <label>Tipo<select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>
          {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Assunto<input value={form.assunto} maxLength={120} onChange={(e) => setForm({ ...form, assunto: e.target.value })} placeholder="Ex.: o áudio da questão não toca" /></label>
        <label>Mensagem<textarea rows={5} maxLength={5000} value={form.texto} onChange={(e) => setForm({ ...form, texto: e.target.value })}
          placeholder="Conte o que aconteceu, em qual tela e, se puder, o que você esperava que acontecesse." /></label>
        <p className="small">Junto com a mensagem vão dados técnicos que ajudam a investigar: navegador, tamanho da tela e a tela em que você estava.</p>
        <button className="pri" disabled={enviando}>{enviando ? "Enviando…" : "Enviar chamado"}</button>
      </form>
      {aviso && <p className="sup-aviso" role="status">{aviso}</p>}

      <h3 className="sup-h3">Meus chamados</h3>
      {lista.length === 0 && <p className="small">Você ainda não abriu nenhum chamado.</p>}
      <div className="sup-lista">
        {lista.map((ch) => (
          <section key={ch.id} className={ch.lidoUsuario ? "sup-item" : "sup-item novo"}>
            <button className="sup-cab" onClick={() => setAberto(aberto === ch.id ? null : ch.id)} aria-expanded={aberto === ch.id}>
              <span className="sup-cod">{ch.codigo}</span>
              <span className="sup-ass">{ch.assunto}</span>
              <span className={`sup-st ${ch.status}`}>{!ch.lidoUsuario ? "Nova resposta" : SITUACAO[ch.status]}</span>
            </button>
            {aberto === ch.id && (
              <div className="sup-corpo">
                <p className="small">{ch.categoria} · aberto em {dataHora(ch.criado)}</p>
                <Conversa ch={ch} />
                {ch.status !== "fechado" ? (
                  <div className="sup-resp">
                    <textarea rows={3} maxLength={5000} value={resp} onChange={(e) => setResp(e.target.value)} placeholder="Escreva uma resposta ou complemento" aria-label="Resposta" />
                    <div className="row">
                      <button className="pri" onClick={() => responder(ch)}>Enviar</button>
                      <button onClick={() => atualizarChamado(ch.id, { status: "fechado", atualizado: new Date() })}>Marcar como resolvido</button>
                    </div>
                  </div>
                ) : <p className="small">Chamado encerrado. Se o problema voltar, abra um novo.</p>}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

// ---------- Administrador ----------
function textoParaClaude(ch) {
  const c = ch.contexto || {};
  const msgs = (ch.mensagens || []).map((m) => `[${dataHora(m.em)}] ${m.de === "admin" ? "Administrador" : "Usuário"}: ${m.texto}`).join("\n\n");
  return [
    `Chamado de suporte da plataforma Simulados ENA 2027 (site ${SITE}, repositório GitHub ${REPO}).`,
    "",
    `Código: ${ch.codigo}`,
    `Aberto em: ${dataHora(ch.criado)} · Situação: ${SITUACAO[ch.status] || ch.status}`,
    `Usuário: ${ch.nome || "(sem nome)"} <${ch.email}>`,
    `Tipo: ${ch.categoria}`,
    `Assunto: ${ch.assunto}`,
    "",
    "Mensagens:",
    msgs,
    "",
    "Dados técnicos:",
    ...Object.entries(c).map(([k, v]) => `- ${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`),
    "",
    "Por favor, averigue o problema. Se for falha da plataforma, explique a causa e proponha a correção.",
    "No fim, escreva uma resposta curta e cordial, em português, para eu enviar ao usuário.",
  ].join("\n");
}

export function SuporteAdmin({ user, lista }) {
  const [filtro, setFiltro] = useState("abertos");
  const [aberto, setAberto] = useState(null);
  const [resp, setResp] = useState({});
  const [aviso, setAviso] = useState("");
  const [imprimir, setImprimir] = useState(null); // lista de ids a imprimir

  useEffect(() => {
    if (!imprimir) return;
    document.body.classList.add("sup-imprimindo");
    const fim = () => { document.body.classList.remove("sup-imprimindo"); setImprimir(null); };
    window.addEventListener("afterprint", fim, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => { clearTimeout(t); window.removeEventListener("afterprint", fim); document.body.classList.remove("sup-imprimindo"); };
  }, [imprimir]);

  const abrir = (ch) => {
    setAberto(aberto === ch.id ? null : ch.id);
    if (!ch.lidoAdmin) atualizarChamado(ch.id, { lidoAdmin: true }).catch(() => {});
  };
  const vis = lista.filter((c) => filtro === "todos" || (filtro === "abertos" ? c.status === "aberto" || c.status === "analise" : c.status === filtro));
  const n = (f) => lista.filter((c) => (f === "abertos" ? c.status === "aberto" || c.status === "analise" : c.status === f)).length;

  const responder = async (ch, status) => {
    const t = (resp[ch.id] || "").trim();
    if (t.length < 2) { setAviso("Escreva a resposta antes de enviar."); return; }
    try {
      await responderChamado(ch, "Administrador", t, true, status);
      setResp({ ...resp, [ch.id]: "" }); setAviso(`Resposta enviada para ${ch.codigo}.`);
    } catch (e) { setAviso(`Não foi possível enviar (${e.code || e.message}).`); }
  };
  const paraClaude = async (ch) => {
    const txt = textoParaClaude(ch);
    let copiou = false;
    try { await navigator.clipboard.writeText(txt); copiou = true; } catch {}
    window.open("https://claude.ai/new?q=" + encodeURIComponent(txt), "_blank", "noopener");
    if (ch.status === "aberto") atualizarChamado(ch.id, { status: "analise", atualizado: new Date() }).catch(() => {});
    setAviso(copiou
      ? `Texto do chamado ${ch.codigo} copiado e o Claude aberto em outra aba. Se o texto não aparecer lá, cole com Ctrl+V. Depois copie a resposta e envie ao usuário aqui.`
      : `O Claude foi aberto em outra aba com o chamado ${ch.codigo}. Depois copie a resposta e envie ao usuário aqui.`);
  };
  const baixar = (ch) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([textoParaClaude(ch)], { type: "text/plain;charset=utf-8" }));
    a.download = `Suporte ${ch.codigo}.txt`; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div className="sup">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
        <h2 className="sup-h">Suporte: chamados</h2>
        {vis.length > 0 && <button onClick={() => setImprimir(vis.map((c) => c.id))}>Imprimir / salvar PDF desta lista</button>}
      </div>
      <div className="row" style={{ margin: "10px 0 16px" }}>
        {[["abertos", "Abertos"], ["respondido", "Respondidos"], ["fechado", "Fechados"], ["todos", "Todos"]].map(([f, r]) => (
          <button key={f} className={filtro === f ? "pri" : ""} onClick={() => setFiltro(f)}>{r} ({f === "todos" ? lista.length : n(f)})</button>
        ))}
      </div>
      {aviso && <p className="sup-aviso" role="status">{aviso}</p>}
      {vis.length === 0 && <p>Nenhum chamado nesta lista.</p>}

      <div className="sup-lista">
        {vis.map((ch) => (
          <section key={ch.id} className={!ch.lidoAdmin && ch.status !== "fechado" ? "sup-item novo" : "sup-item"} data-id={ch.id}>
            <button className="sup-cab" onClick={() => abrir(ch)} aria-expanded={aberto === ch.id}>
              <span className="sup-cod">{ch.codigo}</span>
              <span className="sup-ass">{ch.assunto}<span className="small"> · {ch.nome || ch.email} · {dataHora(ch.atualizado)}</span></span>
              <span className={`sup-st ${ch.status}`}>{!ch.lidoAdmin && ch.status !== "fechado" ? "Novo" : SITUACAO[ch.status]}</span>
            </button>
            {aberto === ch.id && (
              <div className="sup-corpo">
                <p className="small">{ch.categoria} · {ch.email} · aberto em {dataHora(ch.criado)}</p>
                <Conversa ch={ch} />
                <details className="sup-ctx"><summary>Dados técnicos</summary>
                  <ul>{Object.entries(ch.contexto || {}).map(([k, v]) => <li key={k}><b>{k}:</b> {typeof v === "object" ? JSON.stringify(v) : String(v)}</li>)}</ul>
                </details>
                <div className="row sup-ferr">
                  <button onClick={() => paraClaude(ch)}>Enviar ao Claude</button>
                  <button onClick={() => setImprimir([ch.id])}>Imprimir / salvar PDF</button>
                  <button onClick={() => baixar(ch)}>Baixar .txt</button>
                  <label className="small">Situação{" "}
                    <select value={ch.status} onChange={(e) => atualizarChamado(ch.id, { status: e.target.value, atualizado: new Date() })}>
                      {Object.entries(SITUACAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                </div>
                <div className="sup-resp">
                  <textarea rows={5} maxLength={5000} value={resp[ch.id] || ""} onChange={(e) => setResp({ ...resp, [ch.id]: e.target.value })}
                    placeholder="Resposta ao usuário (pode colar aqui a resposta preparada pelo Claude)" aria-label="Resposta ao usuário" />
                  <div className="row">
                    <button className="pri" onClick={() => responder(ch, "respondido")}>Enviar resposta</button>
                    <button onClick={() => responder(ch, "fechado")}>Enviar e encerrar</button>
                    <button onClick={() => { if (confirm(`Excluir o chamado ${ch.codigo}? Não dá para desfazer.`)) excluirChamado(ch.id); }}>Excluir</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        ))}
      </div>

      {imprimir && createPortal(
        <div className="sup-print">
          <h1>Suporte · Simulados ENA 2027</h1>
          <p>Impresso em {new Date().toLocaleString("pt-BR")} · {imprimir.length} chamado(s)</p>
          {lista.filter((c) => imprimir.includes(c.id)).map((ch) => (
            <article key={ch.id}>
              <h2>{ch.codigo} · {ch.assunto}</h2>
              <p><b>Usuário:</b> {ch.nome} ({ch.email}) · <b>Tipo:</b> {ch.categoria} · <b>Situação:</b> {SITUACAO[ch.status]} · <b>Aberto em:</b> {dataHora(ch.criado)}</p>
              {(ch.mensagens || []).map((m, i) => <p key={i}><b>{m.de === "admin" ? "Administrador" : "Usuário"} ({dataHora(m.em)}):</b> {m.texto}</p>)}
              <p className="small"><b>Dados técnicos:</b> {Object.entries(ch.contexto || {}).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ")}</p>
            </article>
          ))}
        </div>, document.body
      )}
    </div>
  );
}
