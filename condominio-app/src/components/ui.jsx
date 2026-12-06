import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { iniciais, traduzirErro } from "../lib/util.js";

export function Botao({ variante = "primario", carregando, icone: Icone, children, className = "", ...p }) {
  return (
    <button className={`btn btn-${variante} ${className}`} disabled={carregando || p.disabled} {...p}>
      {carregando ? <Loader2 size={16} className="girar" /> : Icone ? <Icone size={16} /> : null}
      {children && <span>{children}</span>}
    </button>
  );
}

export function Campo({ rotulo, dica, children, className = "" }) {
  return (
    <label className={`campo ${className}`}>
      {rotulo && <span className="campo-rotulo">{rotulo}</span>}
      {children}
      {dica && <span className="campo-dica">{dica}</span>}
    </label>
  );
}

export function Modal({ titulo, aberto, aoFechar, children, rodape, largo }) {
  useEffect(() => {
    if (!aberto) return;
    const f = (e) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [aberto, aoFechar]);
  if (!aberto) return null;
  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className={`modal ${largo ? "modal-largo" : ""}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-topo">
          <h3>{titulo}</h3>
          <button className="icone-btn" onClick={aoFechar} aria-label="Fechar"><X size={20} /></button>
        </div>
        <div className="modal-corpo">{children}</div>
        {rodape && <div className="modal-rodape">{rodape}</div>}
      </div>
    </div>
  );
}

export const Selo = ({ cor = "cinza", children }) => <span className={`selo selo-${cor}`}>{children}</span>;

export function Avatar({ nome, url, tamanho = 36 }) {
  const cores = ["#0f766e", "#7c3aed", "#ea580c", "#0284c7", "#be185d", "#4d7c0f", "#b45309"];
  const cor = cores[[...(nome || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % cores.length];
  return url ? (
    <img src={url} alt="" className="avatar" style={{ width: tamanho, height: tamanho }} />
  ) : (
    <span className="avatar" style={{ width: tamanho, height: tamanho, background: cor, fontSize: tamanho * 0.38 }}>
      {iniciais(nome)}
    </span>
  );
}

export function Vazio({ icone: Icone, titulo, children }) {
  return (
    <div className="vazio">
      {Icone && <Icone size={36} strokeWidth={1.5} />}
      <strong>{titulo}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export const Carregando = () => (
  <div className="carregando"><Loader2 className="girar" size={28} /></div>
);

export function Abas({ abas, ativa, aoMudar }) {
  return (
    <div className="abas" role="tablist">
      {abas.map(([id, nome, n]) => (
        <button key={id} role="tab" aria-selected={ativa === id} className={ativa === id ? "ativa" : ""} onClick={() => aoMudar(id)}>
          {nome}
          {n ? <span className="contador">{n}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Cabecalho({ titulo, sub, children }) {
  return (
    <div className="cabecalho">
      <div>
        <h1>{titulo}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {children && <div className="cabecalho-acoes">{children}</div>}
    </div>
  );
}

// ---- Avisos (toasts) ----
// Confirmação dentro do app (o confirm() do navegador é bloqueado em páginas
// incorporadas e não combina com o visual). Uso: confirmar("Apagar?").then((ok) => ok && ...)
let abrirConfirmacao = null;
export function confirmar(texto) {
  return new Promise((resolver) => {
    if (abrirConfirmacao) abrirConfirmacao({ texto, resolver });
    else resolver(window.confirm(texto));
  });
}

function Confirmacoes() {
  const [atual, setAtual] = useState(null);
  useEffect(() => {
    abrirConfirmacao = setAtual;
    return () => { abrirConfirmacao = null; };
  }, []);
  const responder = (ok) => { atual?.resolver(ok); setAtual(null); };
  return (
    <Modal titulo="Confirmar" aberto={!!atual} aoFechar={() => responder(false)}
      rodape={<>
        <Botao variante="secundario" onClick={() => responder(false)}>Voltar</Botao>
        <Botao autoFocus onClick={() => responder(true)}>Confirmar</Botao>
      </>}>
      <p className="confirmar-texto">{atual?.texto}</p>
    </Modal>
  );
}

// Copia um texto (ex.: PIX copia e cola). Se o navegador bloquear a área de
// transferência, mostra o texto selecionado para a pessoa copiar à mão.
export function BotaoCopiar({ texto, rotulo = "Copiar", titulo = "Copiar", icone: Icone, variante = "secundario", aviso = "Copiado!" }) {
  const avisar = useAviso();
  const [manual, setManual] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      avisar(aviso);
    } catch {
      setManual(true);
    }
  }
  return (
    <>
      <Botao variante={variante} icone={Icone} onClick={copiar} title={titulo}>{rotulo}</Botao>
      <Modal titulo={titulo} aberto={manual} aoFechar={() => setManual(false)}>
        <p className="confirmar-texto">Selecione o texto abaixo e copie (Ctrl+C ou toque longo).</p>
        <textarea className="texto-copiar" readOnly value={texto} rows={4} onFocus={(e) => e.target.select()} autoFocus />
      </Modal>
    </>
  );
}

const AvisoCtx = createContext(() => {});
export const useAviso = () => useContext(AvisoCtx);

export function AvisoProvider({ children }) {
  const [itens, setItens] = useState([]);
  const avisar = useCallback((texto, tipo = "ok") => {
    const id = Math.random();
    const t = typeof texto === "string" ? texto : traduzirErro(texto);
    setItens((x) => [...x, { id, texto: t, tipo: typeof texto === "string" ? tipo : "erro" }]);
    setTimeout(() => setItens((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <Confirmacoes />
      <div className="avisos" aria-live="polite">
        {itens.map((i) => <div key={i.id} className={`aviso aviso-${i.tipo}`}>{i.texto}</div>)}
      </div>
    </AvisoCtx.Provider>
  );
}

// Executa uma ação assíncrona mostrando carregamento e erro amigável.
export function useAcao() {
  const avisar = useAviso();
  const [ocupado, setOcupado] = useState(false);
  const rodar = useCallback(async (fn, sucesso) => {
    setOcupado(true);
    try {
      const r = await fn();
      if (sucesso) avisar(sucesso);
      return r;
    } catch (e) {
      console.error(e);
      avisar(e);
      return undefined;
    } finally {
      setOcupado(false);
    }
  }, [avisar]);
  return [rodar, ocupado];
}

export function useMontado() {
  const r = useRef(true);
  useEffect(() => () => void (r.current = false), []);
  return r;
}
