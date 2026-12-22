import React, { useEffect, useRef, useState } from "react";
import {
  TEXTOS, AT, TOTAL_AFIRMATIVAS, TOTAL_FIXAS, novoSimulado, corrigir, enunciado,
  contextoAudio, questaoAudio, comentarioAudio, contextoClips, questaoClips, comentarioClips,
} from "./engine.js";
import {
  temFirebase, observarUsuario, entrar, sair, carregar, salvar,
  observarPerfil, observarPerfis, atualizarPerfil, excluirPerfil, resumoDe, ehAdminPrincipal,
} from "./storage.js";
import { tocar, parar, carregarAudio, temAudio } from "./audio.js";
import Bibliografia from "./Bibliografia.jsx";
import { SuporteUsuario, SuporteAdmin, useChamados } from "./Suporte.jsx";

const L = "ABCD";
const fmt = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const lerPref = () => { try { return JSON.parse(localStorage.getItem("ena27-pref")) || {}; } catch { return {}; } };

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = verificando
  const [perfil, setPerfil] = useState(undefined);
  const local = !temFirebase;
  const [S, setS] = useState(null);
  const [view, setView] = useState("home");
  const [dlg, setDlg] = useState(null);
  const [pref, setPref] = useState(lerPref);
  const quem = useRef(null);

  useEffect(() => { observarUsuario((u) => setUser(u || null)); carregarAudio(); }, []);
  // cadastro do usuário (pendente / liberado / bloqueado), acompanhado em tempo real
  useEffect(() => {
    if (!user) { setPerfil(user === null ? null : undefined); return; }
    let parar_ = null, vivo = true;
    observarPerfil(user, (p) => vivo && setPerfil(p), (e) => { console.error(e); vivo && setPerfil({ status: "erro", erro: e.code }); })
      .then((u) => { parar_ = u; if (!vivo) u(); })
      .catch((e) => { console.error(e); setPerfil({ status: "erro", erro: e.code || String(e) }); });
    return () => { vivo = false; parar_ && parar_(); };
  }, [user]);
  const liberado = local || perfil?.status === "liberado";
  useEffect(() => {
    if (!liberado || (!local && !user)) return;
    quem.current = user || null;
    carregar(user || null).then((st) => { setS(st); setView(st.exam ? "exam" : "home"); });
  }, [liberado, user]);
  useEffect(() => { try { localStorage.setItem("ena27-pref", JSON.stringify(pref)); } catch {} }, [pref]);

  // muda o estado (o motor altera o objeto) e salva
  const mudar = (fn, imediato) => {
    setS((old) => { const n = { ...old }; fn(n); salvar(quem.current, n, imediato); return n; });
  };

  const ehAdm = perfil?.papel === "admin" && perfil?.status === "liberado";
  const sup = useChamados(temFirebase ? user : null, ehAdm);

  if (temFirebase && user === undefined) return <Carregando />;
  if (temFirebase && !user) return <Entrada />;
  if (temFirebase && perfil === undefined) return <Carregando />;
  if (temFirebase && !liberado) return <Espera user={user} perfil={perfil} chamados={sup.lista} />;
  if (!S) return <Carregando />;
  const admin = perfil?.papel === "admin";

  const iniciar = (n, modo, texto = null) => { parar(); mudar((s) => novoSimulado(s, n, modo, texto), true); setView("exam"); scrollTo(0, 0); };
  const finalizar = () => { parar(); mudar((s) => corrigir(s), true); setView("res"); scrollTo(0, 0); };

  return (
    <>
      <header className="top band">
        <div className="wrap">
          <div>
            <h1>Simulados ENA 2027</h1>
            <p>Mestrado ProfEPT · bibliografia oficial com 10 textos</p>
          </div>
          <div className="row">
            {user && <span className="small" style={{ color: "#cfe6e7" }}>{user.displayName || user.email}</span>}
            {view !== "exam" && view !== "biblio" && <button onClick={() => { parar(); setView("biblio"); scrollTo(0, 0); }}>Ouvir a bibliografia</button>}
            {temFirebase && user && view !== "exam" && view !== "suporte" && (
              <button onClick={() => { parar(); setView("suporte"); scrollTo(0, 0); }}>
                Suporte{sup.pendentes > 0 && <span className="sup-badge" aria-label={`${sup.pendentes} novo(s)`}>{sup.pendentes}</span>}
              </button>
            )}
            {admin && view !== "exam" && view !== "admin" && <button onClick={() => { parar(); setView("admin"); }}>Administração</button>}
            {view !== "home" && view !== "exam" && <button onClick={() => setView("home")}>Início</button>}
            {user && <button onClick={() => { parar(); sair(); setS(null); }}>Sair</button>}
          </div>
        </div>
      </header>

      {view === "home" && (
        <Inicio S={S} user={user} iniciar={iniciar} continuar={() => setView("exam")}
          zerar={() => setDlg({ msg: "Apagar histórico, fila de revisão e controle de questões já vistas? Não dá para desfazer.", ok: () => mudar((s) => { Object.assign(s, { use: {}, seen: {}, fixUsed: {}, queue: [], hist: [], exam: null, last: null }); }, true) })}
          verUltimo={() => setView("res")} />
      )}
      {view === "exam" && S.exam && (
        <Prova S={S} mudar={mudar} pref={pref} setPref={setPref} finalizar={finalizar}
          pedirFim={(msg) => setDlg({ msg, ok: finalizar })} sairProva={() => { parar(); setView("home"); }} />
      )}
      {view === "res" && S.last && (
        <Resultado S={S} pref={pref} proximo={() => iniciar(S.last.n, S.last.modo, S.last.texto ?? null)} inicio={() => { parar(); setView("home"); }} />
      )}

      {view === "biblio" && <Bibliografia aoTocar={parar} fazerQuestoes={(t) => iniciar(10, "estudo", t)} />}

      {view === "suporte" && temFirebase && (
        <main className="band"><div className="wrap">
          {admin ? <SuporteAdmin user={user} lista={sup.lista} />
            : <SuporteUsuario user={user} lista={sup.lista} contexto={{ cadastro: perfil?.status, simulados: S.hist.length, filaRevisao: S.queue.length }} />}
        </div></main>
      )}

      {view === "admin" && admin && <Admin eu={user} pedir={(msg, ok) => setDlg({ msg, ok })} />}

      <Dialogo d={dlg} fechar={() => setDlg(null)} />
    </>
  );
}

function Carregando() {
  return <p style={{ padding: 24 }}>Carregando…</p>;
}

const PROVA = new Date(2027, 1, 21, 14, 0); // ENA 2027: 21/02/2027, 14h (horário de Brasília)
const LINKS = [
  ["Página do ENA 2027 (edital e cronograma)", "https://profept.ifes.edu.br/selecao/16530-ena27"],
  ["Bibliografia oficial do ENA 2027", "https://profept.ifes.edu.br/noticias/16521-bibliografiaena27"],
  ["Caderno de prova e gabarito do ENA 2026", "https://profept.ifes.edu.br/images/stories/ProfEPT/Turma_2026/Arquivos/Prova_e_Gabarito/Caderno_de_Prova_e_Gabarito_-_ENA_2026_.pdf"],
  ["Caderno de prova do ENA 2024", "https://profept.ifes.edu.br/images/stories/ProfEPT/Turma_2024/Prova_e_Gabarito/Caderno_de_Prova_ENA_2024.pdf"],
];

function Entrada() {
  const [erro, setErro] = useState("");
  const dias = Math.max(0, Math.ceil((PROVA - new Date()) / 86400000));
  const login = () => entrar().catch((e) => setErro("Não foi possível entrar: " + (e.code || e.message)));
  return (
    <>
      <header className="ent-top band">
        <div className="wrap ent-hero">
          <div>
            <p className="ent-kicker">Preparação para o Exame Nacional de Acesso do Mestrado ProfEPT</p>
            <h1>Simulados ENA 2027</h1>
            <p className="ent-lead">Simulados montados na hora sobre os 10 textos da bibliografia oficial, com correção comentada, revisão das questões erradas e áudio de estudo.</p>
            <div className="row" style={{ margin: "22px 0 10px" }}>
              <button className="ent-btn" onClick={login}>Entrar com Google</button>
            </div>
            <p className="ent-nota">No primeiro acesso, o cadastro fica aguardando a liberação do administrador.</p>
            {erro && <p className="ent-erro">{erro}</p>}
          </div>
          <div className="ent-cont" aria-label="Contagem regressiva para a prova">
            <b>{dias}</b>
            <span>{dias === 1 ? "dia" : "dias"} para a prova</span>
            <ul>
              <li>21/02/2027, às 14h (Brasília)</li>
              <li>Prova on-line, 2 horas</li>
              <li>30 questões objetivas</li>
            </ul>
          </div>
        </div>
      </header>

      <section className="band">
        <div className="wrap">
          <h2 className="ent-h2">Como começar</h2>
          <ol className="ent-passos">
            <li><b>Entre com a conta Google</b><span>Use o botão acima. Não é preciso criar senha.</span></li>
            <li><b>Aguarde a liberação</b><span>O administrador confere o cadastro. Quando for liberado, a tela abre sozinha.</span></li>
            <li><b>Faça os simulados</b><span>Escolha o modo prova ou o modo estudo e acompanhe sua evolução por texto.</span></li>
          </ol>
        </div>
      </section>

      <section className="band ent-soft">
        <div className="wrap ent-grid">
          <div>
            <h2 className="ent-h2">O que a plataforma oferece</h2>
            <ul className="ent-lista">
              <li><b>Modo prova</b> com 30 questões, 3 por texto, e cronômetro de 2 horas.</li>
              <li><b>Modo estudo</b> sem cronômetro, com áudio do contexto, da questão e do comentário.</li>
              <li><b>Questões novas</b> a cada simulado, nos formatos do ENA: V/F, afirmativas I a IV, lacunas e associação.</li>
              <li><b>Ouvir a bibliografia</b>: resumo narrado de cada texto, com link para o original.</li>
              <li><b>Fila de revisão</b>: as questões erradas voltam até você acertar.</li>
              <li><b>Desempenho por texto</b> e histórico de todos os simulados.</li>
            </ul>
          </div>
          <div>
            <h2 className="ent-h2">Bibliografia coberta</h2>
            <ol className="ent-bib">
              {TEXTOS.map((t) => <li key={t[0]}>{t[0]}</li>)}
            </ol>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2 className="ent-h2">Documentos oficiais</h2>
          <ul className="ent-links">
            {LINKS.map(([r, u]) => <li key={u}><a href={u} target="_blank" rel="noopener">{r}</a></li>)}
          </ul>
        </div>
      </section>

      <footer className="ent-rodape band">
        <div className="wrap">
          <p className="ent-autoria"><b>© 2026 JLC · Desenvolvido por Prof. Jorge Cardoso.</b> Todos os direitos reservados.</p>
          <p>Plataforma independente de estudos, sem vínculo oficial com o ProfEPT ou o Ifes. Datas e regras: consulte sempre o <a href="https://profept.ifes.edu.br/selecao/16530-ena27" target="_blank" rel="noopener">edital oficial</a>.</p>
        </div>
      </footer>
    </>
  );
}

function Inicio({ S, user, iniciar, continuar, zerar, verUltimo }) {
  const h = S.hist;
  const media = h.length ? Math.round((h.reduce((s, x) => s + x.ac / x.n, 0) / h.length) * 100) + "%" : "–";
  const acum = TEXTOS.map((_, t) => h.reduce((a, x) => [a[0] + (x.por?.[t]?.[0] || 0), a[1] + (x.por?.[t]?.[1] || 0)], [0, 0]));
  const [nEst, setNEst] = useState(30);
  return (
    <main className="band">
      <div className="wrap">
        <h2 style={{ fontSize: "clamp(26px,3.4vw,38px)" }}>Cada simulado é montado na hora, com questões novas e as que você errou</h2>
        <div className="stats">
          {[[h.length, "simulados feitos"], [media, "média de acertos"], [S.queue.length, "questões na fila de revisão"], [TOTAL_AFIRMATIVAS + TOTAL_FIXAS, "afirmativas e questões no banco"]].map(([v, r]) => (
            <div key={r}><b>{v}</b>{r}</div>
          ))}
        </div>

        {S.exam && (
          <div className="cont row" style={{ justifyContent: "space-between" }}>
            <span>Você tem o simulado {S.exam.num} em andamento ({S.exam.itens.filter((x) => x.r !== null).length} de {S.exam.n} respondidas).</span>
            <button className="pri" onClick={continuar}>Continuar simulado</button>
          </div>
        )}

        <div className="modos">
          <div className="modo destaque">
            <h3>Modo prova</h3>
            <p>30 questões, 3 por texto, com cronômetro de 2 horas e sem áudio, como no ENA de 21/02/2027.</p>
            <button className="pri" disabled={!!S.exam} onClick={() => iniciar(30, "prova")}>Gerar simulado de prova</button>
          </div>
          <div className="modo">
            <h3>Modo estudo</h3>
            <p>Sem cronômetro, com áudio: ouça o contexto do texto e a questão antes de responder.</p>
            <div className="row">
              <label htmlFor="nEst">Questões</label>
              <select id="nEst" value={nEst} onChange={(e) => setNEst(+e.target.value)}>
                <option value={10}>10 (1 por texto)</option>
                <option value={20}>20 (2 por texto)</option>
                <option value={30}>30 (3 por texto)</option>
              </select>
            </div>
            <button disabled={!!S.exam} onClick={() => iniciar(nEst, "estudo")}>Gerar simulado de estudo</button>
          </div>
        </div>
        {S.queue.length > 0 && <p className="small" style={{ marginTop: -16, marginBottom: 28 }}>O próximo simulado traz até metade das questões da fila de revisão ({Math.min(S.queue.length, 15)} no simulado de 30).</p>}

        {h.length > 0 && (
          <>
            <h3 style={{ fontSize: 24 }}>Desempenho acumulado por texto</h3>
            <Barras por={acum} />
          </>
        )}

        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 style={{ fontSize: 24 }}>Histórico</h3>
          {S.last && <button onClick={verUltimo}>Ver correção do último simulado</button>}
        </div>
        <div className="scroll">
          <table className="hist">
            {h.length ? (
              <>
                <thead><tr><th>Simulado</th><th>Data</th><th>Modo</th><th>Acertos</th><th>Revisão</th><th>Tempo</th></tr></thead>
                <tbody>
                  {h.slice().reverse().map((x) => (
                    <tr key={x.num}><td>S{x.num}</td><td>{x.dt}</td><td>{x.modo === "prova" ? "Prova" : "Estudo"}{x.texto != null ? ` · ${TEXTOS[x.texto][0]}` : ""}</td><td>{x.ac}/{x.n} ({Math.round((x.ac / x.n) * 100)}%)</td><td>{x.rv ? `${x.rvac} de ${x.rv}` : "–"}</td><td>{x.min} min</td></tr>
                  ))}
                </tbody>
              </>
            ) : (
              <tbody><tr><td>Nenhum simulado feito ainda.</td></tr></tbody>
            )}
          </table>
        </div>

        <hr />
        <h3 style={{ fontSize: 24, marginBottom: 8 }}>Como funciona</h3>
        <p>Cada texto da bibliografia tem de 63 a 78 afirmativas verdadeiras e falsas, com justificativa. As questões são montadas combinando essas afirmativas nos formatos do ENA (V/F, afirmativas I a IV, correta e incorreta), mais questões de lacunas e de associação. O sorteio prefere as afirmativas que você menos viu e não repete uma questão já feita.</p>
        <p>Errou, a questão entra na fila de revisão. O próximo simulado traz a fila de volta: acertou, ela sai; errou de novo, continua na fila.</p>
        <p className="small">{user ? "Progresso salvo na sua conta." : temFirebase ? "Sem login: progresso salvo só neste navegador." : "Progresso salvo neste navegador."} <button style={{ minHeight: 36, padding: "0 12px", marginLeft: 6 }} onClick={zerar}>Zerar progresso</button></p>
      </div>
    </main>
  );
}

function Barras({ por }) {
  return (
    <div className="bars">
      {por.map((p, t) => p[1] ? (
        <div className="br" key={t}>
          <span>{TEXTOS[t][0]}</span>
          <i><span style={{ width: `${(p[0] / p[1]) * 100}%` }} /></i>
          <em>{p[0]}/{p[1]}</em>
        </div>
      ) : null)}
    </div>
  );
}

function Audio({ itens, pref, setPref }) {
  const [tocando, setTocando] = useState(null);
  useEffect(() => () => parar(), []);
  if (!temAudio()) return <div className="audio small">Este navegador não oferece áudio.</div>;
  const play = (k, clipes, texto) => {
    if (tocando === k) { parar(); return; }
    setTocando(k);
    tocar(clipes(), texto(), { velocidade: pref.vel || 1, onFim: () => setTocando((t) => (t === k ? null : t)) });
  };
  return (
    <div className="audio">
      {itens.map(([k, rot, clipes, texto]) => (
        <button key={k} className={tocando === k ? "on" : ""} onClick={() => play(k, clipes, texto)}>{tocando === k ? "Parar" : rot}</button>
      ))}
      <label htmlFor="vel" className="small">Velocidade</label>
      <select id="vel" value={pref.vel || 1} onChange={(e) => setPref({ ...pref, vel: +e.target.value })}>
        {[0.8, 0.9, 1, 1.15, 1.3].map((v) => <option key={v} value={v}>{String(v).replace(".", ",")}x</option>)}
      </select>
    </div>
  );
}

function Prova({ S, mudar, pref, setPref, finalizar, pedirFim, sairProva }) {
  const E = S.exam;
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => { if (!E.fim) return; const id = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(id); }, [E.fim]);
  const resta = E.fim ? Math.max(0, Math.round((E.fim - agora) / 1000)) : null;
  useEffect(() => { if (resta === 0) finalizar(); }, [resta]);
  useEffect(() => { parar(); }, [E.i]);
  useEffect(() => {
    const k = (e) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight" && E.i < E.n - 1) ir(E.i + 1);
      if (e.key === "ArrowLeft" && E.i > 0) ir(E.i - 1);
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  });
  const it = E.itens[E.i];
  const e = enunciado(it.q);
  const ir = (i) => { mudar((s) => { s.exam = { ...s.exam, i }; }); scrollTo(0, 0); };
  const marcar = (d) => mudar((s) => { const x = s.exam.itens[s.exam.i]; x.r = x.r === d ? null : d; });
  const flag = () => mudar((s) => { const x = s.exam.itens[s.exam.i]; x.mk = x.mk ? 0 : 1; });
  const brancas = E.itens.filter((x) => x.r === null).length;
  return (
    <section>
      <div className="bar"><div className="wrap">
        <strong>Simulado {E.num} · {E.modo === "prova" ? "modo prova" : "modo estudo"} · {E.n} questões{E.texto != null ? ` · ${TEXTOS[E.texto][0]}` : ""}</strong>
        {resta !== null ? <span className={"clock" + (resta < 600 ? " low" : "")}>{fmt(resta)}</span> : <span className="small">{E.n - brancas} de {E.n} respondidas</span>}
        <div className="row">
          <button onClick={sairProva}>Pausar</button>
          <button className="pri" onClick={() => pedirFim(brancas ? `Há ${brancas} questões em branco. Finalizar mesmo assim?` : "Finalizar e corrigir o simulado?")}>Finalizar e corrigir</button>
        </div>
      </div></div>
      <div className="band" style={{ paddingTop: 8 }}><div className="wrap">
        <div className="nav">
          {E.itens.map((x, k) => (
            <button key={k} aria-label={`Questão ${k + 1}`} className={[x.r !== null && "ans", k === E.i && "cur", x.mk && "mk"].filter(Boolean).join(" ")} onClick={() => ir(k)}>{k + 1}</button>
          ))}
        </div>
        <div className="q">
          <div className="meta">
            <strong>Questão {E.i + 1}</strong>
            <span className="pill">{TEXTOS[it.q.t][0]}</span>
            {it.q.tipo === "fixa" && <span className="pill">{it.q.rotulo}</span>}
            {it.rev ? <span className="pill rev">Revisão: você errou antes</span> : null}
          </div>
          {E.modo === "estudo" && (
            <Audio key={E.i} pref={pref} setPref={setPref} itens={[
              ["ctx", "Ouvir o contexto", () => contextoClips(it.q), () => contextoAudio(it.q)],
              ["q", "Ouvir a questão", () => questaoClips(it.q, it.perm), () => questaoAudio(it.q, it.perm)],
            ]} />
          )}
          <p className="st">{e.intro}</p>
          {e.itens.length > 0 && <ol className="it">{e.itens.map((s, k) => <li key={k}>{s}</li>)}</ol>}
          {e.fecho && <p className="st">{e.fecho}</p>}
          {it.perm.map((o, d) => (
            <button key={d} className={"opt" + (it.r === d ? " sel" : "")} onClick={() => marcar(d)}>
              <b>{L[d]}</b><span>{it.q.opts[o]}</span>
            </button>
          ))}
          <div className="row" style={{ marginTop: 18 }}>
            <button disabled={E.i === 0} onClick={() => ir(E.i - 1)}>Anterior</button>
            <button onClick={flag}>{it.mk ? "Desmarcar revisão" : "Marcar para revisar"}</button>
            <button className="pri" disabled={E.i === E.n - 1} onClick={() => ir(E.i + 1)}>Próxima</button>
          </div>
        </div>
      </div></div>
    </section>
  );
}

function Resultado({ S, pref, proximo, inicio }) {
  const R = S.last;
  const [tocando, setTocando] = useState(null);
  useEffect(() => () => parar(), []);
  const ouvir = (k, x) => {
    if (tocando === k) { parar(); return; }
    setTocando(k);
    tocar(comentarioClips(x), comentarioAudio(x), { velocidade: pref.vel || 1, onFim: () => setTocando((t) => (t === k ? null : t)) });
  };
  return (
    <section className="band"><div className="wrap">
      <h2 style={{ fontSize: "clamp(26px,3.4vw,38px)" }}>Resultado do simulado {R.num} · {R.modo === "prova" ? "modo prova" : "modo estudo"}{R.texto != null ? ` · ${TEXTOS[R.texto][0]}` : ""}</h2>
      <div className="score"><b>{R.ac}/{R.n}</b><span>{Math.round((R.ac / R.n) * 100)}% de acertos · meta sugerida: 70%</span></div>
      <div className="qbox">
        <strong>Fila de revisão: </strong>
        {R.rv
          ? `das ${R.rv} questões que você tinha errado antes, acertou ${R.rvac}, e elas saíram da fila. `
          : ""}
        {`Agora há ${R.fila} questões na fila; até metade do próximo simulado vem dela.`}
      </div>
      <h3 style={{ fontSize: 24 }}>Desempenho por texto</h3>
      <Barras por={R.por} />
      <div className="row" style={{ marginBottom: 20 }}>
        <button className="pri" onClick={proximo}>Gerar próximo simulado</button>
        <button onClick={inicio}>Voltar ao início</button>
      </div>
      <h3 style={{ fontSize: 24 }}>Correção comentada</h3>
      {R.itens.map((x, k) => {
        const q = x.q;
        return (
          <div className="rq" key={k}>
            <h4>
              <span className={x.ok ? "ok" : "no"}>{x.ok ? "Acertou" : "Errou"}</span> Questão {k + 1} · {TEXTOS[q.t][0]}
              {x.rev ? <span className="pill rev">Revisão</span> : null}
              {temAudio() && <button style={{ minHeight: 36 }} onClick={() => ouvir(k, x)}>{tocando === k ? "Parar" : "Ouvir comentário"}</button>}
            </h4>
            <div className="small">Sua resposta: {x.r === null ? "em branco" : L[x.r]} · Gabarito: {L[x.perm.indexOf(q.ans)]} ({q.opts[q.ans]})</div>
            {q.tipo === "fixa" ? (
              <ul className="ex"><li>{q.com}</li></ul>
            ) : (
              <ul className="ex">
                {q.at.map((a) => (
                  <li key={a}><strong className={AT[a].v ? "ok" : "no"}>{AT[a].v ? "Verdadeira" : "Falsa"}:</strong> {AT[a].s}<small>{AT[a].j}</small></li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div></section>
  );
}

function Dialogo({ d, fechar }) {
  const ref = useRef(null);
  useEffect(() => { if (d) ref.current?.showModal(); else ref.current?.close(); }, [d]);
  return (
    <dialog ref={ref} onClose={fechar}>
      <p style={{ marginTop: 0 }}>{d?.msg}</p>
      <div className="row">
        <button onClick={fechar}>Cancelar</button>
        <button className="pri" onClick={() => { const ok = d.ok; fechar(); ok(); }}>Confirmar</button>
      </div>
    </dialog>
  );
}

function Espera({ user, perfil, chamados }) {
  const bloq = perfil?.status === "bloqueado";
  const erro = perfil?.status === "erro" || perfil === null;
  return (
    <main className="band">
      <div className="wrap" style={{ maxWidth: 600 }}>
        <h1 style={{ fontSize: "clamp(30px,5vw,44px)", marginBottom: 12 }}>
          {erro ? "Não foi possível abrir seu cadastro" : bloq ? "Acesso não liberado" : "Cadastro recebido"}
        </h1>
        {erro ? (
          <p>Houve um problema ao ler seu cadastro{perfil?.erro ? ` (${perfil.erro})` : ""}. Tente sair e entrar de novo; se continuar, avise o administrador.</p>
        ) : bloq ? (
          <p>O administrador não liberou o acesso desta conta à plataforma. Se acha que é um engano, fale com ele.</p>
        ) : (
          <>
            <p>Olá, {user.displayName || user.email}. Seu cadastro foi enviado e está aguardando a liberação do administrador.</p>
            <p>Assim que for liberado, esta tela abre os simulados sozinha. Você também pode sair e voltar mais tarde.</p>
          </>
        )}
        <p className="small">Conta: {user.email}</p>
        <button onClick={() => sair()}>Sair</button>
        {!erro && (
          <div style={{ marginTop: 36, borderTop: "1px solid var(--rule)", paddingTop: 20 }}>
            <SuporteUsuario user={user} lista={chamados || []} contexto={{ cadastro: perfil?.status }} />
          </div>
        )}
      </div>
    </main>
  );
}

const quando = (ts) => (ts?.toDate ? ts.toDate().toLocaleDateString("pt-BR") : "–");
const STATUS = { pendente: "Aguardando", liberado: "Liberado", bloqueado: "Bloqueado" };

function Admin({ eu, pedir }) {
  const [lista, setLista] = useState(null);
  const [filtro, setFiltro] = useState("pendente");
  const [resumos, setResumos] = useState({});
  const [erro, setErro] = useState("");
  useEffect(() => {
    let u = null, vivo = true;
    observarPerfis((l) => vivo && setLista(l)).then((f) => { u = f; if (!vivo) f(); }).catch((e) => setErro(e.code || String(e)));
    return () => { vivo = false; u && u(); };
  }, []);
  if (erro) return <main className="band"><div className="wrap"><p className="no">Erro ao carregar os cadastros: {erro}. Confira as regras do Firestore.</p></div></main>;
  if (!lista) return <Carregando />;
  const cont = (s) => lista.filter((p) => s === "todos" || p.status === s).length;
  const vis = lista.filter((p) => filtro === "todos" || p.status === filtro);
  const muda = (p, campos) => atualizarPerfil(p.uid, campos).catch((e) => setErro(e.code || String(e)));
  const verResumo = (p) => resumoDe(p.uid).then((r) => setResumos((x) => ({ ...x, [p.uid]: r }))).catch((e) => setErro(e.code || String(e)));
  return (
    <main className="band">
      <div className="wrap">
        <h2 style={{ fontSize: "clamp(26px,3.4vw,38px)", marginBottom: 16 }}>Administração: cadastros e liberação</h2>
        <div className="row" style={{ marginBottom: 16 }}>
          {[["pendente", "Aguardando liberação"], ["liberado", "Liberados"], ["bloqueado", "Bloqueados"], ["todos", "Todos"]].map(([k, r]) => (
            <button key={k} className={filtro === k ? "pri" : ""} onClick={() => setFiltro(k)}>{r} ({cont(k)})</button>
          ))}
        </div>
        {vis.length === 0 && <p className="small">Nenhum cadastro nesta lista.</p>}
        <div className="scroll">
          <table className="hist">
            {vis.length > 0 && <thead><tr><th>Professor</th><th>Cadastro</th><th>Último acesso</th><th>Perfil</th><th>Situação</th><th>Ações</th></tr></thead>}
            <tbody>
              {vis.map((p) => {
                const souEu = p.uid === eu.uid, principal = ehAdminPrincipal({ email: p.email });
                const r = resumos[p.uid];
                return (
                  <tr key={p.uid}>
                    <td><strong>{p.nome || "(sem nome)"}</strong><br /><span className="small">{p.email}</span>
                      {r && <><br /><span className="small">{r.feitos} simulados · média {r.media === null ? "–" : r.media + "%"} · fila {r.fila}</span></>}</td>
                    <td>{quando(p.criado)}</td>
                    <td>{quando(p.ultimoAcesso)}</td>
                    <td>{p.papel === "admin" ? "Administrador" : "Professor"}</td>
                    <td><span className={p.status === "liberado" ? "ok" : p.status === "bloqueado" ? "no" : ""}>{STATUS[p.status] || p.status}</span></td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {p.status !== "liberado" && <button className="pri" onClick={() => muda(p, { status: "liberado", liberadoEm: new Date() })}>Liberar</button>}
                        {p.status !== "bloqueado" && !souEu && !principal && <button onClick={() => muda(p, { status: "bloqueado" })}>Bloquear</button>}
                        {!souEu && !principal && p.status === "liberado" && (p.papel === "admin"
                          ? <button onClick={() => muda(p, { papel: "professor" })}>Tornar professor</button>
                          : <button onClick={() => pedir(`Tornar ${p.nome || p.email} administrador? Ele poderá liberar e bloquear cadastros.`, () => muda(p, { papel: "admin" }))}>Tornar administrador</button>)}
                        <button onClick={() => verResumo(p)}>Desempenho</button>
                        {!souEu && !principal && <button onClick={() => pedir(`Excluir o cadastro de ${p.nome || p.email}? Se a pessoa entrar de novo, volta como pendente. O progresso dela não é apagado.`, () => excluirPerfil(p.uid).catch((e) => setErro(e.code || String(e))))}>Excluir</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="small" style={{ marginTop: 16 }}>Quem entra pela primeira vez com a conta Google aparece em “Aguardando liberação”. A tela do professor abre sozinha assim que você libera.</p>
        <Divulgacao />
      </div>
    </main>
  );
}

const VIDEO = "video/Simulados-ENA-2027-divulgacao.mp4";
function Divulgacao() {
  const [aviso, setAviso] = useState("");
  const site = location.origin + location.pathname;
  const msg = `Simulados ENA 2027 – Mestrado ProfEPT. Simulados montados na hora sobre os 10 textos da bibliografia oficial, com correção comentada e áudio de estudo. Acesse e entre com a sua conta Google: ${site}`;
  const whatsapp = async () => {
    setAviso("");
    try {
      if (navigator.canShare) {
        setAviso("Preparando o vídeo…");
        const blob = await (await fetch(VIDEO)).blob();
        const arq = new File([blob], "Simulados-ENA-2027-divulgacao.mp4", { type: "video/mp4" });
        if (navigator.canShare({ files: [arq] })) {
          await navigator.share({ files: [arq], text: msg, title: "Simulados ENA 2027" });
          setAviso("");
          return;
        }
      }
    } catch (e) {
      if (e && e.name === "AbortError") { setAviso(""); return; }
    }
    // computador ou navegador sem compartilhamento de arquivos: envia a mensagem com os links
    window.open("https://wa.me/?text=" + encodeURIComponent(`${msg}\n\nVídeo de apresentação: ${site}${VIDEO}`), "_blank", "noopener");
    setAviso("No computador, o WhatsApp recebe a mensagem com o link do vídeo. Para enviar o próprio vídeo, baixe-o e anexe na conversa.");
  };
  const copiar = () => navigator.clipboard?.writeText(msg).then(() => setAviso("Mensagem copiada."), () => setAviso("Não foi possível copiar."));
  return (
    <section className="divulga">
      <h3>Vídeo de divulgação</h3>
      <p className="small">Apresentação da plataforma em 1min16s, com narração. Envie para quem vai fazer o ENA 2027.</p>
      <video controls preload="metadata" poster="video/capa.jpg" src={VIDEO} />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="pri" onClick={whatsapp}>Enviar pelo WhatsApp</button>
        <a className="btn" href={VIDEO} download="Simulados-ENA-2027-divulgacao.mp4">Baixar vídeo (4 MB)</a>
        <button onClick={copiar}>Copiar mensagem</button>
      </div>
      {aviso && <p className="small" style={{ marginTop: 10 }}>{aviso}</p>}
    </section>
  );
}
