import React, { useEffect, useMemo, useRef, useState } from "react";
import { Clock, PlayCircle, Smartphone } from "lucide-react";
import indice from "../lib/tutoriais-indice.json";
import { Cabecalho, Modal, Vazio } from "../components/ui.jsx";

// Vídeos gerados por tutoriais/gravador.cjs (veja tutoriais/README.md).
const PASTA = `${import.meta.env.BASE_URL}tutoriais/`;
const ORDEM_GRUPOS = ["Primeiros passos", "Moradores", "Síndico e gestão", "Equipe do condomínio", "Administradora", "Dono do app"];

const minutos = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)}min${String(s % 60).padStart(2, "0")}`);
const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Lista de tutoriais em vídeo.
 * papeis: o que a pessoa é (ex.: ["todos", "gestao"]) — os vídeos dela aparecem primeiro, em "Para você".
 */
export default function Tutoriais({ papeis = ["todos"], publica = false }) {
  const meus = useMemo(() => indice.filter((v) => v.papeis.some((p) => papeis.includes(p))), [papeis]);
  const [filtro, setFiltro] = useState(publica || meus.length === indice.length ? "todos" : "meus");
  const [aberto, setAberto] = useState(() => {
    const id = new URLSearchParams(window.location.hash.split("?")[1] || "").get("video");
    return indice.find((v) => v.id === id) || null;
  });
  const lista = filtro === "meus" ? meus : indice;
  const grupos = ORDEM_GRUPOS.map((g) => [g, lista.filter((v) => v.grupo === g)]).filter(([, vs]) => vs.length);

  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Tutoriais em vídeo" sub="Vídeos curtos, narrados, mostrando passo a passo como usar cada parte do aplicativo">
        {!publica && meus.length < indice.length && (
          <div className="segmentado pequeno">
            <button className={filtro === "meus" ? "ativo" : ""} onClick={() => setFiltro("meus")}>Para você ({meus.length})</button>
            <button className={filtro === "todos" ? "ativo" : ""} onClick={() => setFiltro("todos")}>Todos ({indice.length})</button>
          </div>
        )}
      </Cabecalho>
      {!indice.length && <Vazio icone={PlayCircle} titulo="Nenhum tutorial ainda">Gere os vídeos com tutoriais/gravador.cjs.</Vazio>}
      {grupos.map(([grupo, vs]) => (
        <section key={grupo} className="tut-grupo">
          <h2>{grupo}</h2>
          <div className="tut-grade">
            {vs.map((v) => (
              <button key={v.id} className="tut-card" onClick={() => setAberto(v)}>
                <span className={`tut-capa ${v.tela === "celular" ? "celular" : ""}`}>
                  <img src={`${PASTA}${v.id}.jpg`} alt="" loading="lazy" />
                  <PlayCircle className="tut-play" size={46} strokeWidth={1.6} />
                  <span className="tut-duracao"><Clock size={12} /> {minutos(v.duracao)}</span>
                </span>
                <strong>{v.titulo}</strong>
                <small>{v.descricao}</small>
                {v.tela === "celular" && <span className="tut-tag"><Smartphone size={12} /> No celular</span>}
              </button>
            ))}
          </div>
        </section>
      ))}
      <Player video={aberto} aoFechar={() => setAberto(null)} />
    </div>
  );
}

function Player({ video, aoFechar }) {
  const ref = useRef(null);
  const [agora, setAgora] = useState(0);
  const [semSom, setSemSom] = useState(false);
  useEffect(() => setAgora(0), [video]);

  // Tenta tocar com som. Se o navegador bloquear o som automático,
  // toca sem som e mostra um botão grande para ativar a narração.
  useEffect(() => {
    const v = ref.current;
    if (!video || !v) return;
    v.muted = false;
    v.volume = 1;
    setSemSom(false);
    v.play().catch(() => {
      v.muted = true;
      setSemSom(true);
      v.play().catch(() => {});
    });
  }, [video]);
  const ativarSom = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    v.volume = 1;
    v.play().catch(() => {});
    setSemSom(false);
  };
  if (!video) return null;
  const caps = video.capitulos || [];
  const atual = caps.reduce((k, c, i) => (agora >= c.t ? i : k), -1);
  const pular = (t) => { const v = ref.current; if (!v) return; v.currentTime = t; v.play().catch(() => {}); };

  return (
    <Modal titulo={video.titulo} aberto aoFechar={aoFechar} largo>
      <div className={`tut-player ${video.tela === "celular" ? "celular" : ""}`}>
        <div className="tut-video">
        <video ref={ref} key={video.id} controls playsInline preload="auto" poster={`${PASTA}${video.id}.jpg`}
          onTimeUpdate={(e) => setAgora(e.currentTarget.currentTime)}
          onVolumeChange={(e) => { if (!e.currentTarget.muted && e.currentTarget.volume > 0) setSemSom(false); }}>
          <source src={`${PASTA}${video.id}.mp4`} type="video/mp4" />
          <track kind="subtitles" srcLang="pt-BR" label="Português" src={`${PASTA}${video.id}.vtt`} />
          Seu navegador não reproduz vídeos.
        </video>
        {semSom && <button className="tut-som" onClick={ativarSom}>🔊 Toque para ouvir a narração</button>}
        </div>
        {caps.length > 0 && (
          <div className="tut-capitulos">
            <strong>Neste vídeo</strong>
            {caps.map((c, i) => (
              <button key={c.t} className={i === atual ? "ativo" : ""} onClick={() => pular(c.t)}>
                <span>{relogio(c.t)}</span> {c.titulo}
              </button>
            ))}
            <p className="tut-dica">Use o botão <b>CC</b> do vídeo para ligar as legendas.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
