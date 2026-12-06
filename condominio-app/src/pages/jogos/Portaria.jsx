import React, { useEffect, useRef, useState } from "react";

const TIPOS = [
  { emoji: "📦", pontos: 10, peso: 46 },
  { emoji: "✉️", pontos: 5, peso: 18 },
  { emoji: "🍕", pontos: 15, peso: 10 },
  { emoji: "🎁", pontos: 25, peso: 4 },
  { emoji: "🧱", pontos: 0, peso: 22, ruim: true },
];
const sortear = () => {
  let r = Math.random() * TIPOS.reduce((s, t) => s + t.peso, 0);
  return TIPOS.find((t) => (r -= t.peso) < 0) || TIPOS[0];
};
const DURACAO = 90, ALTURA = 440, CARRO = 0.09;

export default function Portaria({ aoTerminar }) {
  const area = useRef(null);
  const jogo = useRef({ itens: [], carro: 0.5, vidas: 3, pontos: 0, pegos: 0, ultimo: 0, inicio: performance.now(), fim: false, teclas: {}, id: 0, efeitos: [] });
  const [, setQuadro] = useState(0);

  useEffect(() => {
    const g = jogo.current;
    let anterior = performance.now(), raf;
    const terminar = (motivo) => {
      if (g.fim) return;
      g.fim = true;
      aoTerminar({ pontos: Math.min(300, g.pontos), acertos: g.pegos, total: g.pegos, frase: `${motivo} Você recebeu ${g.pegos} encomenda(s) e fez ${g.pontos} pontos.` });
    };
    const passo = (agora) => {
      if (g.fim) return;
      const dt = Math.min(0.05, (agora - anterior) / 1000);
      anterior = agora;
      const tempo = (agora - g.inicio) / 1000;
      if (tempo >= DURACAO) return terminar("Fim do expediente! 🛎️");
      // teclado
      if (g.teclas.ArrowLeft) g.carro = Math.max(CARRO, g.carro - dt * 1.1);
      if (g.teclas.ArrowRight) g.carro = Math.min(1 - CARRO, g.carro + dt * 1.1);
      // novas encomendas, cada vez mais rápido
      const intervalo = Math.max(0.38, 1.1 - tempo * 0.009);
      if (tempo - g.ultimo > intervalo) {
        g.ultimo = tempo;
        g.itens.push({ id: g.id++, x: 0.06 + Math.random() * 0.88, y: -30, v: 150 + tempo * 2.6 + Math.random() * 60, ...sortear() });
      }
      // queda e coleta
      const restantes = [];
      for (const it of g.itens) {
        it.y += it.v * dt;
        if (it.y > ALTURA - 78 && it.y < ALTURA - 30 && Math.abs(it.x - g.carro) < CARRO + 0.03) {
          if (it.ruim) { g.vidas--; g.efeitos.push({ id: it.id, x: it.x, texto: "💥", t: agora }); }
          else { g.pontos += it.pontos; g.pegos++; g.efeitos.push({ id: it.id, x: it.x, texto: `+${it.pontos}`, t: agora }); }
          continue;
        }
        if (it.y < ALTURA + 20) restantes.push(it);
      }
      g.itens = restantes;
      g.efeitos = g.efeitos.filter((e) => agora - e.t < 700);
      if (g.vidas <= 0) return terminar("Entulho demais na portaria! 🧱");
      setQuadro((q) => q + 1);
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    const baixo = (e) => { if (e.key.startsWith("Arrow")) { g.teclas[e.key] = true; e.preventDefault(); } };
    const cima = (e) => { g.teclas[e.key] = false; };
    window.addEventListener("keydown", baixo);
    window.addEventListener("keyup", cima);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", baixo); window.removeEventListener("keyup", cima); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mover = (e) => {
    const r = area.current.getBoundingClientRect();
    jogo.current.carro = Math.min(1 - CARRO, Math.max(CARRO, (e.clientX - r.left) / r.width));
  };

  const g = jogo.current;
  const resta = Math.max(0, Math.ceil(DURACAO - (performance.now() - g.inicio) / 1000));
  return (
    <div className="jg-portaria">
      <div className="jg-placar">
        <span>{"❤️".repeat(Math.max(0, g.vidas))}{"🤍".repeat(3 - Math.max(0, g.vidas))}</span>
        <div className="jg-barra tempo"><i style={{ width: `${(resta / DURACAO) * 100}%` }} /></div>
        <span>⏱️ {resta}s · ⭐ <b>{g.pontos}</b></span>
      </div>
      <p className="jg-instrucao">Arraste o dedo ou o mouse (ou use ← →) para pegar 📦 ✉️ 🍕 🎁. Desvie do 🧱 entulho!</p>
      <div className="jg-portaria-area" ref={area} onPointerMove={mover} onPointerDown={mover} style={{ height: ALTURA }}>
        {g.itens.map((it) => (
          <span key={it.id} className="jg-cai" style={{ left: `${it.x * 100}%`, top: it.y }}>{it.emoji}</span>
        ))}
        {g.efeitos.map((e) => (
          <span key={`e${e.id}`} className={`jg-efeito ${e.texto === "💥" ? "ruim" : ""}`} style={{ left: `${e.x * 100}%` }}>{e.texto}</span>
        ))}
        <div className="jg-carrinho" style={{ left: `${g.carro * 100}%`, width: `${CARRO * 200}%` }}>🛒<small>Portaria</small></div>
      </div>
    </div>
  );
}
