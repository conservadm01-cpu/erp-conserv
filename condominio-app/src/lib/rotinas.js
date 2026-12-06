import { dataISO } from "./util.js";

export const FUNCOES_COLABORADOR = {
  porteiro: "Porteiro(a)",
  zelador: "Zelador(a)",
  faxineiro: "Auxiliar de limpeza",
  jardineiro: "Jardineiro(a)",
  manutencao: "Manutenção",
  vigia: "Vigia / ronda",
  recepcionista: "Recepcionista",
  piscineiro: "Piscineiro(a)",
  outro: "Outra função",
};

export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const FREQUENCIAS = { diaria: "Todo dia", semanal: "Dias da semana", mensal: "Uma vez por mês" };
export const CATEGORIAS_DOCUMENTO = {
  avcb: "AVCB / bombeiros",
  seguro: "Seguro do condomínio",
  contrato: "Contrato",
  laudo: "Laudo técnico",
  convencao: "Convenção",
  regimento: "Regimento interno",
  ata: "Ata de assembleia",
  licenca: "Licença / alvará",
  outro: "Outro",
};

// Rotinas prontas (checklist de operação do condomínio).
export const MODELOS_ROTINA = [
  { titulo: "Limpeza do hall e elevadores", funcao: "faxineiro", frequencia: "diaria", horario: "07:00", duracao_min: 60, local: "Hall de entrada", checklist: ["Varrer e passar pano", "Limpar espelhos e portas", "Limpar painel do elevador", "Esvaziar lixeiras"] },
  { titulo: "Recolher o lixo dos andares", funcao: "faxineiro", frequencia: "diaria", horario: "19:00", duracao_min: 45, local: "Lixeiras dos andares", checklist: ["Recolher lixo comum", "Separar recicláveis", "Higienizar contêineres"] },
  { titulo: "Ronda noturna", funcao: "vigia", frequencia: "diaria", horario: "22:00", duracao_min: 30, local: "Todo o condomínio", checklist: ["Portões e garagem fechados", "Luzes de emergência", "Áreas comuns vazias"], exige_foto: false },
  { titulo: "Leitura do hidrômetro", funcao: "zelador", frequencia: "semanal", dias_semana: [1], horario: "08:00", duracao_min: 15, local: "Casa de máquinas", checklist: ["Anotar leitura", "Verificar vazamentos"], exige_foto: true },
  { titulo: "Teste das bombas d'água", funcao: "zelador", frequencia: "semanal", dias_semana: [3], horario: "09:00", duracao_min: 20, local: "Casa de bombas", checklist: ["Alternar bomba 1 e 2", "Ver ruídos e vazamentos", "Conferir nível da caixa"] },
  { titulo: "Conferir extintores", funcao: "zelador", frequencia: "mensal", dia_mes: 5, horario: "10:00", duracao_min: 40, local: "Todos os andares", checklist: ["Lacre e manômetro", "Validade da carga", "Sinalização no lugar"], exige_foto: true },
  { titulo: "Ligar o gerador em teste", funcao: "manutencao", frequencia: "semanal", dias_semana: [5], horario: "10:00", duracao_min: 20, local: "Sala do gerador", checklist: ["Nível de diesel", "Funcionar 15 min", "Anotar horímetro"] },
  { titulo: "Limpeza da garagem", funcao: "faxineiro", frequencia: "semanal", dias_semana: [2, 5], horario: "14:00", duracao_min: 90, local: "Garagem", checklist: ["Varrer vagas", "Remover manchas de óleo", "Limpar ralos"] },
  { titulo: "Trocar lâmpadas queimadas", funcao: "zelador", frequencia: "semanal", dias_semana: [1, 4], horario: "11:00", duracao_min: 30, local: "Áreas comuns", checklist: ["Corredores", "Escadas", "Garagem", "Área externa"] },
  { titulo: "Tratamento da piscina", funcao: "piscineiro", frequencia: "semanal", dias_semana: [2, 4, 6], horario: "08:00", duracao_min: 60, local: "Piscina", checklist: ["Medir pH e cloro", "Aspirar o fundo", "Limpar bordas e filtro"], exige_foto: true },
  { titulo: "Regar e cuidar do jardim", funcao: "jardineiro", frequencia: "semanal", dias_semana: [1, 3, 5], horario: "07:30", duracao_min: 60, local: "Jardins", checklist: ["Regar", "Recolher folhas", "Podar o que for preciso"] },
  { titulo: "Livro de ocorrências da portaria", funcao: "porteiro", frequencia: "diaria", horario: "06:00", duracao_min: 10, local: "Portaria", checklist: ["Ler passagem de turno", "Conferir chaves", "Registrar encomendas pendentes"] },
];

// A rotina acontece nesse dia? (mesma regra da função rotina_ocorre no banco)
export function ocorreEm(r, dia) {
  if (!r.ativa) return false;
  const d = typeof dia === "string" ? dia : dataISO(dia);
  if (r.inicio && d < r.inicio) return false;
  const x = new Date(`${d}T12:00:00`);
  if (r.frequencia === "diaria") return true;
  if (r.frequencia === "semanal") return (r.dias_semana || []).includes(x.getDay());
  if (r.frequencia === "mensal") {
    const ultimo = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    return x.getDate() === Math.min(r.dia_mes || 1, ultimo);
  }
  return false;
}

export function descreverFrequencia(r) {
  if (r.frequencia === "diaria") return "Todo dia";
  if (r.frequencia === "semanal") {
    const d = [...(r.dias_semana || [])].sort();
    if (d.join() === "1,2,3,4,5") return "Seg a sex";
    if (d.length === 7) return "Todo dia";
    return d.map((i) => DIAS_SEMANA[i]).join(", ") || "—";
  }
  return `Todo dia ${r.dia_mes || 1}`;
}

export const somarDias = (d, n) => {
  const x = new Date(`${typeof d === "string" ? d : dataISO(d)}T12:00:00`);
  x.setDate(x.getDate() + n);
  return dataISO(x);
};

// Monta a lista de tarefas de um dia: rotinas que caem nele + avulsas,
// cada uma com a execução (se houver) e a situação.
export function tarefasDoDia(dia, { rotinas, tarefas, execucoes }) {
  const hoje = dataISO(new Date());
  const agora = new Date();
  const minAgora = agora.getHours() * 60 + agora.getMinutes();
  const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  // Hoje: só fica "atrasada" 1 h depois do horário previsto + duração.
  const situacao = (exec, o) => {
    if (exec) return exec.status === "feita" ? "feita" : "nao_feita";
    if (dia < hoje) return "atrasada";
    if (dia === hoje && o.horario && minutos(o.horario) + (o.duracao_min || 0) + 60 < minAgora) return "atrasada";
    return "pendente";
  };
  const itens = [
    ...rotinas.filter((r) => ocorreEm(r, dia)).map((r) => {
      const exec = execucoes.find((e) => e.rotina_id === r.id && e.data === dia);
      return { chave: `r:${r.id}:${dia}`, tipo: "rotina", origem: r, dia, exec, situacao: situacao(exec, r) };
    }),
    ...tarefas.filter((t) => t.data === dia).map((t) => {
      const exec = execucoes.find((e) => e.tarefa_id === t.id);
      return { chave: `t:${t.id}`, tipo: "tarefa", origem: t, dia, exec, situacao: situacao(exec, t) };
    }),
  ];
  return itens.sort((a, b) => (a.origem.horario || "99").localeCompare(b.origem.horario || "99"));
}

export const SITUACOES = {
  feita: ["verde", "Feita"],
  nao_feita: ["amarelo", "Não feita"],
  atrasada: ["vermelho", "Atrasada"],
  pendente: ["cinza", "A fazer"],
};
