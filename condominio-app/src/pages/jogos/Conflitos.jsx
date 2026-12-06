import React, { useMemo, useState } from "react";
import { embaralhar } from "./comum.js";

// Em cada caso, uma opção é a melhor (melhor: true).
const CASOS = [
  {
    emoji: "🔊", titulo: "Som alto às 23h de uma terça", situacao: "O apartamento ao lado está com música alta e você precisa acordar às 6h.",
    opcoes: [
      { t: "Bater na porta gritando que vai chamar a polícia", h: -25, r: "A pessoa fica na defensiva e a briga começa. Da próxima vez, ela nem abre a porta." },
      { t: "Mandar uma mensagem educada pedindo para baixar; se repetir, registrar uma ocorrência", h: 20, melhor: true, r: "Muitas vezes a pessoa nem percebe. Se repetir, a ocorrência dá à gestão o histórico para agir." },
      { t: "Postar uma indireta no grupo geral", h: -15, r: "Expõe o vizinho, gera fofoca e não resolve. Todo mundo fica constrangido." },
    ],
  },
  {
    emoji: "🚗", titulo: "Carro na sua vaga", situacao: "Chegou do trabalho e tem um carro desconhecido na sua vaga de garagem.",
    opcoes: [
      { t: "Pedir à portaria para localizar o dono e conversar com calma", h: 20, melhor: true, r: "Resolve em minutos. Se virar hábito, a gestão adverte com base no regimento." },
      { t: "Bloquear o carro com o seu e ir dormir", h: -25, r: "Vira uma guerra, e você pode ter problemas se alguém precisar sair numa emergência." },
      { t: "Estacionar na vaga de outro vizinho", h: -15, r: "Agora são dois vizinhos irritados, e o problema continua." },
    ],
  },
  {
    emoji: "🐶", titulo: "Latidos o dia todo", situacao: "O cachorro do vizinho late das 8h às 18h, enquanto o dono trabalha fora.",
    opcoes: [
      { t: "Reclamar com todos, menos com o dono", h: -15, r: "O dono continua sem saber, e você vira o fofoqueiro do prédio." },
      { t: "Contar com jeito, porque ele pode não saber, e sugerir passeador, brinquedos ou adestramento", h: 20, melhor: true, r: "A maioria dos tutores não sabe que o pet late quando eles saem. Com uma sugestão, a conversa vira ajuda." },
      { t: "Ameaçar chamar a vigilância sanitária no grupo", h: -20, r: "A ameaça pública fecha o diálogo antes mesmo de ele começar." },
    ],
  },
  {
    emoji: "💧", titulo: "Mancha de infiltração", situacao: "Apareceu uma mancha de umidade no seu teto, bem embaixo do banheiro do vizinho de cima.",
    opcoes: [
      { t: "Esperar para ver se some sozinha", h: -10, r: "Infiltração só piora: o reparo fica mais caro e pode virar mofo." },
      { t: "Quebrar o teto, consertar e mandar a conta sem avisar", h: -15, r: "Sem combinar antes, o vizinho contesta o valor e a relação azeda." },
      { t: "Fotografar, conversar com o vizinho e combinar uma visita técnica, registrando no app", h: 20, melhor: true, r: "Com fotos e datas registradas, fica fácil descobrir a origem e dividir a responsabilidade de forma justa." },
    ],
  },
  {
    emoji: "🔨", titulo: "Furadeira no sábado às 8h", situacao: "O vizinho começou uma reforma barulhenta bem cedo no sábado.",
    opcoes: [
      { t: "Ver o horário permitido no regimento, em Documentos, e conversar ou acionar a gestão", h: 20, melhor: true, r: "Com a regra na mão, a conversa é objetiva e ninguém leva para o lado pessoal." },
      { t: "Desligar o disjuntor do apartamento dele", h: -30, r: "Mexer na instalação de outra pessoa é perigoso e pode gerar processo." },
      { t: "Colocar música alta para \"responder\"", h: -25, r: "Agora são dois barulhos, e o prédio inteiro sofre." },
    ],
  },
  {
    emoji: "🗑️", titulo: "Lixo no corredor", situacao: "Toda noite aparece um saco de lixo no hall do seu andar, fora do horário da coleta.",
    opcoes: [
      { t: "Colar um bilhete anônimo e agressivo no elevador", h: -15, r: "Bilhete anônimo gera desconfiança entre todos os vizinhos." },
      { t: "Lembrar o vizinho com educação e sugerir à gestão um comunicado sobre os horários", h: 20, melhor: true, r: "Um comunicado oficial lembra a todos sem expor ninguém, e a conversa direta resolve o caso." },
      { t: "Deixar o saco na porta dele", h: -30, r: "Revanche só aumenta o conflito, e o cheiro continua no andar." },
    ],
  },
  {
    emoji: "⚽", titulo: "Bola na garagem", situacao: "Crianças estão jogando bola na garagem enquanto os carros manobram.",
    opcoes: [
      { t: "Tomar a bola e não devolver", h: -20, r: "As crianças ficam magoadas e os pais, bravos com você." },
      { t: "Conversar com os pais sobre o risco e mostrar que a quadra pode ser reservada no app", h: 20, melhor: true, r: "Segurança em primeiro lugar, com uma alternativa divertida. Todo mundo sai ganhando." },
      { t: "Gritar da janela", h: -25, r: "Assusta as crianças, constrange as famílias e não resolve." },
    ],
  },
];

export default function Conflitos({ aoTerminar }) {
  const casos = useMemo(() => embaralhar(CASOS).map((c) => ({ ...c, opcoes: embaralhar(c.opcoes) })), []);
  const [i, setI] = useState(0);
  const [harmonia, setHarmonia] = useState(40);
  const [escolha, setEscolha] = useState(null);
  const [acertos, setAcertos] = useState(0);
  const caso = casos[i];

  const escolher = (k) => {
    if (escolha !== null) return;
    setEscolha(k);
    setHarmonia((h) => Math.max(0, Math.min(100, h + caso.opcoes[k].h)));
    if (caso.opcoes[k].melhor) setAcertos((a) => a + 1);
  };
  const proximo = () => {
    if (i + 1 >= casos.length) {
      aoTerminar({ pontos: acertos * 20 + harmonia, acertos, total: casos.length, frase: `Harmonia final do prédio: ${harmonia}%. Você escolheu a melhor saída em ${acertos} de ${casos.length} casos.` });
      return;
    }
    setI(i + 1);
    setEscolha(null);
  };
  const humor = harmonia >= 80 ? "😄" : harmonia >= 55 ? "🙂" : harmonia >= 30 ? "😐" : "😠";

  return (
    <div className="jg-conflitos">
      <div className="jg-harmonia">
        <span>Harmonia do prédio</span>
        <div className="jg-medidor"><i style={{ width: `${harmonia}%`, background: harmonia >= 55 ? "#16a34a" : harmonia >= 30 ? "#ca8a04" : "#dc2626" }} /></div>
        <b>{humor} {harmonia}%</b>
      </div>
      <div className="jg-caso">
        <small>Caso {i + 1} de {casos.length}</small>
        <h2><span>{caso.emoji}</span> {caso.titulo}</h2>
        <p>{caso.situacao} <b>O que você faz?</b></p>
      </div>
      <div className="jg-opcoes">
        {caso.opcoes.map((op, k) => {
          const estado = escolha === null ? "" : op.melhor ? "certa" : k === escolha ? "errada" : "apagada";
          return (
            <button key={k} className={`jg-opcao ${estado}`} onClick={() => escolher(k)} disabled={escolha !== null}>
              {op.t}
              {escolha !== null && (k === escolha || op.melhor) && <span className={`jg-delta ${op.h > 0 ? "mais" : "menos"}`}>{op.h > 0 ? "+" : ""}{op.h}</span>}
            </button>
          );
        })}
      </div>
      {escolha !== null && (
        <div className={`jg-retorno ${caso.opcoes[escolha].melhor ? "bom" : "ruim"}`}>
          <strong>{caso.opcoes[escolha].melhor ? "Boa mediação! 🕊️" : "Hum… isso pode piorar as coisas."}</strong>
          <p>{caso.opcoes[escolha].r}</p>
          {!caso.opcoes[escolha].melhor && <p>✅ Melhor saída: {caso.opcoes.find((o) => o.melhor).r}</p>}
          <button className="jg-botao" onClick={proximo}>{i + 1 >= casos.length ? "Ver resultado" : "Próximo caso →"}</button>
        </div>
      )}
    </div>
  );
}
