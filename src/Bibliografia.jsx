import React, { useEffect, useRef, useState } from "react";
import { TEXTOS } from "./engine.js";
import { BIBLIO } from "./data/biblio.js";

// "Ouvir a bibliografia": resumos de estudo narrados (um por texto, em partes),
// narração integral do texto de licença aberta e links para os originais.
const CHAVE = "ena27-biblio";
const lerProg = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
const mmss = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const min = (s) => `${Math.max(1, Math.round(s / 60))} min`;
const VELOCIDADES = [0.8, 1, 1.15, 1.3, 1.5];

export default function Bibliografia({ fazerQuestoes, aoTocar }) {
  const [man, setMan] = useState(null);
  const [erro, setErro] = useState(false);
  const [aberto, setAberto] = useState(null);
  const [atual, setAtual] = useState(null); // { k, i }
  const [tocando, setTocando] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [prog, setProg] = useState(lerProg);
  const audio = useRef(null);
  const ref = useRef({});

  if (!audio.current && typeof Audio !== "undefined") audio.current = new Audio();
  ref.current = { ...ref.current, man, atual, prog };

  useEffect(() => {
    fetch("biblio/manifesto.json").then((r) => r.json()).then(setMan).catch(() => setErro(true));
    const a = audio.current;
    if (!a) return;
    const salvarPos = () => {
      const { atual } = ref.current;
      if (!atual) return;
      setPos(a.currentTime);
      if (Math.abs(a.currentTime - (ref.current.salvo || 0)) >= 5) ref.current.salvo = a.currentTime, guardar((p) => { p.pos = { ...(p.pos || {}), [`${atual.k}-${atual.i}`]: a.currentTime }; });
    };
    const fim = () => {
      const { atual, man } = ref.current;
      if (!atual) return;
      guardar((p) => { p.ouvidas = { ...(p.ouvidas || {}), [`${atual.k}-${atual.i}`]: 1 }; if (p.pos) delete p.pos[`${atual.k}-${atual.i}`]; });
      const partes = man?.[atual.k] || [];
      if (atual.i + 1 < partes.length) abrir(atual.k, atual.i + 1, true);
      else setTocando(false);
    };
    a.addEventListener("timeupdate", salvarPos);
    a.addEventListener("loadedmetadata", () => setDur(a.duration || 0));
    a.addEventListener("play", () => setTocando(true));
    a.addEventListener("pause", () => setTocando(false));
    a.addEventListener("ended", fim);
    return () => { a.pause(); a.removeAttribute("src"); a.load(); };
  }, []);

  const guardar = (fn) => setProg((old) => {
    const n = { ...old }; fn(n);
    try { localStorage.setItem(CHAVE, JSON.stringify(n)); } catch {}
    return n;
  });

  const nomeDe = (k) => (k === "c1" ? "Ciavatta (2023), texto completo" : TEXTOS[+k.slice(1)][0]);

  function abrir(k, i, tocar) {
    const a = audio.current, p = ref.current.man?.[k]?.[i];
    if (!a || !p) return;
    aoTocar && aoTocar();
    setAtual({ k, i });
    setPos(0); setDur(p.dur || 0);
    a.src = `biblio/${p.arquivo}`;
    a.playbackRate = ref.current.prog.vel || 1;
    const volta = ref.current.prog.pos?.[`${k}-${i}`];
    if (volta && volta < (p.dur || 1e9) - 5) a.currentTime = volta;
    guardar((x) => { x.ultimo = { k, i }; });
    if (tocar) a.play().catch(() => {});
    if ("mediaSession" in navigator && typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({ title: p.titulo, artist: nomeDe(k), album: "Simulados ENA 2027 · Ouvir a bibliografia" });
      const ms = navigator.mediaSession;
      ms.setActionHandler("play", () => a.play());
      ms.setActionHandler("pause", () => a.pause());
      ms.setActionHandler("seekbackward", () => { a.currentTime = Math.max(0, a.currentTime - 15); });
      ms.setActionHandler("seekforward", () => { a.currentTime = Math.min(a.duration || 0, a.currentTime + 15); });
      ms.setActionHandler("previoustrack", () => mover(-1));
      ms.setActionHandler("nexttrack", () => mover(1));
    }
  }
  function mover(d) {
    const { atual, man } = ref.current;
    if (!atual) return;
    const j = atual.i + d;
    if (j >= 0 && j < (man?.[atual.k]?.length || 0)) abrir(atual.k, j, true);
  }
  const alternar = () => { const a = audio.current; if (!a) return; a.paused ? a.play().catch(() => {}) : a.pause(); };
  const pular = (s) => { const a = audio.current; if (a) a.currentTime = Math.min(Math.max(0, a.currentTime + s), a.duration || 0); };
  const mudarVel = (v) => { guardar((x) => { x.vel = v; }); if (audio.current) audio.current.playbackRate = v; };

  // começa na primeira parte ainda não ouvida
  const ouvir = (k) => {
    const partes = man?.[k] || [];
    let i = partes.findIndex((_, j) => !prog.ouvidas?.[`${k}-${j}`]);
    if (i < 0) i = 0;
    abrir(k, i, true);
  };

  if (erro) return <main className="band"><div className="wrap"><p>Não foi possível carregar os áudios da bibliografia. Verifique a conexão e recarregue a página.</p></div></main>;
  if (!man) return <main className="band"><div className="wrap"><p>Carregando a bibliografia…</p></div></main>;

  const total = (k) => (man[k] || []).reduce((s, p) => s + (p.dur || 0), 0);
  const ouvidas = (k) => (man[k] || []).filter((_, j) => prog.ouvidas?.[`${k}-${j}`]).length;
  const ult = prog.ultimo && man[prog.ultimo.k]?.[prog.ultimo.i] ? prog.ultimo : null;

  const ListaPartes = ({ k }) => (
    <ol className="bib-partes">
      {(man[k] || []).map((p, j) => {
        const eh = atual && atual.k === k && atual.i === j;
        return (
          <li key={j}>
            <button className={eh ? "bib-parte atual" : "bib-parte"} onClick={() => (eh ? alternar() : abrir(k, j, true))}
              aria-label={`${eh && tocando ? "Pausar" : "Ouvir"} parte ${j + 1}: ${p.titulo}`}>
              <span className="bib-n">{eh && tocando ? "❚❚" : j + 1}</span>
              <span className="bib-t">{p.titulo}</span>
              <span className="bib-d">{prog.ouvidas?.[`${k}-${j}`] ? "✓ " : ""}{mmss(p.dur)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );

  return (
    <main className={atual ? "band bib com-player" : "band bib"}>
      <div className="wrap">
        <h2 style={{ fontSize: "clamp(26px,3.4vw,38px)", marginBottom: 8 }}>Ouvir a bibliografia</h2>
        <p className="bib-intro">Um resumo de estudo narrado para cada um dos 10 textos, dividido em partes de 2 a 3 minutos. Os resumos foram escritos para esta plataforma e não substituem a leitura: cada texto tem o link para o original, onde ele foi publicado.</p>
        {ult && !atual && (
          <p><button className="pri" onClick={() => abrir(ult.k, ult.i, true)}>Continuar: {nomeDe(ult.k)} · parte {ult.i + 1}</button></p>
        )}

        <div className="bib-lista">
          {TEXTOS.map(([nome, desc], t) => {
            const k = `r${t}`, b = BIBLIO[t], n = (man[k] || []).length, ab = aberto === t;
            const titulo = desc.slice(desc.indexOf("“") + 1, desc.lastIndexOf("”"));
            return (
              <section key={t} className={ab ? "bib-item aberto" : "bib-item"}>
                <div className="bib-cab">
                  <div>
                    <p className="bib-autor">Texto {t + 1} · {nome}</p>
                    <h3>{titulo}</h3>
                    <p className="small">{n} partes · {min(total(k))} · {ouvidas(k)} de {n} ouvidas</p>
                  </div>
                  <div className="row bib-acoes">
                    <button className="pri" onClick={() => ouvir(k)}>{ouvidas(k) > 0 && ouvidas(k) < n ? "Continuar resumo" : "Ouvir resumo"}</button>
                    <button onClick={() => setAberto(ab ? null : t)} aria-expanded={ab}>{ab ? "Fechar partes" : "Ver partes"}</button>
                    <a className="btn" href={b.link} target="_blank" rel="noopener">Ler o texto original ↗</a>
                    <button onClick={() => fazerQuestoes(t)}>Fazer 10 questões deste texto</button>
                  </div>
                </div>
                {ab && (
                  <div className="bib-corpo">
                    <ListaPartes k={k} />
                    {b.integral && man[b.integral] && (
                      <div className="bib-integral">
                        <h4>Texto completo narrado <span className="small">· {min(total(b.integral))}</span></h4>
                        <p className="small">{b.licenca} Na narração foram omitidas as notas de rodapé, as legendas das fotografias e as referências entre parênteses.</p>
                        <ListaPartes k={b.integral} />
                        {b.pdf && <p><a className="btn" href={b.pdf} target="_blank" rel="noopener">Abrir o PDF do artigo</a></p>}
                      </div>
                    )}
                    <p className="small bib-ref">{b.ref}</p>
                  </div>
                )}
              </section>
            );
          })}
        </div>
        <p className="small" style={{ marginTop: 20 }}>Os textos originais pertencem aos seus autores e revistas. Esta página traz apenas resumos próprios e links para as publicações; a única narração integral é a do artigo de Ciavatta, que tem licença aberta.</p>
      </div>

      {atual && man[atual.k]?.[atual.i] && (
        <div className="bib-player" role="region" aria-label="Player da bibliografia">
          <div className="bib-player-in">
            <div className="bib-player-tit">
              <strong>{man[atual.k][atual.i].titulo}</strong>
              <span className="small">{nomeDe(atual.k)} · parte {atual.i + 1} de {man[atual.k].length}</span>
            </div>
            <div className="bib-ctrl">
              <button onClick={() => mover(-1)} disabled={atual.i === 0} aria-label="Parte anterior">⏮</button>
              <button onClick={() => pular(-15)} aria-label="Voltar 15 segundos">−15s</button>
              <button className="pri bib-play" onClick={alternar} aria-label={tocando ? "Pausar" : "Ouvir"}>{tocando ? "❚❚" : "▶"}</button>
              <button onClick={() => pular(15)} aria-label="Avançar 15 segundos">+15s</button>
              <button onClick={() => mover(1)} disabled={atual.i + 1 >= man[atual.k].length} aria-label="Próxima parte">⏭</button>
              <select value={prog.vel || 1} onChange={(e) => mudarVel(+e.target.value)} aria-label="Velocidade">
                {VELOCIDADES.map((v) => <option key={v} value={v}>{String(v).replace(".", ",")}x</option>)}
              </select>
            </div>
            <div className="bib-barra">
              <span className="small">{mmss(pos)}</span>
              <input type="range" min="0" max={dur || 0} step="1" value={Math.min(pos, dur || 0)}
                onChange={(e) => { if (audio.current) audio.current.currentTime = +e.target.value; setPos(+e.target.value); }} aria-label="Posição" />
              <span className="small">{mmss(dur)}</span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
