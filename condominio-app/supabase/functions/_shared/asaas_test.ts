// Testes do cliente Asaas e das regras de conversão (sem rede: fetch simulado).
//   deno test supabase/functions/_shared/asaas_test.ts
import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert@1";
import { criarAsaas, dadosCliente, dadosCobranca, ErroAsaas, hojeBrasil, patchDoPagamento, podeAplicar, tokenConfere } from "./asaas.ts";

function fetchFalso(respostas: Record<string, [number, unknown]>) {
  const chamadas: { metodo: string; url: string; headers: Record<string, string>; corpo?: unknown }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    const metodo = init.method ?? "GET";
    chamadas.push({ metodo, url, headers: init.headers as Record<string, string>, corpo: init.body ? JSON.parse(String(init.body)) : undefined });
    const chave = `${metodo} ${new URL(url).pathname}`;
    const [status, body] = respostas[chave] ?? [404, { errors: [{ code: "not_found", description: "não encontrado" }] }];
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { f, chamadas };
}

Deno.test("usa a base do sandbox, o cabeçalho access_token e User-Agent", async () => {
  const { f, chamadas } = fetchFalso({ "POST /v3/payments": [200, { id: "pay_1", invoiceUrl: "https://x/i/1" }] });
  const a = criarAsaas({ chave: "$aact_hmlg_abc", fetch: f });
  const p = await a.criarCobranca({ value: 10 });
  assertEquals(p.id, "pay_1");
  assertEquals(chamadas[0].url, "https://api-sandbox.asaas.com/v3/payments");
  assertEquals(chamadas[0].headers["access_token"], "$aact_hmlg_abc");
  assertEquals(typeof chamadas[0].headers["User-Agent"], "string");
});

Deno.test("produção usa api.asaas.com", async () => {
  const { f, chamadas } = fetchFalso({ "GET /v3/payments/pay_9": [200, { id: "pay_9" }] });
  await criarAsaas({ chave: "k", ambiente: "producao", fetch: f }).buscarCobranca("pay_9");
  assertEquals(chamadas[0].url, "https://api.asaas.com/v3/payments/pay_9");
});

Deno.test("erro do Asaas vira mensagem legível com status", async () => {
  const { f } = fetchFalso({ "POST /v3/customers": [400, { errors: [{ code: "invalid_cpfCnpj", description: "O CPF/CNPJ informado é inválido." }] }] });
  const e = await assertRejects(() => criarAsaas({ chave: "k", fetch: f }).criarCliente({}), ErroAsaas);
  assertEquals(e.message, "O CPF/CNPJ informado é inválido.");
  assertEquals(e.status, 400);
});

Deno.test("busca por referência ignora registros apagados", async () => {
  const { f } = fetchFalso({ "GET /v3/payments": [200, { data: [{ id: "pay_old", deleted: true }, { id: "pay_ok", deleted: false }] }] });
  assertEquals((await criarAsaas({ chave: "k", fetch: f }).cobrancaPorReferencia("abc"))?.id, "pay_ok");
});

Deno.test("dadosCliente: exige CNPJ, limpa telefone e usa o id do condomínio", () => {
  const c = dadosCliente({ id: "c1", nome: "Residencial X" }, { documento: "12.345.678/0001-90", responsavel_telefone: "5511999990001", responsavel_email: "a@b.com" });
  assertEquals(c.cpfCnpj, "12345678000190");
  assertEquals(c.mobilePhone, "11999990001");
  assertEquals(c.externalReference, "c1");
  assertEquals(c.notificationDisabled, false);
  assertThrows(() => dadosCliente({ id: "c2", nome: "Sem CNPJ" }, { documento: "" }), Error, "CNPJ");
});

Deno.test("dadosCobranca: vencimento passado vira hoje; deixa o pagador escolher a forma", () => {
  const p = dadosCobranca({ id: "f1", valor: "299.00", vencimento: "2026-11-10", competencia: "2026-11-01" }, "Residencial X", "cus_1", "2026-12-06", { multa: 2, juros: 1 });
  assertEquals(p.dueDate, "2026-12-06");
  assertEquals(p.billingType, "UNDEFINED");
  assertEquals(p.value, 299);
  assertEquals(p.externalReference, "f1");
  assertEquals(p.description, "Condomínio Fácil — mensalidade nov/2026 — Residencial X");
  assertEquals(p.fine, { value: 2 });
  assertEquals(dadosCobranca({ id: "f", valor: 1, vencimento: "2027-01-10", competencia: "2027-01-01" }, "X", "c", "2026-12-06").dueDate, "2027-01-10");
  assertThrows(() => dadosCobranca({ id: "f", valor: 0, vencimento: "2027-01-10", competencia: "2027-01-01" }, "X", "c", "2026-12-06"));
});

Deno.test("patchDoPagamento converte as situações do Asaas", () => {
  assertEquals(patchDoPagamento({ status: "RECEIVED", billingType: "PIX", value: 299, paymentDate: "2026-12-05" }),
    { status: "paga", pago_em: "2026-12-05T12:00:00-03:00", forma_pagamento: "PIX", valor_pago: 299 });
  assertEquals(patchDoPagamento({ status: "CONFIRMED", billingType: "CREDIT_CARD", value: 10, confirmedDate: "2026-12-01" })?.forma_pagamento, "Cartão");
  assertEquals(patchDoPagamento({ status: "OVERDUE" })?.status, "vencida");
  assertEquals(patchDoPagamento({ status: "REFUNDED" })?.status, "estornada");
  assertEquals(patchDoPagamento({ status: "PENDING" })?.status, "aberta");
  assertEquals(patchDoPagamento({ status: "PENDING" }, "PAYMENT_DELETED")?.status, "cancelada");
  assertEquals(patchDoPagamento({ status: "AWAITING_RISK_ANALYSIS" }), null);
});

Deno.test("podeAplicar: eventos fora de ordem não desfazem um pagamento", () => {
  assertEquals(podeAplicar("paga", { status: "vencida" }, "PAYMENT_OVERDUE"), false);
  assertEquals(podeAplicar("paga", { status: "aberta" }, "PAYMENT_UPDATED"), false);
  assertEquals(podeAplicar("paga", { status: "cancelada" }, "PAYMENT_DELETED"), false);
  assertEquals(podeAplicar("paga", { status: "estornada" }, "PAYMENT_REFUNDED"), true);
  assertEquals(podeAplicar("paga", { status: "aberta" }, "PAYMENT_RECEIVED_IN_CASH_UNDONE"), true);
  assertEquals(podeAplicar("aberta", { status: "paga" }, "PAYMENT_RECEIVED"), true);
  assertEquals(podeAplicar("vencida", { status: "paga" }, "PAYMENT_RECEIVED"), true);
  assertEquals(podeAplicar("aberta", { status: "vencida" }, "PAYMENT_OVERDUE"), true);
  assertEquals(podeAplicar("cancelada", { status: "paga" }, "PAYMENT_RECEIVED"), true);
  assertEquals(podeAplicar("vencida", { status: "aberta" }), false);
});

Deno.test("tokenConfere", () => {
  assertEquals(tokenConfere("abc123", "abc123"), true);
  assertEquals(tokenConfere("abc124", "abc123"), false);
  assertEquals(tokenConfere("abc", "abc123"), false);
  assertEquals(tokenConfere(null, "abc123"), false);
  assertEquals(tokenConfere("", ""), false);
});

Deno.test("hojeBrasil usa o fuso de Brasília", () => {
  assertEquals(hojeBrasil(new Date("2026-12-07T02:30:00Z")), "2026-12-06");
  assertEquals(hojeBrasil(new Date("2026-12-07T03:30:00Z")), "2026-12-07");
});
