// Cliente da API do Asaas (gateway de pagamento) e regras de conversão.
// Usado pelas funções "cobranca" (emitir/cancelar/consultar) e
// "cobranca-webhook" (avisos de pagamento). Sem acesso a banco aqui:
// só HTTP e funções puras, para poder testar isoladamente.
//
// Documentação: https://docs.asaas.com — autenticação pelo cabeçalho
// "access_token"; sandbox e produção têm chaves e endereços diferentes.

export const BASES = {
  sandbox: "https://api-sandbox.asaas.com/v3",
  producao: "https://api.asaas.com/v3",
} as const;
export type Ambiente = keyof typeof BASES;

export class ErroAsaas extends Error {
  constructor(mensagem: string, public status: number, public detalhes?: unknown) {
    super(mensagem);
  }
}

// deno-lint-ignore no-explicit-any
type Json = any;

export function criarAsaas(opcoes: { chave: string; ambiente?: string; base?: string; fetch?: typeof fetch }) {
  const ambiente: Ambiente = opcoes.ambiente === "producao" ? "producao" : "sandbox";
  const base = (opcoes.base || BASES[ambiente]).replace(/\/$/, "");
  const buscar = opcoes.fetch ?? fetch;

  async function chamar(metodo: string, caminho: string, corpo?: unknown): Promise<Json> {
    const r = await buscar(base + caminho, {
      method: metodo,
      headers: {
        "access_token": opcoes.chave,
        "Content-Type": "application/json",
        "User-Agent": "CondominioFacil/1.0",
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = Array.isArray(d?.errors) && d.errors.length
        ? d.errors.map((e: Json) => e.description || e.code).join("; ")
        : `Asaas respondeu HTTP ${r.status}`;
      throw new ErroAsaas(msg, r.status, d);
    }
    return d;
  }
  const q = encodeURIComponent;

  return {
    ambiente,
    criarCliente: (c: Json) => chamar("POST", "/customers", c),
    clientePorReferencia: async (ref: string) =>
      (await chamar("GET", `/customers?externalReference=${q(ref)}&limit=1`)).data?.find((c: Json) => !c.deleted) ?? null,
    criarCobranca: (p: Json) => chamar("POST", "/payments", p),
    cobrancaPorReferencia: async (ref: string) =>
      (await chamar("GET", `/payments?externalReference=${q(ref)}&limit=10`)).data?.find((p: Json) => !p.deleted) ?? null,
    buscarCobranca: (id: string) => chamar("GET", `/payments/${q(id)}`),
    pixQrCode: (id: string) => chamar("GET", `/payments/${q(id)}/pixQrCode`),
    removerCobranca: (id: string) => chamar("DELETE", `/payments/${q(id)}`),
  };
}
export type Asaas = ReturnType<typeof criarAsaas>;

const digitos = (s?: string | null) => (s || "").replace(/\D/g, "");

// Cliente no Asaas = o condomínio (CNPJ) com o responsável como contato.
export function dadosCliente(
  condo: { id: string; nome: string },
  a: { documento?: string | null; responsavel_nome?: string | null; responsavel_email?: string | null; responsavel_telefone?: string | null },
  notificar = true,
) {
  const doc = digitos(a.documento);
  if (doc.length !== 11 && doc.length !== 14)
    throw new Error(`Cadastre o CNPJ do condomínio "${condo.nome}" (Clientes → Assinatura) antes de emitir a cobrança.`);
  let tel = digitos(a.responsavel_telefone);
  if (tel.startsWith("55") && tel.length >= 12) tel = tel.slice(2); // Asaas espera DDD + número
  return {
    name: condo.nome.slice(0, 100),
    cpfCnpj: doc,
    ...(a.responsavel_email ? { email: a.responsavel_email } : {}),
    ...(tel.length >= 10 ? { mobilePhone: tel } : {}),
    externalReference: condo.id,
    notificationDisabled: !notificar,
    observations: a.responsavel_nome ? `Responsável: ${a.responsavel_nome}` : undefined,
  };
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const mesAno = (competencia: string) => {
  const [y, m] = competencia.split("-");
  return `${MESES[Number(m) - 1]}/${y}`;
};

// Cobrança de uma fatura. O pagador escolhe boleto, PIX ou cartão
// (billingType UNDEFINED). Vencimento no passado não é aceito: usa hoje.
export function dadosCobranca(
  f: { id: string; valor: number | string; vencimento: string; competencia: string },
  condoNome: string,
  clienteId: string,
  hoje: string,
  encargos: { multa?: number; juros?: number } = {},
) {
  const valor = Number(f.valor);
  if (!(valor > 0)) throw new Error("Fatura sem valor.");
  return {
    customer: clienteId,
    billingType: "UNDEFINED",
    value: Math.round(valor * 100) / 100,
    dueDate: f.vencimento < hoje ? hoje : f.vencimento,
    description: `Condomínio Fácil — mensalidade ${mesAno(f.competencia)} — ${condoNome}`.slice(0, 500),
    externalReference: f.id,
    ...(encargos.multa ? { fine: { value: encargos.multa } } : {}),
    ...(encargos.juros ? { interest: { value: encargos.juros } } : {}),
  };
}

const FORMAS: Record<string, string> = {
  BOLETO: "Boleto", PIX: "PIX", CREDIT_CARD: "Cartão", DEBIT_CARD: "Cartão de débito", TRANSFER: "Transferência", DEPOSIT: "Depósito",
};
const PAGO = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH", "DUNNING_RECEIVED"];
const ESTORNO = ["REFUNDED", "REFUND_IN_PROGRESS", "CHARGEBACK_REQUESTED", "CHARGEBACK_DISPUTE", "AWAITING_CHARGEBACK_REVERSAL"];

export type PatchFatura = {
  status: "aberta" | "paga" | "vencida" | "cancelada" | "estornada";
  pago_em?: string | null;
  forma_pagamento?: string | null;
  valor_pago?: number | null;
};

// Situação da cobrança no Asaas → campos da fatura (null = nada a mudar).
export function patchDoPagamento(p: Json, evento?: string): PatchFatura | null {
  if (!p) return null;
  if (evento === "PAYMENT_DELETED" || p.deleted) return { status: "cancelada" };
  if (PAGO.includes(p.status)) {
    const dia = p.clientPaymentDate || p.paymentDate || p.confirmedDate;
    return {
      status: "paga",
      pago_em: dia ? `${String(dia).slice(0, 10)}T12:00:00-03:00` : new Date().toISOString(),
      forma_pagamento: FORMAS[p.billingType] ?? null,
      valor_pago: p.value != null ? Number(p.value) : null,
    };
  }
  if (p.status === "OVERDUE") return { status: "vencida" };
  if (ESTORNO.includes(p.status)) return { status: "estornada" };
  if (p.status === "PENDING") return { status: "aberta", pago_em: null, valor_pago: null };
  return null;
}

// Eventos podem chegar fora de ordem e repetidos: uma fatura paga só volta
// atrás por estorno ou quando o recebimento em dinheiro foi desfeito.
export function podeAplicar(atual: string, patch: PatchFatura, evento?: string) {
  if (atual === patch.status) return patch.status === "paga"; // atualiza data/valor do pagamento
  if (atual === "paga") return patch.status === "estornada" || (evento === "PAYMENT_RECEIVED_IN_CASH_UNDONE" && patch.status === "aberta");
  if (atual === "estornada") return false;
  if (atual === "cancelada") return patch.status === "paga";
  if (atual === "vencida" && patch.status === "aberta") return evento === "PAYMENT_RECEIVED_IN_CASH_UNDONE" || evento === "PAYMENT_UPDATED";
  return true;
}

// Comparação em tempo constante (o webhook do Asaas não é assinado: ele envia
// o token configurado no cabeçalho "asaas-access-token").
export function tokenConfere(recebido: string | null, esperado: string) {
  if (!recebido || !esperado) return false;
  const a = new TextEncoder().encode(recebido), b = new TextEncoder().encode(esperado);
  let dif = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return dif === 0;
}

// Data de hoje no fuso de Brasília (AAAA-MM-DD).
export const hojeBrasil = (agora = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
