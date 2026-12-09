import type { OrganizationType, RecordStatus, TaxRegime } from "./types";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const money = (v: number | string | null | undefined) => brl.format(Number(v ?? 0));
export const date = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
export const dateTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

export const ORG_TYPE_LABEL: Record<OrganizationType, string> = {
  controller: "Controladora",
  brand_company: "Empresa de marca",
  salon: "Salão",
  supplier: "Fornecedor",
  distributor: "Distribuidor",
};

export const TAX_REGIME_LABEL: Record<TaxRegime, string> = {
  simples_nacional: "Simples Nacional",
  lucro_presumido: "Lucro Presumido",
  lucro_real: "Lucro Real",
  mei: "MEI",
  other: "Outro",
};

export const STATUS_LABEL: Record<RecordStatus, string> = {
  active: "Ativo",
  inactive: "Inativo",
  blocked: "Bloqueado",
  pending: "Pendente",
};

export const SALES_MODEL_LABEL = {
  brand_direct: "Venda direta da marca",
  salon_resale: "Revenda pelo salão",
  mixed: "Misto",
} as const;

/** Mensagem amigável a partir de erros do PostgREST/PostgreSQL. */
export function errorMessage(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (/row-level security|permission denied/i.test(msg)) {
    return "Você não tem permissão para esta operação, ou o módulo não está licenciado.";
  }
  if (/duplicate key/i.test(msg) && /slug/i.test(msg)) return "Já existe uma marca com este identificador.";
  if (/duplicate key/i.test(msg)) return "Registro duplicado.";
  if (/check constraint/i.test(msg)) return "Dados inválidos: verifique os campos informados.";
  return msg;
}

export { formatCnpj as formatCnpjSafe } from "./validation";
