import React, { useMemo, useState } from "react";
import { embaralhar } from "./comum.js";

// Banco de perguntas. "app" diz qual parte do aplicativo ajuda na situação.
const PERGUNTAS = [
  { p: "O vizinho de cima faz barulho toda noite depois das 22h. Qual o melhor primeiro passo?", o: ["Bater no teto com a vassoura", "Conversar com educação ou mandar uma mensagem direta", "Reclamar no grupo geral sem dizer o nome", "Chamar a polícia na hora"], c: 1, dica: "Muita gente nem percebe que incomoda. Uma conversa educada resolve a maioria dos casos. Se continuar, registre uma ocorrência para a gestão ter o histórico.", app: "Chat direto e Ocorrências" },
  { p: "Onde ficam as regras de horário de silêncio, de obras e de mudanças do seu prédio?", o: ["No Código Civil", "No regimento interno e na convenção do condomínio", "Só na cabeça do síndico", "Na placa do elevador, e só lá"], c: 1, dica: "Cada condomínio define os seus horários no regimento interno. Ele pode ficar disponível para todos os moradores em Documentos.", app: "Documentos" },
  { p: "Você quer fazer um churrasco no sábado. O que fazer para não dar conflito?", o: ["Chegar cedo e ocupar a churrasqueira", "Reservar com antecedência pela agenda e ler as regras do espaço", "Avisar só o porteiro", "Fazer na varanda do apartamento"], c: 1, dica: "Com a reserva no aplicativo, todos veem que o horário está ocupado. Ninguém marca duas festas no mesmo dia.", app: "Agenda" },
  { p: "Um carro está parado na sua vaga de garagem. O que é mais indicado?", o: ["Bloquear o carro com o seu", "Deixar um bilhete com xingamentos", "Pedir à portaria para localizar o dono e conversar com calma", "Esvaziar o pneu"], c: 2, dica: "A portaria identifica o dono rapidinho. Se acontecer de novo, a gestão pode advertir com base no regimento. Danificar o carro vira problema para você.", app: "Ocorrências" },
  { p: "Qual destas atitudes ajuda a baixar a taxa de condomínio?", o: ["Lavar a calçada com mangueira todo dia", "Avisar vazamentos e lâmpadas acesas à toa nas áreas comuns", "Deixar a porta da garagem aberta", "Usar o elevador de serviço para tudo"], c: 1, dica: "Água e energia das áreas comuns estão entre os maiores gastos do condomínio. Cada vazamento avisado cedo é dinheiro que fica no caixa.", app: "Ocorrências" },
  { p: "Quem decide uma obra grande nas áreas comuns, como trocar o piso da garagem?", o: ["O síndico sozinho, sempre", "A assembleia de condôminos", "O morador mais antigo", "A empresa de manutenção"], c: 1, dica: "Obras e gastos importantes passam pela assembleia, conforme a convenção. Participar é a melhor forma de opinar sobre como o dinheiro é usado.", app: "Comunicados" },
  { p: "O cachorro do vizinho late o dia todo quando ele sai para trabalhar. O que sugerir?", o: ["Reclamar com todos menos com ele", "Contar com jeito, porque ele pode não saber, e sugerir passeador ou brinquedos", "Jogar comida pela janela", "Exigir que ele se mude"], c: 1, dica: "Quem trabalha fora muitas vezes não sabe que o pet late. Avisar com gentileza e sugerir soluções funciona melhor que uma reclamação formal logo de cara.", app: "Chat direto" },
  { p: "Você precisa de um eletricista de confiança. Qual o jeito mais seguro de achar um?", o: ["Pegar o primeiro panfleto do elevador", "Ver os prestadores indicados e avaliados pelos vizinhos", "Deixar a porta aberta e chamar quem passar", "Fazer você mesmo, sem desligar o disjuntor"], c: 1, dica: "No mural de prestadores, os moradores indicam e avaliam profissionais que já trabalharam no prédio. Dá para pedir um horário livre por ali mesmo.", app: "Prestadores" },
  { p: "Qual o destino certo para o óleo de cozinha usado?", o: ["A pia", "O vaso sanitário", "Uma garrafa PET fechada, levada a um ponto de coleta", "O ralo da área de serviço"], c: 2, dica: "Óleo na pia entope a tubulação do prédio, e o conserto sai do caixa de todos. Guarde numa garrafa PET e leve a um ponto de coleta. O condomínio pode ter um ponto próprio.", app: "Comunicados" },
  { p: "Vai reformar o apartamento. O que precisa fazer antes de começar?", o: ["Nada, o apartamento é seu", "Avisar a gestão, respeitar os horários e, se mexer em estrutura, ter um responsável técnico", "Começar no domingo cedo para adiantar", "Avisar só o vizinho do lado"], c: 1, dica: "Reformas costumam exigir comunicação prévia à gestão e laudo técnico, quando mexem em estrutura, gás ou parte elétrica. Isso protege você e o prédio.", app: "Ocorrências e Documentos" },
  { p: "Viu uma lâmpada queimada na escada. Qual a forma mais eficiente de resolver?", o: ["Esperar alguém ver", "Registrar uma ocorrência; a gestão manda para o zelador", "Comprar e trocar sozinho, subindo numa cadeira", "Comentar no elevador"], c: 1, dica: "A ocorrência vira uma tarefa na agenda da equipe, e você acompanha até ser resolvido. Nada de subir em cadeira!", app: "Ocorrências" },
  { p: "Qual a melhor forma de a gestão avisar uma falta d'água programada?", o: ["Um papel colado no elevador, e só isso", "Um comunicado oficial fixado, com aviso no WhatsApp", "Boca a boca na portaria", "Não avisar, para não alarmar"], c: 1, dica: "O comunicado fica registrado no app e chega no WhatsApp de quem autorizou. Ninguém é pego de surpresa.", app: "Comunicados" },
  { p: "Crianças jogando bola na garagem. Qual a saída mais legal para todos?", o: ["Tomar a bola", "Conversar com os pais e mostrar que a quadra pode ser reservada", "Gritar da janela", "Proibir crianças de descer"], c: 1, dica: "A garagem tem carros manobrando. É perigoso! Oferecer uma alternativa, como reservar a quadra, resolve sem criar inimizade.", app: "Agenda" },
  { p: "Você vai se mudar no sábado. O que evita confusão?", o: ["Chegar com o caminhão sem avisar", "Combinar o horário com a gestão e reservar o elevador, se o prédio pedir", "Usar a escada de incêndio para os móveis", "Deixar as caixas no hall por uma semana"], c: 1, dica: "Muitos prédios definem horários para mudanças e protegem o elevador. Combinar antes evita fila e reclamação.", app: "Agenda e Chat" },
  { p: "Um estranho tenta entrar na carona do seu carro pelo portão da garagem. O que fazer?", o: ["Deixar entrar, para ser gentil", "Não abrir e avisar a portaria imediatamente", "Abrir e perguntar depois", "Fingir que não viu"], c: 1, dica: "Carona no portão é uma das formas mais comuns de invasão. Avise a portaria. As câmeras ajudam a gestão a verificar.", app: "Câmeras" },
  { p: "Por que é importante deixar o seu WhatsApp atualizado no cadastro?", o: ["Para receber correntes", "Para receber avisos urgentes do condomínio, se você autorizar", "Não é importante", "Para o síndico ligar de madrugada"], c: 1, dica: "Com o cadastro em dia, comunicados importantes, como falta d'água, chegam direto no seu celular. Você escolhe se quer receber.", app: "Meu perfil" },
  { p: "Você não concorda com uma decisão do síndico. Qual o caminho certo?", o: ["Fazer abaixo-assinado agressivo no grupo", "Conversar com a gestão e levar o tema à assembleia", "Parar de pagar o condomínio", "Riscar o carro do síndico"], c: 1, dica: "Discordar faz parte! O lugar de mudar decisões é a assembleia, com proposta e votação. Parar de pagar gera multa e prejudica todos.", app: "Comunicados e Chat" },
  { p: "O que fazer com o lixo reciclável do apartamento?", o: ["Deixar no corredor até alguém levar", "Separar, lavar as embalagens e levar ao local e no horário definidos", "Jogar tudo junto no lixo comum", "Queimar"], c: 1, dica: "Embalagens limpas e separadas facilitam a coleta, e o hall fica sem cheiro e sem bichos.", app: "Comunicados" },
  { p: "A infiltração no seu teto parece vir do apartamento de cima. O primeiro passo é…", o: ["Quebrar o seu teto e mandar a conta", "Conversar com o vizinho, registrar com fotos e combinar uma visita técnica", "Ignorar até pingar na cama", "Chamar um advogado no mesmo dia"], c: 1, dica: "Registrar com foto e data cria um histórico. Na maioria das vezes, uma visita técnica combinada resolve sem processo.", app: "Ocorrências" },
  { p: "O que é a função do porteiro e do zelador no condomínio?", o: ["Fazer serviços particulares nos apartamentos", "Cuidar da portaria, da segurança e das áreas comuns, seguindo as rotinas do prédio", "Guardar as chaves de todos os carros", "Cobrar o condomínio"], c: 1, dica: "A equipe segue as rotinas definidas pela gestão. Pedir serviço particular no horário de trabalho atrapalha o prédio inteiro.", app: "Equipe e tarefas" },
];

export default function Quiz({ aoTerminar }) {
  const perguntas = useMemo(() => embaralhar(PERGUNTAS).slice(0, 10).map((q) => {
    const ordem = embaralhar(q.o.map((texto, i) => ({ texto, certa: i === q.c })));
    return { ...q, ordem };
  }), []);
  const [i, setI] = useState(0);
  const [escolha, setEscolha] = useState(null);
  const [acertos, setAcertos] = useState(0);
  const q = perguntas[i];

  const responder = (k) => {
    if (escolha !== null) return;
    setEscolha(k);
    if (q.ordem[k].certa) setAcertos((a) => a + 1);
  };
  const proxima = () => {
    if (i + 1 >= perguntas.length) {
      aoTerminar({ pontos: acertos * 10, acertos, total: perguntas.length, frase: `Você acertou ${acertos} de ${perguntas.length} perguntas.` });
      return;
    }
    setI(i + 1);
    setEscolha(null);
  };

  return (
    <div className="jg-quiz">
      <div className="jg-placar">
        <span>Pergunta <b>{i + 1}</b> de {perguntas.length}</span>
        <div className="jg-barra"><i style={{ width: `${(i / perguntas.length) * 100}%` }} /></div>
        <span>✅ {acertos}</span>
      </div>
      <h2 className="jg-pergunta">{q.p}</h2>
      <div className="jg-opcoes">
        {q.ordem.map((op, k) => {
          const estado = escolha === null ? "" : op.certa ? "certa" : k === escolha ? "errada" : "apagada";
          return (
            <button key={k} className={`jg-opcao ${estado}`} onClick={() => responder(k)} disabled={escolha !== null}>
              <span className="jg-letra">{"ABCD"[k]}</span> {op.texto}
            </button>
          );
        })}
      </div>
      {escolha !== null && (
        <div className={`jg-retorno ${q.ordem[escolha].certa ? "bom" : "ruim"}`}>
          <strong>{q.ordem[escolha].certa ? "Isso mesmo! 🎉" : "Quase! A melhor resposta está em verde."}</strong>
          <p>💡 {q.dica}</p>
          <small>No app: <b>{q.app}</b></small>
          <button className="jg-botao" onClick={proxima}>{i + 1 >= perguntas.length ? "Ver resultado" : "Próxima pergunta →"}</button>
        </div>
      )}
    </div>
  );
}
