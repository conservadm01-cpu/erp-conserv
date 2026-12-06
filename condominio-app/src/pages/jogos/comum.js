// Utilidades e catálogo dos jogos do condomínio.

export const embaralhar = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Catálogo exibido na página de jogos. "maximo" é a pontuação máxima de cada jogo.
export const JOGOS = [
  {
    id: "quiz", nome: "Quiz do Bom Vizinho", emoji: "🧠", cor: "#7c3aed", maximo: 100, duracao: "3 min",
    resumo: "10 perguntas sobre barulho, garagem, pets, obras, áreas comuns e assembleia. Cada resposta vem com uma dica prática.",
    aprende: "Regras de convivência e como resolver pelo app",
  },
  {
    id: "lixo", nome: "Coleta Certa", emoji: "♻️", cor: "#16a34a", maximo: 220, duracao: "1 min",
    resumo: "Contra o relógio: mande cada item para a lixeira certa. Óleo, pilha e caixa de pizza vão te pegar!",
    aprende: "Separar o lixo e o descarte especial",
  },
  {
    id: "desperdicio", nome: "Detetive da Economia", emoji: "🔍", cor: "#0284c7", maximo: 300, duracao: "2 min",
    resumo: "Investigue o apartamento e as áreas comuns: o que é desperdício de água e energia, e o que está tudo certo?",
    aprende: "Economizar água e luz, e baixar a taxa do condomínio",
  },
  {
    id: "conflitos", nome: "Mediador de Conflitos", emoji: "🕊️", cor: "#ea580c", maximo: 240, duracao: "3 min",
    resumo: "Som alto, vaga ocupada, infiltração… Escolha como agir e veja o medidor de harmonia do prédio subir ou cair.",
    aprende: "Resolver desentendimentos sem briga",
  },
  {
    id: "memoria", nome: "Memória das Soluções", emoji: "🧩", cor: "#db2777", maximo: 200, duracao: "2 min",
    resumo: "Jogo da memória diferente: encontre o par de cada problema do dia a dia com a sua solução.",
    aprende: "Qual função do app resolve cada problema",
  },
];

export const jogoPorId = (id) => JOGOS.find((j) => j.id === id);

// Selos conquistados a partir das partidas da pessoa.
export const SELOS = [
  { id: "vizinho10", emoji: "🏅", nome: "Vizinho Nota 10", como: "Faça 90 pontos ou mais no Quiz do Bom Vizinho", ok: (ps) => ps.some((p) => p.jogo === "quiz" && p.pontos >= 90) },
  { id: "reciclagem", emoji: "♻️", nome: "Mestre da Reciclagem", como: "Faça 150 pontos ou mais na Coleta Certa", ok: (ps) => ps.some((p) => p.jogo === "lixo" && p.pontos >= 150) },
  { id: "detetive", emoji: "💧", nome: "Caçador de Desperdício", como: "Acerte todos os itens no Detetive da Economia", ok: (ps) => ps.some((p) => p.jogo === "desperdicio" && p.total && p.acertos === p.total) },
  { id: "pacificador", emoji: "🕊️", nome: "Pacificador", como: "Escolha a melhor saída em todos os conflitos", ok: (ps) => ps.some((p) => p.jogo === "conflitos" && p.total && p.acertos === p.total) },
  { id: "elefante", emoji: "🐘", nome: "Memória de Elefante", como: "Faça 160 pontos ou mais na Memória das Soluções", ok: (ps) => ps.some((p) => p.jogo === "memoria" && p.pontos >= 160) },
  { id: "completo", emoji: "🏆", nome: "Morador Completo", como: "Jogue os 5 jogos", ok: (ps) => JOGOS.every((j) => ps.some((p) => p.jogo === j.id)) },
];

/** Ranking: soma do melhor resultado de cada pessoa em cada jogo. */
export function montarRanking(partidas) {
  const melhor = {};
  for (const p of partidas) {
    const k = `${p.user_id}|${p.jogo}`;
    if (!melhor[k] || p.pontos > melhor[k]) melhor[k] = p.pontos;
  }
  const porPessoa = {};
  for (const [k, pts] of Object.entries(melhor)) {
    const u = k.split("|")[0];
    porPessoa[u] ||= { user_id: u, pontos: 0, jogos: 0 };
    porPessoa[u].pontos += pts;
    porPessoa[u].jogos += 1;
  }
  return Object.values(porPessoa).sort((a, b) => b.pontos - a.pontos);
}
