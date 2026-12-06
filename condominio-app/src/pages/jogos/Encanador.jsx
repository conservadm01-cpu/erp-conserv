import React, { useEffect, useMemo, useRef, useState } from "react";
import { embaralhar } from "./comum.js";

// Conexões de cada peça: N=1, L(este)=2, S=4, O(oeste)=8.
const N_ = 1, L_ = 2, S_ = 4, O_ = 8;
const DIR = [[N_, -1, 0, S_], [L_, 0, 1, O_], [S_, 1, 0, N_], [O_, 0, -1, L_]];
const girar = (m) => ((m << 1) | (m >> 3)) & 15;
const NIVEIS = [4, 5, 6];

function gerar(n) {
  // caminho aleatório do canto superior esquerdo ao inferior direito (busca em profundidade)
  const visto = new Set();
  const caminho = [];
  const dfs = (l, c) => {
    visto.add(`${l},${c}`); caminho.push([l, c]);
    if (l === n - 1 && c === n - 1) return true;
    for (const [, dl, dc] of embaralhar(DIR)) {
      const nl = l + dl, nc = c + dc;
      if (nl >= 0 && nl < n && nc >= 0 && nc < n && !visto.has(`${nl},${nc}`) && dfs(nl, nc)) return true;
    }
    caminho.pop();
    return false;
  };
  dfs(0, 0);
  const g = Array.from({ length: n }, () => Array(n).fill(0));
  caminho.forEach(([l, c], i) => {
    let m = 0;
    const lig = (a, b) => { const d = DIR.find(([, dl, dc]) => dl === b[0] - a[0] && dc === b[1] - a[1]); return d[0]; };
    if (i === 0) m |= O_; else m |= lig([l, c], caminho[i - 1]);
    if (i === caminho.length - 1) m |= L_; else m |= lig([l, c], caminho[i + 1]);
    g[l][c] = m;
  });
  const pecas = [N_ | S_, N_ | L_, N_ | L_ | S_];
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (!g[l][c]) g[l][c] = pecas[Math.floor(Math.random() * pecas.length)];
  // embaralha as rotações
  let emb;
  do {
    emb = g.map((linha) => linha.map((m) => { let x = m; for (let k = Math.floor(Math.random() * 4); k > 0; k--) x = girar(x); return x; }));
  } while (fluxo(emb).chegou);
  return emb;
}

// Água entra pela esquerda da primeira célula; vê até onde chega.
function fluxo(g) {
  const n = g.length;
  const molhado = new Set();
  if (!(g[0][0] & O_)) return { molhado, chegou: false };
  const fila = [[0, 0]];
  molhado.add("0,0");
  while (fila.length) {
    const [l, c] = fila.shift();
    for (const [bit, dl, dc, oposto] of DIR) {
      const nl = l + dl, nc = c + dc;
      if (g[l][c] & bit && nl >= 0 && nl < n && nc >= 0 && nc < n && g[nl][nc] & oposto && !molhado.has(`${nl},${nc}`)) {
        molhado.add(`${nl},${nc}`); fila.push([nl, nc]);
      }
    }
  }
  return { molhado, chegou: molhado.has(`${n - 1},${n - 1}`) && !!(g[n - 1][n - 1] & L_) };
}

function Cano({ m, molhado }) {
  const cor = molhado ? "#0ea5e9" : "#94a3b8";
  const pontas = { [N_]: [50, 0], [L_]: [100, 50], [S_]: [50, 100], [O_]: [0, 50] };
  return (
    <svg viewBox="0 0 100 100" className="jg-cano-svg">
      {Object.entries(pontas).map(([bit, [x, y]]) => (m & bit ? <line key={bit} x1="50" y1="50" x2={x} y2={y} stroke={cor} strokeWidth="22" strokeLinecap="butt" /> : null))}
      <circle cx="50" cy="50" r="11" fill={cor} />
    </svg>
  );
}

export default function Encanador({ aoTerminar }) {
  const [nivel, setNivel] = useState(0);
  const [grade, setGrade] = useState(() => gerar(NIVEIS[0]));
  const [segundos, setSegundos] = useState(0);
  const [giros, setGiros] = useState(0);
  const [pontos, setPontos] = useState(0);
  const [comemorar, setComemorar] = useState(false);
  const fim = useRef(false);
  const { molhado, chegou } = useMemo(() => fluxo(grade), [grade]);
  const n = grade.length;

  useEffect(() => { const t = setInterval(() => setSegundos((s) => s + 1), 1000); return () => clearInterval(t); }, []);

  useEffect(() => {
    if (!chegou || comemorar) return;
    setComemorar(true);
    const ganho = Math.max(30, 100 - Math.max(0, segundos - n * 7) * 2);
    const total = pontos + ganho;
    setPontos(total);
    setTimeout(() => {
      if (nivel + 1 >= NIVEIS.length) {
        fim.current = true;
        aoTerminar({ pontos: total, acertos: NIVEIS.length, total: giros, frase: `Água em todos os apartamentos! 3 níveis com ${giros} giros.` });
      } else {
        setNivel(nivel + 1); setGrade(gerar(NIVEIS[nivel + 1])); setSegundos(0); setComemorar(false);
      }
    }, 1300);
  }, [chegou]); // eslint-disable-line react-hooks/exhaustive-deps

  const tocar = (l, c) => {
    if (chegou) return;
    setGiros((g) => g + 1);
    setGrade((g) => g.map((linha, i) => (i !== l ? linha : linha.map((m, k) => (k === c ? girar(m) : m)))));
  };
  const desistir = () => {
    if (fim.current) return;
    fim.current = true;
    aoTerminar({ pontos, acertos: nivel, total: giros, frase: `Você completou ${nivel} de ${NIVEIS.length} níveis.` });
  };

  return (
    <div className="jg-encanador">
      <div className="jg-placar">
        <span>Nível <b>{nivel + 1}</b> de {NIVEIS.length}</span>
        <div className="jg-barra"><i style={{ width: `${((nivel + (chegou ? 1 : 0)) / NIVEIS.length) * 100}%` }} /></div>
        <span>🔄 {giros} · ⏱️ {segundos}s · ⭐ {pontos}</span>
      </div>
      <p className="jg-instrucao">Toque nos canos para girar. Leve a água da <b>caixa d'água</b> até o <b>apartamento</b>.</p>
      <div className="jg-cano-area">
        <div className="jg-cano-ponta topo" style={{ top: `${100 / n / 2}%` }}>🛢️</div>
        <div className={`jg-cano-grade ${chegou ? "ok" : ""}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
          {grade.map((linha, l) => linha.map((m, c) => (
            <button key={`${l}-${c}`} className="jg-cano" onClick={() => tocar(l, c)} aria-label="Girar cano">
              <Cano m={m} molhado={molhado.has(`${l},${c}`)} />
            </button>
          )))}
        </div>
        <div className="jg-cano-ponta fim" style={{ bottom: `${100 / n / 2}%` }}>{chegou ? "🚿" : "🏠"}</div>
      </div>
      <div className={`jg-aviso ${chegou ? "bom" : "vazio"}`}>{chegou ? "💧 A água chegou! Próximo nível…" : "Dica: comece pela saída da caixa d'água."}</div>
      <button className="jg-link" onClick={desistir}>Parar e ver o resultado</button>
    </div>
  );
}
