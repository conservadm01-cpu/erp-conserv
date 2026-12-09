/**
 * Validações compartilhadas entre interface e testes.
 * As mesmas regras existem no banco (public.is_valid_cnpj) — o banco é a barreira final.
 */

/** Remove pontuação e normaliza para maiúsculas (aceita CNPJ numérico e alfanumérico). */
export function normalizeCnpj(value: string): string {
  return value.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
}

const W1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const W2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function checkDigit(base: string, weights: number[]): number {
  const sum = weights.reduce((acc, w, i) => acc + (base.charCodeAt(i) - 48) * w, 0);
  const r = sum % 11;
  return r < 2 ? 0 : 11 - r;
}

/** Calcula os dois dígitos verificadores para uma base de 12 posições [0-9A-Z]. */
export function cnpjCheckDigits(base12: string): string {
  const base = normalizeCnpj(base12);
  if (!/^[0-9A-Z]{12}$/.test(base)) throw new Error("Base de CNPJ deve ter 12 posições alfanuméricas.");
  const d1 = checkDigit(base, W1);
  const d2 = checkDigit(base + String(d1), W2);
  return `${d1}${d2}`;
}

/**
 * Valida CNPJ numérico e alfanumérico (IN RFB nº 2.229/2024):
 * 12 posições [0-9A-Z] + 2 dígitos verificadores numéricos.
 */
export function isValidCnpj(value: string): boolean {
  const c = normalizeCnpj(value);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(c) || /^(.)\1{13}$/.test(c)) return false;
  return c.slice(12) === cnpjCheckDigits(c.slice(0, 12));
}

/** Formata para exibição: 12.ABC.345/01DE-35 */
export function formatCnpj(value: string | null | undefined): string {
  if (!value) return "—";
  const c = normalizeCnpj(value);
  if (c.length !== 14) return value;
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`;
}

/** Gera identificador de URL a partir do nome ("Exemplo Professional" -> "exemplo-professional"). */
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isValidSlug(value: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 80;
}

export function isHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value);
}

export function isEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());
}

export const BR_STATES = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR",
  "PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
] as const;
