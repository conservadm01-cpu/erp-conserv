import React, { useEffect, useRef, useState } from "react";

const COLS = 4, ANDARES = 6, DURACAO = 60;

export default function ApagaLuz({ aoTerminar }) {
  // cada janela: null (apagada) | { tipo: "vazia" | "gente", ate?: timestamp }
  const [janelas, setJanelas] = useState(() => Array(COLS * ANDARES).fill(null));
  const [conta, setConta] = useState(0); // 0..100: a conta de luz
  const [resta, setResta] = useState(DURACAO);
  const [placar, setPlacar] = useState({ pontos: 0, apagadas: 0, erros: 0 });
  const [flash, setFlash] = useState(null);
  const estado = useRef({ janelas, placar, conta, fim: false, inicio: Date.now() });
  estado.current.janelas = janelas; estado.current.placar = placar; estado.current.conta = conta;

  const terminar = (motivo) => {
    if (estado.current.fim) return;
    estado.current.fim = true;
    const p = estado.current.placar;
    aoTerminar({
      pontos: Math.max(0, Math.min(300, p.pontos)), acertos: p.apagadas, total: p.apagadas + p.erros,
      frase: `${motivo} Você apagou ${p.apagadas} luz(es) esquecida(s)${p.erros ? ` e incomodou ${p.erros} vizinho(s)` : ""}.`,
    });
  };

  // relógio
  useEffect(() => {
    const t = setInterval(() => setResta((r) => r - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (resta <= 0) terminar("Fim do turno! 🌙"); }, [resta]); // eslint-disable-line react-hooks/exhaustive-deps

  // acende janelas cada vez mais rápido; a conta sobe com as luzes acesas à toa
  useEffect(() => {
    let vivo = true, ultimo = 0, anterior = Date.now();
    const passo = () => {
      if (!vivo || estado.current.fim) return;
      const agora = Date.now();
      const dt = Math.min(0.1, (agora - anterior) / 1000);
      anterior = agora;
      const decorrido = (agora - estado.current.inicio) / 1000;
      const intervalo = Math.max(330, 950 - decorrido * 11);
      if (agora - ultimo > intervalo) {
        ultimo = agora;
        setJanelas((js) => {
          const novas = js.map((j) => (j && j.tipo === "gente" && j.ate < agora ? null : j));
          const livres = novas.map((j, i) => (j ? -1 : i)).filter((i) => i >= 0);
          if (livres.length) {
            const i = livres[Math.floor(Math.random() * livres.length)];
            novas[i] = Math.random() < 0.27 ? { tipo: "gente", ate: agora + 2600 } : { tipo: "vazia" };
          }
          return novas;
        });
      }
      const acesas = estado.current.janelas.filter((j) => j?.tipo === "vazia").length;
      setConta((c) => {
        const n = Math.min(100, c + acesas * 1.9 * dt);
        if (n >= 100) setTimeout(() => terminar("A conta de luz estourou! 💸"), 0);
        return n;
      });
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tocar = (i) => {
    const j = janelas[i];
    if (!j || estado.current.fim) return;
    if (j.tipo === "vazia") {
      setJanelas((js) => js.map((x, k) => (k === i ? null : x)));
      setPlacar((p) => ({ ...p, pontos: p.pontos + 5, apagadas: p.apagadas + 1 }));
      setConta((c) => Math.max(0, c - 3));
      setFlash({ i, bom: true, t: Date.now() });
    } else {
      setPlacar((p) => ({ ...p, pontos: p.pontos - 10, erros: p.erros + 1 }));
      setConta((c) => Math.min(100, c + 8));
      setFlash({ i, bom: false, t: Date.now() });
    }
  };

  return (
    <div className="jg-luz">
      <div className="jg-placar">
        <span>⏱️ <b>{Math.max(0, resta)}s</b></span>
        <div className="jg-barra conta"><i style={{ width: `${conta}%`, background: conta > 70 ? "#dc2626" : conta > 40 ? "#d97706" : "#16a34a" }} /></div>
        <span>💸 conta · ⭐ {placar.pontos}</span>
      </div>
      <p className="jg-instrucao">Toque nas janelas com <b>💡 luz acesa e ninguém em casa</b>. Cuidado: se tiver <b>🧑 gente</b>, deixe acesa!</p>
      <div className="jg-predio">
        <div className="jg-telhado">🏢 Residencial</div>
        <div className="jg-fachada" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
          {janelas.map((j, i) => (
            <button key={i} className={`jg-janela ${j ? `acesa ${j.tipo}` : ""} ${flash?.i === i && Date.now() - flash.t < 400 ? (flash.bom ? "ok" : "erro") : ""}`} onClick={() => tocar(i)} aria-label={j ? (j.tipo === "vazia" ? "Luz acesa sem ninguém" : "Vizinho em casa") : "Janela apagada"}>
              {j ? (j.tipo === "vazia" ? "💡" : "🧑") : ""}
            </button>
          ))}
        </div>
        <div className="jg-terreo">🚪</div>
      </div>
    </div>
  );
}
