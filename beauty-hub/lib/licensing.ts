import type { SubscriptionStatus } from "./types";

export const TRIAL_DAYS = 7;
export const CONTRACT_MONTHS = 12;

/** Dias restantes do teste (arredondado para cima; 0 quando encerrado). */
export function trialDaysLeft(trialEndsAt: string | null | undefined, now: Date = new Date()): number {
  if (!trialEndsAt) return 0;
  const ms = new Date(trialEndsAt).getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}

export const SUBSCRIPTION_STATUS_LABEL: Record<SubscriptionStatus, string> = {
  trialing: "Teste gratuito",
  active: "Contrato ativo",
  past_due: "Pagamento pendente",
  suspended: "Suspensa",
  canceled: "Cancelada",
  expired: "Expirada",
};

export const LIMIT_LABEL: Record<string, string> = {
  users: "Usuários",
  brands: "Marcas",
  child_organizations: "Empresas vinculadas",
  salons: "Salões",
  storage_gb: "Armazenamento (GB)",
  monthly_orders: "Pedidos/mês",
};

export function formatLimit(v: number | undefined): string {
  if (v === undefined) return "—";
  return v < 0 ? "Ilimitado" : String(v);
}
