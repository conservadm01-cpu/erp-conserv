import React, { useEffect, useMemo, useRef, useState } from "react";
import { embaralhar } from "./comum.js";

const BANCO = [
  "SINDICO", "PORTARIA", "PISCINA", "ELEVADOR", "GARAGEM", "SALAO", "VIZINHO", "ASSEMBLEIA", "JARDIM", "ZELADOR",
  "PORTEIRO", "RESERVA", "ACADEMIA", "CHURRASCO", "INTERFONE", "REGIMENTO", "QUADRA", "MUDANCA", "VISITA", "ENCOMENDA",
  "CONDOMINO", "HALL", "ESCADA", "TERRACO", "CONSELHO", "PLAYGROUND",
];
const N = 10;
const DIRECOES = [[0, 1], [1, 0], [1, 1], [-1, 1]];
const CORES = ["#fde68a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#ddd6fe", "#fed7aa", "#a5f3fc", "#fecaca"];
const LETRAS = "ABCDEFGHIJLMNOPQRSTUVXZ";

function montar() {
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    const g = Array.from({ length: N }, () => Array(N).fill(""));
    const postas = [];
    for (const p of embaralhar(BANCO)) {
      if (postas.length === 8) break;
      if (p.length > N) continue;
      let ok = false;
      for (let t = 0; t < 120 && !ok; t++) {
        const [dl, dc] = DIRECOES[Math.floor(Math.random() * DIRECOES.length)];
        const palavra = Math.random() < 0.25 ? [...p].reverse().join("") : p;
        const l0 = Math.floor(Math.random() * N), c0 = Math.floor(Math.random() * N);
        const lf = l0 + dl * (p.length - 1), cf = c0 + dc * (p.length - 1);
        if (lf < 0 || lf >= N || cf < 0 || cf >= N) continue;
        if ([...palavra].every((ch, i) => [ "", ch ].includes(g[l0 + dl * i][c0 + dc * i]))) {
          [...palavra].forEach((ch, i) => { g[l0 + dl * i][c0 + dc * i] = ch; });
          postas.push(p);
          ok = true;
        }
      }
    }
    if (postas.length === 8) {
      for (const linha of g) for (let c = 0; c < N; c++) if (!linha[c]) linha[c] = LETRAS[Math.floor(Math.random() * LETRAS.length)];
      return { grade: g, palavras: postas };
    }
  }
  return null;
}

const linhaEntre = ([l1, c1], [l2, c2]) => {
  const dl = Math.sign(l2 - l1), dc = Math.sign(c2 - c1);
  const n = Math.max(Math.abs(l2 - l1), Math.abs(c2 - c1));
  if (!(l1 === l2 || c1 === c2 || Math.abs(l2 - l1) === Math.abs(c2 - c1))) return null;
  return Array.from({ length: n + 1 }, (_, i) => [l1 + dl * i, c1 + dc * i]);
};

export default function CacaPalavras({ aoTerminar }) {
  const { grade, palavras } = useMemo(montar, []);
  const [inicio, setInicio] = useState(null);
  const [achadas, setAchadas] = useState([]); // { palavra, celulas, cor }
  const [erro, setErro] = useState(null);
  const [segundos, setSegundos] = useState(0);
  const fim = useRef(false);

  useEffect(() => { const t = setInterval(() => setSegundos((s) => s + 1), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (achadas.length === palavras.length && !fim.current) {
      fim.current = true;
      const pontos = Math.min(260, achadas.length * 20 + Math.max(0, 100 - Math.max(0, segundos - 60)));
      setTimeout(() => aoTerminar({ pontos, acertos: achadas.length, total: palavras.length, frase: `Você achou as ${palavras.length} palavras em ${segundos}s.` }), 700);
    }
  }, [achadas]); // eslint-disable-line react-hooks/exhaustive-deps

  const tocar = (l, c) => {
    if (!inicio) { setInicio([l, c]); return; }
    const cel = linhaEntre(inicio, [l, c]);
    setInicio(null);
    if (!cel || cel.length < 2) return;
    const texto = cel.map(([a, b]) => grade[a][b]).join("");
    const p = palavras.find((x) => (x === texto || x === [...texto].reverse().join("")) && !achadas.some((a) => a.palavra === x));
    if (p) setAchadas((a) => [...a, { palavra: p, celulas: cel, cor: CORES[a.length % CORES.length] }]);
    else { setErro(cel); setTimeout(() => setErro(null), 500); }
  };
  const desistir = () => {
    if (fim.current) return;
    fim.current = true;
    aoTerminar({ pontos: achadas.length * 20, acertos: achadas.length, total: palavras.length, frase: `Você achou ${achadas.length} de ${palavras.length} palavras. Faltaram: ${palavras.filter((p) => !achadas.some((a) => a.palavra === p)).join(", ")}.` });
  };

  const corDe = (l, c) => achadas.find((a) => a.celulas.some(([x, y]) => x === l && y === c))?.cor;
  const ehErro = (l, c) => erro?.some(([x, y]) => x === l && y === c);

  return (
    <div className="jg-caca">
      <div className="jg-placar">
        <span>🔎 <b>{achadas.length}</b> de {palavras.length}</span>
        <div className="jg-barra"><i style={{ width: `${(achadas.length / palavras.length) * 100}%` }} /></div>
        <span>⏱️ {segundos}s</span>
      </div>
      <div className="jg-caca-corpo">
        <div className="jg-caca-grade" style={{ gridTemplateColumns: `repeat(${N}, 1fr)` }}>
          {grade.map((linha, l) => linha.map((ch, c) => (
            <button key={`${l}-${c}`} onClick={() => tocar(l, c)}
              className={`jg-caca-cel ${inicio && inicio[0] === l && inicio[1] === c ? "inicio" : ""} ${ehErro(l, c) ? "erro" : ""}`}
              style={corDe(l, c) ? { background: corDe(l, c) } : undefined}>{ch}</button>
          )))}
        </div>
        <div className="jg-caca-lista">
          <p className="jg-instrucao">Toque na <b>primeira</b> e na <b>última</b> letra da palavra. Vale na horizontal, vertical, diagonal e de trás para frente.</p>
          <ul>
            {palavras.map((p) => {
              const a = achadas.find((x) => x.palavra === p);
              return <li key={p} className={a ? "achada" : ""} style={a ? { background: a.cor } : undefined}>{p}</li>;
            })}
          </ul>
          <button className="jg-link" onClick={desistir}>Desistir e ver o resultado</button>
        </div>
      </div>
    </div>
  );
}
