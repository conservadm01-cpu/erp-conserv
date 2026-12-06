import React, { useEffect, useMemo, useRef, useState } from "react";
import { embaralhar } from "./comum.js";

const LIXEIRAS = [
  { id: "papel", nome: "Papel", cor: "#2563eb", emoji: "📄" },
  { id: "plastico", nome: "Plástico", cor: "#dc2626", emoji: "🧴" },
  { id: "metal", nome: "Metal", cor: "#ca8a04", emoji: "🥫" },
  { id: "vidro", nome: "Vidro", cor: "#16a34a", emoji: "🍾" },
  { id: "comum", nome: "Orgânico e rejeito", cor: "#78716c", emoji: "🍌" },
  { id: "especial", nome: "Descarte especial", cor: "#ea580c", emoji: "⚠️" },
];

const ITENS = [
  { nome: "Jornal velho", emoji: "📰", vai: "papel" },
  { nome: "Caixa de papelão desmontada", emoji: "📦", vai: "papel" },
  { nome: "Revista", emoji: "📖", vai: "papel" },
  { nome: "Caixa de pizza engordurada", emoji: "🍕", vai: "comum", porque: "Papel sujo de gordura não recicla. Vai no lixo comum." },
  { nome: "Guardanapo usado", emoji: "🧻", vai: "comum", porque: "Papel sujo ou úmido não é reciclável." },
  { nome: "Garrafa PET", emoji: "🥤", vai: "plastico" },
  { nome: "Pote de iogurte lavado", emoji: "🥛", vai: "plastico" },
  { nome: "Sacola plástica", emoji: "🛍️", vai: "plastico" },
  { nome: "Frasco de xampu vazio", emoji: "🧴", vai: "plastico" },
  { nome: "Lata de refrigerante", emoji: "🥫", vai: "metal" },
  { nome: "Tampinha de metal", emoji: "🔩", vai: "metal" },
  { nome: "Garrafa de vidro", emoji: "🍾", vai: "vidro" },
  { nome: "Pote de vidro de geleia", emoji: "🫙", vai: "vidro" },
  { nome: "Espelho quebrado", emoji: "🪞", vai: "comum", porque: "Espelho não recicla com o vidro comum. Embrulhe em jornal, escreva \"cuidado, vidro\" e descarte no lixo comum." },
  { nome: "Casca de banana", emoji: "🍌", vai: "comum" },
  { nome: "Borra de café", emoji: "☕", vai: "comum", porque: "É orgânico. Ótimo para compostagem, se o prédio tiver!" },
  { nome: "Fralda descartável", emoji: "👶", vai: "comum" },
  { nome: "Pilhas usadas", emoji: "🔋", vai: "especial", porque: "Pilhas têm metais pesados. Leve a um ponto de coleta, que muitos mercados têm." },
  { nome: "Lâmpada fluorescente", emoji: "💡", vai: "especial", porque: "Tem mercúrio. Vai para um ponto de coleta, nunca no lixo comum." },
  { nome: "Óleo de cozinha usado", emoji: "🫗", vai: "especial", porque: "Guarde numa garrafa PET fechada e leve a um ponto de coleta. Na pia, entope o encanamento do prédio." },
  { nome: "Celular velho", emoji: "📱", vai: "especial", porque: "Eletrônicos vão para pontos de coleta de lixo eletrônico." },
  { nome: "Remédio vencido", emoji: "💊", vai: "especial", porque: "Muitas farmácias recebem remédios vencidos. Nunca jogue no vaso." },
];

const TEMPO = 60;

export default function Lixo({ aoTerminar }) {
  const fila = useMemo(() => embaralhar(ITENS), []);
  const [i, setI] = useState(0);
  const [certos, setCertos] = useState(0);
  const [erros, setErros] = useState(0);
  const [resta, setResta] = useState(TEMPO);
  const [aviso, setAviso] = useState(null); // { bom, texto }
  const fim = useRef(false);
  const estado = useRef({ certos: 0, erros: 0 });
  estado.current = { certos, erros };

  const terminar = (ultimo = estado.current) => {
    if (fim.current) return;
    fim.current = true;
    const pontos = Math.max(0, ultimo.certos * 10 - ultimo.erros * 3);
    aoTerminar({ pontos, acertos: ultimo.certos, total: ultimo.certos + ultimo.erros, frase: `${ultimo.certos} itens no lugar certo e ${ultimo.erros} erro(s).` });
  };

  useEffect(() => {
    const t = setInterval(() => setResta((r) => r - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (resta <= 0) terminar(); }, [resta]); // eslint-disable-line react-hooks/exhaustive-deps

  const item = fila[i];
  const jogar = (lixeira) => {
    if (aviso || !item || fim.current) return;
    const ok = lixeira === item.vai;
    const certa = LIXEIRAS.find((l) => l.id === item.vai);
    const novo = { certos: certos + (ok ? 1 : 0), erros: erros + (ok ? 0 : 1) };
    ok ? setCertos(novo.certos) : setErros(novo.erros);
    setAviso({ bom: ok, texto: ok ? item.porque || "Isso!" : `Era em ${certa.nome}. ${item.porque || ""}` });
    setTimeout(() => {
      setAviso(null);
      if (i + 1 >= fila.length) terminar(novo);
      else setI(i + 1);
    }, ok ? (item.porque ? 1500 : 450) : 2300);
  };

  return (
    <div className="jg-lixo">
      <div className="jg-placar">
        <span>⏱️ <b>{Math.max(0, resta)}s</b></span>
        <div className="jg-barra tempo"><i style={{ width: `${(Math.max(0, resta) / TEMPO) * 100}%` }} /></div>
        <span>✅ {certos} · ❌ {erros}</span>
      </div>
      <div className="jg-item-vez">
        {item && (
          <div className={`jg-item ${aviso ? (aviso.bom ? "bom" : "ruim") : ""}`} key={i}>
            <span className="jg-item-emoji">{item.emoji}</span>
            <strong>{item.nome}</strong>
          </div>
        )}
        <div className={`jg-aviso ${aviso ? (aviso.bom ? "bom" : "ruim") : "vazio"}`}>{aviso ? aviso.texto : "Em qual lixeira vai?"}</div>
      </div>
      <div className="jg-lixeiras">
        {LIXEIRAS.map((l) => (
          <button key={l.id} className="jg-lixeira" style={{ "--cor": l.cor }} onClick={() => jogar(l.id)} disabled={!!aviso}>
            <span>{l.emoji}</span>
            <b>{l.nome}</b>
          </button>
        ))}
      </div>
      <p className="jg-rodape">Dica: lave as embalagens antes de separar. Embalagem suja contamina o resto do reciclável.</p>
    </div>
  );
}
