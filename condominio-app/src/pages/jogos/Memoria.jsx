import React, { useEffect, useMemo, useRef, useState } from "react";
import { embaralhar } from "./comum.js";

const PARES = [
  { problema: ["💧", "Vazamento na área comum"], solucao: ["📸", "Ocorrência com foto"] },
  { problema: ["🎉", "Quero usar o salão de festas"], solucao: ["📅", "Reserva na agenda"] },
  { problema: ["🔌", "Preciso de um eletricista"], solucao: ["⭐", "Prestador avaliado pelos vizinhos"] },
  { problema: ["🚱", "Vai faltar água na terça"], solucao: ["📌", "Comunicado fixado + WhatsApp"] },
  { problema: ["🧯", "Extintores e caixa d'água"], solucao: ["🗓️", "Manutenção programada"] },
  { problema: ["🚗", "Carro estranho na garagem"], solucao: ["📹", "Câmeras do condomínio"] },
  { problema: ["🔑", "Esqueci a minha senha"], solucao: ["✉️", "Link no e-mail"] },
  { problema: ["📄", "AVCB perto de vencer"], solucao: ["⏰", "Alerta de vencimento"] },
];

export default function Memoria({ aoTerminar }) {
  const cartas = useMemo(() => embaralhar(PARES.flatMap((p, k) => [
    { id: `${k}p`, par: k, tipo: "problema", emoji: p.problema[0], texto: p.problema[1] },
    { id: `${k}s`, par: k, tipo: "solucao", emoji: p.solucao[0], texto: p.solucao[1] },
  ])), []);
  const [viradas, setViradas] = useState([]);
  const [achadas, setAchadas] = useState([]);
  const [jogadas, setJogadas] = useState(0);
  const [segundos, setSegundos] = useState(0);
  const [ultimo, setUltimo] = useState(null);
  const fim = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (achadas.length === PARES.length && !fim.current) {
      fim.current = true;
      const pontos = Math.max(20, Math.min(200, 200 - (jogadas - PARES.length) * 8 - Math.max(0, segundos - 60)));
      setTimeout(() => aoTerminar({ pontos, acertos: PARES.length, total: jogadas, frase: `Você encontrou os ${PARES.length} pares em ${jogadas} jogadas e ${segundos}s.` }), 900);
    }
  }, [achadas]); // eslint-disable-line react-hooks/exhaustive-deps

  const virar = (c) => {
    if (viradas.length === 2 || viradas.includes(c.id) || achadas.includes(c.par)) return;
    const novas = [...viradas, c.id];
    setViradas(novas);
    if (novas.length === 2) {
      setJogadas((j) => j + 1);
      const [a, b] = novas.map((id) => cartas.find((x) => x.id === id));
      if (a.par === b.par) {
        setTimeout(() => { setAchadas((x) => [...x, a.par]); setViradas([]); setUltimo(a.par); }, 500);
      } else setTimeout(() => setViradas([]), 1100);
    }
  };

  return (
    <div className="jg-memoria">
      <div className="jg-placar">
        <span>🧩 <b>{achadas.length}</b> de {PARES.length} pares</span>
        <div className="jg-barra"><i style={{ width: `${(achadas.length / PARES.length) * 100}%` }} /></div>
        <span>🔁 {jogadas} · ⏱️ {segundos}s</span>
      </div>
      <p className="jg-instrucao">Vire duas cartas: junte cada <b className="tag-prob">problema</b> com a sua <b className="tag-sol">solução</b>.</p>
      <div className="jg-cartas">
        {cartas.map((c) => {
          const aberta = viradas.includes(c.id) || achadas.includes(c.par);
          return (
            <button key={c.id} className={`jg-carta ${aberta ? "aberta" : ""} ${achadas.includes(c.par) ? "achada" : ""} ${c.tipo}`} onClick={() => virar(c)} aria-label={aberta ? c.texto : "Carta virada"}>
              <span className="jg-carta-verso">?</span>
              <span className="jg-carta-frente">
                <span className="jg-carta-emoji">{c.emoji}</span>
                <span>{c.texto}</span>
                <small>{c.tipo === "problema" ? "problema" : "solução"}</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className={`jg-aviso ${ultimo !== null ? "bom" : "vazio"}`}>
        {ultimo !== null ? `✅ ${PARES[ultimo].problema[1]} → ${PARES[ultimo].solucao[1]}` : "Dica: memorize onde cada carta está!"}
      </div>
    </div>
  );
}
