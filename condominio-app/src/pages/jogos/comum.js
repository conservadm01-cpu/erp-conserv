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

// Passatempos: jogos rápidos para relaxar e voltar todo dia.
export const PASSATEMPOS = [
  {
    id: "palavra", nome: "Palavra do Dia", emoji: "🔤", cor: "#0f766e", maximo: 240, duracao: "2 min", diario: true,
    resumo: "Uma palavra nova por dia, igual para todo o prédio. Seis tentativas para descobrir. Mantenha a sua sequência!",
    aprende: "Desafio diário",
  },
  {
    id: "cacapalavras", nome: "Caça-Palavras do Condomínio", emoji: "🔎", cor: "#9333ea", maximo: 260, duracao: "3 min",
    resumo: "Ache 8 palavras escondidas na grade: síndico, piscina, garagem… Toque na primeira e na última letra.",
    aprende: "Relaxar",
  },
  {
    id: "apagaluz", nome: "Apaga-Luz", emoji: "💡", cor: "#d97706", maximo: 300, duracao: "1 min",
    resumo: "As luzes do prédio acendem sem ninguém em casa. Apague rápido antes que a conta estoure, mas não apague quem está lá!",
    aprende: "Reflexo",
  },
  {
    id: "encanador", nome: "Encanador do Prédio", emoji: "🚰", cor: "#2563eb", maximo: 300, duracao: "3 min",
    resumo: "Gire os canos para levar a água da caixa d'água até o apartamento. Três níveis, cada um mais difícil.",
    aprende: "Raciocínio",
  },
  {
    id: "portaria", nome: "Portaria Express", emoji: "📦", cor: "#be123c", maximo: 300, duracao: "2 min",
    resumo: "Encomendas chovendo na portaria! Mova o carrinho para pegar caixas, cartas e pizzas, e desvie do entulho.",
    aprende: "Agilidade",
  },
];

export const TODOS_JOGOS = [...JOGOS, ...PASSATEMPOS];
export const jogoPorId = (id) => TODOS_JOGOS.find((j) => j.id === id);
export const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const diaLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Dias seguidos (até hoje ou ontem) em que a pessoa acertou a Palavra do Dia. */
export function sequenciaPalavra(partidas) {
  const dias = new Set(partidas.filter((p) => p.jogo === "palavra" && p.acertos > 0).map((p) => diaLocal(p.criado_em)));
  const d = new Date();
  if (!dias.has(hojeISO())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (dias.has(diaLocal(d.toISOString()))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const jogouHoje = (partidas, jogo) => partidas.find((p) => p.jogo === jogo && diaLocal(p.criado_em) === hojeISO());

// Selos conquistados a partir das partidas da pessoa.
export const SELOS = [
  { id: "vizinho10", emoji: "🏅", nome: "Vizinho Nota 10", como: "Faça 90 pontos ou mais no Quiz do Bom Vizinho", ok: (ps) => ps.some((p) => p.jogo === "quiz" && p.pontos >= 90) },
  { id: "reciclagem", emoji: "♻️", nome: "Mestre da Reciclagem", como: "Faça 150 pontos ou mais na Coleta Certa", ok: (ps) => ps.some((p) => p.jogo === "lixo" && p.pontos >= 150) },
  { id: "detetive", emoji: "💧", nome: "Caçador de Desperdício", como: "Acerte todos os itens no Detetive da Economia", ok: (ps) => ps.some((p) => p.jogo === "desperdicio" && p.total && p.acertos === p.total) },
  { id: "pacificador", emoji: "🕊️", nome: "Pacificador", como: "Escolha a melhor saída em todos os conflitos", ok: (ps) => ps.some((p) => p.jogo === "conflitos" && p.total && p.acertos === p.total) },
  { id: "elefante", emoji: "🐘", nome: "Memória de Elefante", como: "Faça 160 pontos ou mais na Memória das Soluções", ok: (ps) => ps.some((p) => p.jogo === "memoria" && p.pontos >= 160) },
  { id: "completo", emoji: "🏆", nome: "Morador Completo", como: "Jogue os 5 jogos educativos", ok: (ps) => JOGOS.every((j) => ps.some((p) => p.jogo === j.id)) },
  { id: "sequencia", emoji: "🔥", nome: "Viciado na Palavra", como: "Acerte a Palavra do Dia 3 dias seguidos", ok: (ps) => sequenciaPalavra(ps) >= 3 },
  { id: "encanador", emoji: "🔧", nome: "Mestre Encanador", como: "Complete os 3 níveis do Encanador", ok: (ps) => ps.some((p) => p.jogo === "encanador" && p.acertos >= 3) },
  { id: "economia", emoji: "🌙", nome: "Guardião da Energia", como: "Faça 150 pontos ou mais no Apaga-Luz", ok: (ps) => ps.some((p) => p.jogo === "apagaluz" && p.pontos >= 150) },
  { id: "porteiro", emoji: "🛎️", nome: "Porteiro do Ano", como: "Faça 200 pontos ou mais na Portaria Express", ok: (ps) => ps.some((p) => p.jogo === "portaria" && p.pontos >= 200) },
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
