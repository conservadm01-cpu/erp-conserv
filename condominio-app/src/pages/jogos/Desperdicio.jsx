import React, { useEffect, useRef, useState } from "react";

const COMODOS = [
  { id: "cozinha", nome: "Cozinha", fundo: "linear-gradient(160deg,#fff7ed,#fde7c8)" },
  { id: "banheiro", nome: "Banheiro", fundo: "linear-gradient(160deg,#ecfeff,#c9eef5)" },
  { id: "sala", nome: "Sala", fundo: "linear-gradient(160deg,#f5f3ff,#e2dcfb)" },
  { id: "corredor", nome: "Corredor do prédio", fundo: "linear-gradient(160deg,#f8fafc,#e2e8f0)" },
  { id: "garagem", nome: "Garagem", fundo: "linear-gradient(160deg,#f4f4f5,#d6d6db)" },
  { id: "lazer", nome: "Jardim e piscina", fundo: "linear-gradient(160deg,#f0fdf4,#c7ecd3)" },
];

// d = é desperdício? Cada pista tem a explicação e o que fazer.
const PISTAS = [
  { comodo: "cozinha", x: 28, y: 52, emoji: "🚰", titulo: "Torneira pingando sem parar", d: true, explica: "Uma torneira pingando pode jogar fora dezenas de litros por dia. Normalmente basta trocar o reparo ou a vedação." },
  { comodo: "cozinha", x: 72, y: 60, emoji: "🧺", titulo: "Máquina de lavar ligada com só três peças", d: true, explica: "Use a máquina com a carga cheia. Gasta quase a mesma água e luz para lavar muito mais roupa." },
  { comodo: "banheiro", x: 30, y: 58, emoji: "🚽", titulo: "Vaso com um fiozinho de água escorrendo o tempo todo", d: true, explica: "Vazamento na descarga é silencioso e caro. Teste: jogue um pouco de borra de café no vaso; se ela se mexer sem dar descarga, há vazamento." },
  { comodo: "banheiro", x: 72, y: 45, emoji: "🪥", titulo: "Torneira fechada enquanto escova os dentes", d: false, explica: "Perfeito! Fechar a torneira enquanto escova economiza muitos litros por dia." },
  { comodo: "sala", x: 25, y: 48, emoji: "❄️", titulo: "Ar-condicionado ligado com a janela aberta", d: true, explica: "O ar gelado vai embora e o aparelho trabalha dobrado. Feche portas e janelas, e mantenha os filtros limpos." },
  { comodo: "sala", x: 55, y: 66, emoji: "📺", titulo: "TV ligada, sem ninguém na sala, há duas horas", d: true, explica: "Desligue o que ninguém está usando. O timer da TV ajuda quem cochila no sofá." },
  { comodo: "sala", x: 82, y: 38, emoji: "🌤️", titulo: "Cortina aberta e luz apagada às 15h", d: false, explica: "Isso mesmo: luz natural é de graça!" },
  { comodo: "corredor", x: 30, y: 40, emoji: "💡", titulo: "Lâmpadas do corredor acesas o dia todo", d: true, explica: "Sugira à gestão sensores de presença ou timer nas áreas comuns. A conta de luz do condomínio é dividida por todos." },
  { comodo: "corredor", x: 70, y: 62, emoji: "♻️", titulo: "Lixeiras de recicláveis separadas por cor", d: false, explica: "Ótimo! Coleta seletiva organizada diminui o lixo comum." },
  { comodo: "garagem", x: 35, y: 58, emoji: "🚿", titulo: "Mangueira lavando a calçada e o carro, aberta direto", d: true, explica: "Use balde e vassoura. Se o condomínio tiver água de reúso ou da chuva, melhor ainda. Mangueira aberta gasta muita água em poucos minutos." },
  { comodo: "garagem", x: 75, y: 38, emoji: "🔆", titulo: "Lâmpadas de LED com sensor de presença", d: false, explica: "Excelente: o LED gasta bem menos, e o sensor só acende quando tem alguém." },
  { comodo: "lazer", x: 30, y: 60, emoji: "🏊", titulo: "Piscina descoberta a semana inteira, sem uso", d: true, explica: "A água evapora e a sujeira cai. Uma capa protege, reduz a reposição de água e os produtos químicos." },
  { comodo: "lazer", x: 72, y: 50, emoji: "🪴", titulo: "Jardim regado no fim da tarde", d: false, explica: "Certo! Regar cedo ou no fim da tarde evita que a água evapore com o sol forte." },
  { comodo: "lazer", x: 52, y: 28, emoji: "🌧️", titulo: "Caixa coletando água da chuva para regar", d: false, explica: "Muito bom: água da chuva é ótima para regar e lavar áreas externas." },
];

export default function Desperdicio({ aoTerminar }) {
  const [respostas, setRespostas] = useState({}); // índice → acertou?
  const [aberta, setAberta] = useState(null);
  const [segundos, setSegundos] = useState(0);
  const fim = useRef(false);
  const feitas = Object.keys(respostas).length;
  const acertos = Object.values(respostas).filter(Boolean).length;

  useEffect(() => {
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const julgar = (k, disseDesperdicio) => {
    setRespostas((r) => ({ ...r, [k]: PISTAS[k].d === disseDesperdicio }));
  };
  const fechar = () => {
    setAberta(null);
    if (Object.keys(respostas).length === PISTAS.length && !fim.current) {
      fim.current = true;
      const erros = PISTAS.length - acertos;
      const bonus = Math.max(0, 120 - segundos);
      const pontos = Math.min(300, Math.max(0, acertos * 15 - erros * 5 + (erros === 0 ? bonus : Math.round(bonus / 2))));
      const achados = PISTAS.filter((p, k) => p.d && respostas[k]).length;
      aoTerminar({ pontos, acertos, total: PISTAS.length, frase: `Você julgou certo ${acertos} de ${PISTAS.length} situações e achou ${achados} de ${PISTAS.filter((p) => p.d).length} desperdícios em ${segundos}s.` });
    }
  };

  const p = aberta !== null ? PISTAS[aberta] : null;
  const respondida = aberta !== null && aberta in respostas;

  return (
    <div className="jg-desp">
      <div className="jg-placar">
        <span>🔍 <b>{feitas}</b> de {PISTAS.length} investigados</span>
        <div className="jg-barra"><i style={{ width: `${(feitas / PISTAS.length) * 100}%` }} /></div>
        <span>⏱️ {segundos}s</span>
      </div>
      <p className="jg-instrucao">Toque em cada pista e decida: <b>é desperdício</b> ou <b>está tudo certo</b>?</p>
      <div className="jg-planta">
        {COMODOS.map((c) => (
          <div key={c.id} className="jg-comodo" style={{ background: c.fundo }}>
            <span className="jg-comodo-nome">{c.nome}</span>
            {PISTAS.map((pi, k) => pi.comodo !== c.id ? null : (
              <button key={k} className={`jg-pista ${k in respostas ? (respostas[k] ? "certa" : "errada") : ""}`}
                style={{ left: `${pi.x}%`, top: `${pi.y}%` }} onClick={() => setAberta(k)} aria-label={pi.titulo}>
                {pi.emoji}
              </button>
            ))}
          </div>
        ))}
      </div>
      {p && (
        <div className="jg-pop-fundo" onClick={() => respondida && fechar()}>
          <div className="jg-pop" onClick={(e) => e.stopPropagation()}>
            <span className="jg-pop-emoji">{p.emoji}</span>
            <strong>{p.titulo}</strong>
            {!respondida ? (
              <div className="jg-pop-botoes">
                <button className="jg-botao perigo" onClick={() => julgar(aberta, true)}>💸 É desperdício</button>
                <button className="jg-botao" onClick={() => julgar(aberta, false)}>👍 Está tudo certo</button>
              </div>
            ) : (
              <>
                <div className={`jg-retorno ${respostas[aberta] ? "bom" : "ruim"}`}>
                  <strong>{respostas[aberta] ? "Acertou! " : "Ops! "}{p.d ? "É desperdício." : "Está tudo certo."}</strong>
                  <p>{p.explica}</p>
                </div>
                <button className="jg-botao" onClick={fechar}>{feitas === PISTAS.length ? "Ver resultado" : "Continuar investigando"}</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
