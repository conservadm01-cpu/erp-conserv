// Edge Function: recebe os avisos do Asaas (webhook de cobranças).
// Publicar SEM verificação de JWT (quem chama é o Asaas):
//   supabase functions deploy cobranca-webhook --no-verify-jwt
//
// Segurança:
//  - o Asaas não assina o aviso: ele envia o token que você cadastrou no
//    cabeçalho "asaas-access-token" — sem token igual ao secret, nada é feito;
//  - a situação é sempre confirmada consultando a cobrança na API do Asaas
//    (o corpo do aviso serve só para saber qual cobrança mudou);
//  - cada evento é processado uma única vez (tabela gateway_eventos).
//
// Fatura paga → o gatilho do banco reativa a assinatura inadimplente/suspensa.

import { createClient } from "jsr:@supabase/supabase-js@2";
import { criarAsaas, patchDoPagamento, podeAplicar, tokenConfere } from "../_shared/asaas.ts";

const env = (k: string, padrao = "") => Deno.env.get(k) ?? padrao;
const resposta = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method !== "POST") return resposta({ erro: "Método não permitido" }, 405);
  const token = env("ASAAS_WEBHOOK_TOKEN");
  if (!token) return resposta({ erro: "ASAAS_WEBHOOK_TOKEN não configurado" }, 503);
  if (!tokenConfere(req.headers.get("asaas-access-token"), token)) return resposta({ erro: "Não autorizado" }, 401);

  const aviso = await req.json().catch(() => null);
  const evento: string = aviso?.event ?? "";
  const pagamento = aviso?.payment;
  if (!evento.startsWith("PAYMENT_") || !pagamento?.id) return resposta({ ok: true, ignorado: true });

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

  // Idempotência: o Asaas entrega "pelo menos uma vez"
  const eventoId = String(aviso.id || `${evento}:${pagamento.id}:${pagamento.status}:${aviso.dateCreated ?? ""}`);
  const { error: dup } = await db.from("gateway_eventos").insert({ id: eventoId, evento, gateway_id: pagamento.id, payload: aviso });
  if (dup) {
    if (dup.code === "23505") return resposta({ ok: true, duplicado: true });
    console.error("webhook: gravar evento", dup);
    return resposta({ erro: "falha ao registrar" }, 500);
  }

  try {
    // Fatura: pela referência que o app enviou ao criar a cobrança, ou pelo id da cobrança
    const ref = typeof pagamento.externalReference === "string" && UUID.test(pagamento.externalReference) ? pagamento.externalReference : null;
    let { data: f } = ref
      ? await db.from("faturas").select("id, status, gateway_id").eq("id", ref).maybeSingle()
      : { data: null };
    if (!f) ({ data: f } = await db.from("faturas").select("id, status, gateway_id").eq("gateway_id", pagamento.id).maybeSingle());
    if (!f) return resposta({ ok: true, ignorado: "cobrança fora do app" });
    if (f.gateway_id && f.gateway_id !== pagamento.id) return resposta({ ok: true, ignorado: "outra cobrança da mesma fatura" });

    // Confirma na API (quando a chave está configurada) em vez de confiar no corpo do aviso
    let atual = pagamento;
    const chave = env("ASAAS_API_KEY");
    if (chave && evento !== "PAYMENT_DELETED") {
      const asaas = criarAsaas({ chave, ambiente: env("ASAAS_AMBIENTE", "sandbox"), base: env("ASAAS_BASE_URL") || undefined });
      atual = await asaas.buscarCobranca(pagamento.id);
    }

    const patch = patchDoPagamento(atual, evento);
    if (patch && podeAplicar(f.status, patch, evento)) {
      const { error } = await db.from("faturas").update({ ...patch, gateway: "asaas", gateway_id: pagamento.id }).eq("id", f.id);
      if (error) throw error;
      return resposta({ ok: true, fatura: f.id, status: patch.status });
    }
    return resposta({ ok: true, fatura: f.id, sem_mudanca: true });
  } catch (e) {
    // Desfaz o registro para o Asaas reenviar e tentarmos de novo
    await db.from("gateway_eventos").delete().eq("id", eventoId);
    console.error("webhook:", e);
    return resposta({ erro: "falha ao processar" }, 500);
  }
});
