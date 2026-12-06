import React, { useCallback, useEffect, useState } from "react";
import { hojeISO, jogouHoje, sequenciaPalavra } from "./comum.js";

// Palavras de 5 letras do universo do condomínio (sem acento), com uma curiosidade.
const PALAVRAS = [
  ["PORTA", "Porta corta-fogo da escada deve ficar sempre fechada."],
  ["VARAL", "Muitos regimentos proíbem roupa estendida à vista na fachada."],
  ["LAUDO", "Laudos técnicos, como o de SPDA e o elétrico, têm validade: fique de olho em Documentos."],
  ["CHAVE", "Cópia da chave com a portaria só com autorização por escrito."],
  ["SAUNA", "Áreas como a sauna costumam ter horário e regras de uso no regimento."],
  ["GRADE", "Grades e redes de proteção na janela geralmente precisam seguir o padrão da fachada."],
  ["FESTA", "Festa no salão? Reserve com antecedência pela agenda do app."],
  ["BOMBA", "As bombas d'água precisam de verificação frequente pela equipe."],
  ["MURAL", "O mural agora é digital: os comunicados ficam fixados no app."],
  ["MULTA", "Multas precisam estar previstas na convenção ou no regimento."],
  ["TORRE", "Em condomínios com várias torres, cada uma pode ter o seu bloco no cadastro."],
  ["CANOS", "Óleo na pia entope os canos de todo o prédio."],
  ["AVISO", "Avisos importantes chegam no WhatsApp de quem autorizou."],
  ["BLOCO", "Bloco e unidade ficam no seu cadastro: confira em Meu perfil."],
  ["DUCHA", "Use a ducha antes de entrar na piscina: a água fica limpa por mais tempo."],
  ["PAUTA", "A pauta da assembleia vem no edital de convocação."],
  ["LUZES", "Sensor de presença nas áreas comuns economiza energia."],
  ["VAGAS", "As vagas de garagem seguem o que diz a convenção do condomínio."],
  ["CAIXA", "A caixa d'água deve ser limpa a cada 6 meses."],
  ["REGRA", "As regras de convivência ficam no regimento interno."],
  ["PISOS", "Trocar o piso? Avise a gestão e respeite o horário de obras."],
  ["CLUBE", "Condomínio-clube: muitas áreas de lazer, muitas reservas na agenda!"],
  ["TINTA", "A cor da fachada só muda com aprovação em assembleia."],
  ["CONTA", "Água e luz das áreas comuns entram na taxa de todos."],
  ["RAMPA", "Rampas e acessibilidade são obrigatórias nas áreas comuns."],
  ["SENHA", "Nunca compartilhe a senha do app: cada morador tem o seu login."],
  ["GRAMA", "Regar a grama no fim da tarde evita desperdício."],
  ["OBRAS", "Obras têm horário definido no regimento."],
  ["VIDRO", "Vidro vai embrulhado em jornal, com o aviso \"cuidado\"."],
  ["LAZER", "Área de lazer bem cuidada valoriza todos os apartamentos."],
  ["TELHA", "Infiltração pelo telhado é responsabilidade do condomínio."],
  ["VOTOS", "Na assembleia, cada unidade vota conforme a convenção."],
  ["CHUVA", "Água da chuva pode ser usada para regar e lavar áreas externas."],
  ["MUROS", "Muros e portões precisam de manutenção periódica."],
  ["BALDE", "Balde e vassoura no lugar da mangueira: muita água economizada."],
  ["TAXAS", "A taxa de condomínio cobre equipe, manutenção, água e luz comuns."],
  ["RALOS", "Ralo entupido na área comum? Registre uma ocorrência."],
  ["ANDAR", "Barulho de salto e móvel arrastado incomoda quem mora no andar de baixo."],
  ["BANCO", "Bancos da praça do condomínio: cuide como se fossem seus."],
  ["PLACA", "Placa de \"piso molhado\" evita acidentes durante a limpeza."],
  ["MORAR", "Morar bem é combinar direitos e deveres com os vizinhos."],
  ["CERCA", "Cerca elétrica precisa de placas de aviso e manutenção."],
  ["PATIO", "Pátio não é estacionamento: siga a sinalização."],
  ["SALAO", "O salão de festas costuma exigir aprovação da gestão."],
  ["COTAS", "Cada unidade paga a sua cota, conforme a fração ideal ou a convenção."],
];

const TECLADO = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const TENTATIVAS = 6;

function palavraDoDia() {
  const [a, m, d] = hojeISO().split("-").map(Number);
  const dias = Math.floor(Date.UTC(a, m - 1, d) / 86400000);
  return PALAVRAS[(dias * 7 + 3) % PALAVRAS.length];
}

// Cor de cada letra: certa (lugar certo), existe (em outro lugar) ou nao.
function avaliar(chute, alvo) {
  const r = Array(5).fill("nao");
  const resto = {};
  for (let i = 0; i < 5; i++) {
    if (chute[i] === alvo[i]) r[i] = "certa";
    else resto[alvo[i]] = (resto[alvo[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (r[i] !== "certa" && resto[chute[i]] > 0) { r[i] = "existe"; resto[chute[i]]--; }
  }
  return r;
}

const ate = () => {
  const d = new Date(); const amanha = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  const m = Math.round((amanha - d) / 60000);
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
};

export default function Palavra({ aoTerminar, minhas = [] }) {
  const [alvo, curiosidade] = palavraDoDia();
  const jaJogou = jogouHoje(minhas, "palavra");
  const [chutes, setChutes] = useState([]);
  const [atual, setAtual] = useState("");
  const [aviso, setAviso] = useState("");
  const [fim, setFim] = useState(false);

  const enviar = useCallback(() => {
    if (fim) return;
    if (atual.length < 5) { setAviso("A palavra tem 5 letras."); return; }
    const novos = [...chutes, atual];
    setChutes(novos);
    setAtual("");
    setAviso("");
    const acertou = atual === alvo;
    if (acertou || novos.length >= TENTATIVAS) {
      setFim(true);
      setTimeout(() => aoTerminar({
        pontos: acertou ? (TENTATIVAS + 1 - novos.length) * 40 : 0,
        acertos: acertou ? 1 : 0, total: novos.length,
        frase: acertou ? `Você descobriu ${alvo} em ${novos.length} tentativa(s)! 💡 ${curiosidade}` : `A palavra era ${alvo}. 💡 ${curiosidade} Amanhã tem outra!`,
      }), 1400);
    }
  }, [atual, chutes, alvo, fim, aoTerminar, curiosidade]);

  const teclar = useCallback((k) => {
    if (fim) return;
    if (k === "ENTER") enviar();
    else if (k === "APAGAR") setAtual((a) => a.slice(0, -1));
    else if (/^[A-Z]$/.test(k)) setAtual((a) => (a.length < 5 ? a + k : a));
  }, [enviar, fim]);

  useEffect(() => {
    const f = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key === "Enter" ? "ENTER" : e.key === "Backspace" ? "APAGAR" : e.key.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
      teclar(k);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [teclar]);

  if (jaJogou && !chutes.length) {
    return (
      <div className="jg-palavra-feita">
        <span className="jg-confete">{jaJogou.acertos ? "✅" : "📅"}</span>
        <h2>Você já jogou a palavra de hoje</h2>
        <p>{jaJogou.acertos ? `Acertou em ${jaJogou.total} tentativa(s) e fez ${jaJogou.pontos} pontos.` : "Não foi dessa vez, mas amanhã tem outra!"}</p>
        <p className="jg-seq">🔥 Sequência: <b>{sequenciaPalavra(minhas)} dia(s)</b></p>
        <p className="jg-instrucao">Nova palavra em <b>{ate()}</b>. Enquanto isso, que tal um passatempo?</p>
      </div>
    );
  }

  const cores = {};
  for (const c of chutes) avaliar(c, alvo).forEach((r, i) => {
    const l = c[i]; const ordem = { nao: 0, existe: 1, certa: 2 };
    if (!cores[l] || ordem[r] > ordem[cores[l]]) cores[l] = r;
  });
  const linhas = Array.from({ length: TENTATIVAS }, (_, i) => chutes[i] || (i === chutes.length ? atual : ""));

  return (
    <div className="jg-palavra">
      <p className="jg-instrucao">Descubra a palavra de 5 letras do mundo do condomínio. 🟩 letra no lugar certo · 🟨 existe em outro lugar · ⬜ não existe.</p>
      <div className="jg-grade-palavra">
        {linhas.map((l, i) => {
          const r = chutes[i] ? avaliar(chutes[i], alvo) : null;
          return (
            <div key={i} className={`jg-linha ${i === chutes.length && aviso ? "tremer" : ""}`}>
              {Array.from({ length: 5 }, (_, k) => (
                <span key={k} className={`jg-letra-caixa ${r ? r[k] : l[k] ? "digitada" : ""}`} style={r ? { animationDelay: `${k * 0.12}s` } : undefined}>{l[k] || ""}</span>
              ))}
            </div>
          );
        })}
      </div>
      <div className={`jg-aviso ${aviso ? "ruim" : "vazio"}`}>{aviso || `Tentativa ${Math.min(chutes.length + 1, TENTATIVAS)} de ${TENTATIVAS}`}</div>
      <div className="jg-teclado">
        {TECLADO.map((linha, i) => (
          <div key={i}>
            {i === 2 && <button className="jg-tecla larga" onClick={() => teclar("ENTER")}>Enviar</button>}
            {[...linha].map((k) => <button key={k} className={`jg-tecla ${cores[k] || ""}`} onClick={() => teclar(k)}>{k}</button>)}
            {i === 2 && <button className="jg-tecla larga" onClick={() => teclar("APAGAR")} aria-label="Apagar">⌫</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
