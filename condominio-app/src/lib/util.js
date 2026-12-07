export const PAPEIS = {
  sindico: "Síndico(a)",
  subsindico: "Subsíndico(a)",
  administradora: "Administradora",
  conselheiro: "Conselheiro(a)",
  morador: "Morador(a) proprietário",
  inquilino: "Inquilino(a)",
  porteiro: "Portaria",
  funcionario: "Funcionário(a)",
};
export const GESTORES = ["sindico", "subsindico", "administradora"];
export const EQUIPE = [...GESTORES, "porteiro", "funcionario"];

export const TIPOS_SERVICO = {
  limpeza: "Limpeza",
  manutencao: "Manutenção",
  dedetizacao: "Dedetização",
  inspecao: "Inspeção / laudo",
  jardinagem: "Jardinagem",
  obra: "Obra",
  outro: "Outro",
};

export const RECORRENCIAS = {
  nenhuma: { nome: "Não se repete", dias: 0, meses: 0 },
  semanal: { nome: "Toda semana", dias: 7, meses: 0 },
  quinzenal: { nome: "A cada 15 dias", dias: 14, meses: 0 },
  mensal: { nome: "Todo mês", dias: 0, meses: 1 },
  trimestral: { nome: "A cada 3 meses", dias: 0, meses: 3 },
  semestral: { nome: "A cada 6 meses", dias: 0, meses: 6 },
  anual: { nome: "Todo ano", dias: 0, meses: 12 },
};

// Modelos vindos do checklist de manutenção obrigatória/preventiva.
export const MODELOS_SERVICO = [
  { titulo: "Limpeza da caixa d'água", tipo: "limpeza", recorrencia: "semestral", duracao: 6, obs: "Obrigatória a cada 6 meses + análise de potabilidade." },
  { titulo: "Manutenção preventiva dos elevadores", tipo: "manutencao", recorrencia: "mensal", duracao: 3, obs: "Contrato com empresa habilitada." },
  { titulo: "Dedetização e desratização", tipo: "dedetizacao", recorrencia: "semestral", duracao: 4, obs: "" },
  { titulo: "Recarga e inspeção dos extintores", tipo: "inspecao", recorrencia: "anual", duracao: 2, obs: "Exigência do AVCB." },
  { titulo: "Teste das bombas e hidrantes", tipo: "inspecao", recorrencia: "mensal", duracao: 1, obs: "" },
  { titulo: "Inspeção do SPDA (para-raios)", tipo: "inspecao", recorrencia: "anual", duracao: 2, obs: "Laudo anual com ART." },
  { titulo: "Manutenção do gerador", tipo: "manutencao", recorrencia: "mensal", duracao: 2, obs: "" },
  { titulo: "Limpeza e tratamento da piscina", tipo: "limpeza", recorrencia: "semanal", duracao: 3, obs: "" },
  { titulo: "Manutenção dos portões automáticos", tipo: "manutencao", recorrencia: "trimestral", duracao: 2, obs: "" },
  { titulo: "Jardinagem e poda", tipo: "jardinagem", recorrencia: "quinzenal", duracao: 4, obs: "" },
  { titulo: "Limpeza de calhas e telhado", tipo: "limpeza", recorrencia: "semestral", duracao: 4, obs: "Antes do período de chuvas." },
];

export const CATEGORIAS_PRESTADOR = [
  "Eletricista", "Encanador", "Pintor", "Pedreiro", "Diarista", "Marceneiro", "Chaveiro",
  "Técnico de ar-condicionado", "Montador de móveis", "Jardineiro", "Dedetizador", "Vidraceiro",
  "Gesseiro", "Técnico de informática", "Babá / cuidador(a)", "Personal trainer", "Pet sitter", "Outros",
];

export const CATEGORIAS_OCORRENCIA = {
  manutencao: "Manutenção",
  barulho: "Barulho",
  seguranca: "Segurança",
  limpeza: "Limpeza",
  garagem: "Garagem / vagas",
  animais: "Animais",
  sugestao: "Sugestão",
  outro: "Outro",
};

export const STATUS_OCORRENCIA = { aberta: "Aberta", em_andamento: "Em andamento", resolvida: "Resolvida" };

const dtf = (o) => new Intl.DateTimeFormat("pt-BR", o);
export const fmtData = (d) => dtf({ day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(d));
export const fmtDataCurta = (d) => dtf({ weekday: "short", day: "2-digit", month: "short" }).format(new Date(d));
export const fmtHora = (d) => dtf({ hour: "2-digit", minute: "2-digit" }).format(new Date(d));
export const fmtDataHora = (d) => `${fmtData(d)} ${fmtHora(d)}`;
export const fmtMes = (d) => dtf({ month: "long", year: "numeric" }).format(new Date(d));

export function fmtRelativo(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400 && new Date(d).getDate() === new Date().getDate()) return fmtHora(d);
  if (s < 7 * 86400) return fmtDataCurta(d);
  return fmtData(d);
}

// "2025-03-10" + "14:30" (horário local) → ISO
export const juntarDataHora = (data, hora) => new Date(`${data}T${hora}:00`).toISOString();
export const dataISO = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
export const mesmoDia = (a, b) => dataISO(a) === dataISO(b);

export function somarRecorrencia(d, rec, n) {
  const r = RECORRENCIAS[rec];
  const x = new Date(d);
  if (r.dias) x.setDate(x.getDate() + r.dias * n);
  if (r.meses) x.setMonth(x.getMonth() + r.meses * n);
  return x;
}

export const soDigitos = (s) => (s || "").replace(/\D/g, "");
// Guarda sempre com DDI 55 se a pessoa digitou só DDD + número.
export function normalizarWhatsapp(s) {
  const d = soDigitos(s);
  if (!d) return null;
  return d.length <= 11 ? `55${d}` : d;
}
export function fmtWhatsapp(d) {
  if (!d) return "";
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${d}`;
}
export const linkWhatsapp = (d, texto = "") => `https://wa.me/${d}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;

export function validarSenha(s) {
  if (s.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return "Use letras e números na senha.";
  return null;
}

export function traduzirErro(e) {
  const msg = e?.message || String(e);
  const code = e?.code;
  if (/Invalid login credentials/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(msg)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/User already registered/i.test(msg)) return "Já existe uma conta com este e-mail.";
  if (/Password should be/i.test(msg)) return "Senha fraca: use pelo menos 8 caracteres com letras e números.";
  if (/rate limit|too many/i.test(msg)) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (code === "23P01" || /reservas_sem_conflito/.test(msg)) return "Já existe uma reserva neste espaço nesse horário.";
  if (code === "23505") return "Esse registro já existe.";
  if (code === "42501" || /row-level security/i.test(msg)) return "Você não tem permissão para isso.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Sem conexão com o servidor. Verifique sua internet.";
  return msg;
}

export const iniciais = (nome = "?") =>
  nome.replace(/\([^)]*\)/g, " ").split(/\s+/).map((p) => p.replace(/^[^\p{L}\p{N}]+/u, "")).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";

// ---------------- Plataforma (venda do app) ----------------
export const fmtMoeda = (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v) || 0);

export const STATUS_ASSINATURA = {
  teste: ["azul", "Em teste"],
  teste_expirado: ["amarelo", "Teste expirado"],
  ativa: ["verde", "Ativa"],
  inadimplente: ["vermelho", "Inadimplente"],
  suspensa: ["vermelho", "Suspensa"],
  cancelada: ["cinza", "Cancelada"],
  sem_assinatura: ["cinza", "Sem assinatura"],
};
export const statusReal = (a) => (a?.status === "teste" && a.teste_ate && new Date(a.teste_ate) < new Date() ? "teste_expirado" : a?.status || "sem_assinatura");
export const diasAte = (d) => Math.ceil((new Date(d) - Date.now()) / 864e5);

export const ETAPAS_LEAD = {
  novo: "Novo contato",
  contato: "Em conversa",
  demonstracao: "Demonstração",
  proposta: "Proposta enviada",
  fechado: "Fechado (ganho)",
  perdido: "Perdido",
};
export const ORIGENS_LEAD = ["site", "indicação", "administradora", "síndico profissional", "Instagram", "Facebook", "Google", "evento", "prospecção ativa", "manual"];

// WhatsApp comercial (página de planos e upgrade). Configure VITE_WHATSAPP_VENDAS.
export const WHATSAPP_VENDAS = (import.meta.env.VITE_WHATSAPP_VENDAS || "").replace(/\D/g, "");

export const limiteTexto = (v, unidade, zero = "Não incluso") => (v === 0 ? zero : v == null ? "Ilimitado" : `${v.toLocaleString("pt-BR")} ${unidade}`);
