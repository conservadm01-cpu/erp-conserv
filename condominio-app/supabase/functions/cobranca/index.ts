// Edge Function: cobrança das assinaturas pelo gateway Asaas.
// A chave do Asaas NUNCA vai para o navegador: fica nos "secrets" do Supabase.
//
//   POST /functions/v1/cobranca  { "acao": "...", ... }
//     status                         → gateway configurado? ambiente?
//     emitir   { fatura_ids?: [..] | competencia?: "AAAA-MM-01" }
//                                    → cria a cobrança (boleto/PIX/cartão) de cada fatura em aberto
//     consultar { fatura_id }        → atualiza a fatura com a situação no Asaas
//     cancelar  { fatura_id }        → remove a cobrança no Asaas e cancela a fatura
//     ciclo_mensal { competencia? }  → gera as faturas do mês e emite as cobranças (agendamento)
//
// Quem pode: administradores da plataforma (dono e vendas emitem/cancelam;
// suporte só consulta) ou o agendamento (pg_cron), que se identifica com a
// service_role key ou com o cabeçalho "x-cron-token" = secret COBRANCA_CRON_TOKEN.

import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { criarAsaas, dadosCliente, dadosCobranca, ErroAsaas, hojeBrasil, patchDoPagamento, podeAplicar, tokenConfere, type Asaas } from "../_shared/asaas.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string, padrao = "") => Deno.env.get(k) ?? padrao;
const num = (k: string) => Number(env(k)) || undefined;

type Fatura = {
  id: string; condominio_id: string; competencia: string; valor: number; vencimento: string;
  status: string; gateway_id: string | null;
};

async function emitirUma(db: SupabaseClient, asaas: Asaas, f: Fatura) {
  if (f.gateway_id) return { id: f.id, ok: true, ja_emitida: true };
  if (!["aberta", "vencida"].includes(f.status)) throw new Error(`Fatura ${f.status} não pode ser cobrada.`);

  const [{ data: condo }, { data: a }] = await Promise.all([
    db.from("condominios").select("id, nome").eq("id", f.condominio_id).single(),
    db.from("assinaturas").select("*").eq("condominio_id", f.condominio_id).single(),
  ]);
  if (!condo || !a) throw new Error("Condomínio ou assinatura não encontrados.");

  // 1) Cliente no Asaas (criado uma vez e guardado na assinatura)
  let clienteId: string | null = a.gateway_cliente_id;
  if (!clienteId) {
    const dados = dadosCliente(condo, a, env("ASAAS_NOTIFICACOES", "sim") !== "nao");
    clienteId = (await asaas.clientePorReferencia(condo.id))?.id ?? (await asaas.criarCliente(dados)).id;
    await db.from("assinaturas").update({ gateway_cliente_id: clienteId }).eq("condominio_id", condo.id);
  }

  // 2) Cobrança. Se uma tentativa anterior criou a cobrança mas não gravou
  //    (queda no meio), reaproveita em vez de cobrar duas vezes.
  const p = (await asaas.cobrancaPorReferencia(f.id)) ??
    (await asaas.criarCobranca(dadosCobranca(f, condo.nome, clienteId!, hojeBrasil(), { multa: num("ASAAS_MULTA"), juros: num("ASAAS_JUROS") })));

  let pix: string | null = null;
  try { pix = (await asaas.pixQrCode(p.id))?.payload ?? null; } catch { /* PIX não habilitado na conta */ }

  const { error } = await db.from("faturas").update({
    gateway: "asaas", gateway_id: p.id, link_pagamento: p.invoiceUrl ?? null, boleto_url: p.bankSlipUrl ?? null, pix_copia_cola: pix,
  }).eq("id", f.id);
  if (error) throw error;
  return { id: f.id, ok: true, gateway_id: p.id };
}

async function emitirVarias(db: SupabaseClient, asaas: Asaas, faturas: Fatura[]) {
  const resultados = [];
  for (const f of faturas) {
    try { resultados.push(await emitirUma(db, asaas, f)); }
    catch (e) { resultados.push({ id: f.id, ok: false, erro: (e as Error).message }); }
  }
  const novas = resultados.filter((r) => r.ok && !("ja_emitida" in r && r.ja_emitida)).length;
  return { emitidas: novas, erros: resultados.filter((r) => !r.ok), resultados };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const auth = req.headers.get("Authorization") ?? "";

  // 1) Quem chama: a service_role (agendamento) ou um admin logado
  let papel: string | null = null;
  const tokenCron = env("COBRANCA_CRON_TOKEN");
  if (tokenConfere(auth, `Bearer ${env("SUPABASE_SERVICE_ROLE_KEY")}`) || (tokenCron && tokenConfere(req.headers.get("x-cron-token"), tokenCron))) papel = "servico";
  else {
    const comoUsuario = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
    const { data: u } = await comoUsuario.auth.getUser();
    if (!u?.user) return json({ erro: "Não autenticado" }, 401);
    const { data: adm } = await db.from("admins_plataforma").select("papel").eq("user_id", u.user.id).maybeSingle();
    papel = adm?.papel ?? null;
  }
  if (!papel) return json({ erro: "Apenas administradores da plataforma." }, 403);

  const corpo = await req.json().catch(() => ({}));
  const acao = corpo?.acao;
  const chave = env("ASAAS_API_KEY");
  const ambiente = env("ASAAS_AMBIENTE", "sandbox") === "producao" ? "producao" : "sandbox";

  if (acao === "status") return json({ configurado: !!chave, ambiente, gateway: "asaas" });
  if (!chave) return json({ erro: "Gateway não configurado: defina o secret ASAAS_API_KEY no Supabase." }, 503);
  const podeEmitir = ["servico", "dono", "vendas"].includes(papel);
  const asaas = criarAsaas({ chave, ambiente, base: env("ASAAS_BASE_URL") || undefined });

  try {
    if (acao === "emitir" || acao === "ciclo_mensal") {
      if (!podeEmitir) return json({ erro: "Seu papel não permite emitir cobranças." }, 403);
      let q = db.from("faturas").select("id, condominio_id, competencia, valor, vencimento, status, gateway_id")
        .in("status", ["aberta", "vencida"]).is("gateway_id", null).limit(300);
      if (acao === "ciclo_mensal") {
        if (papel !== "servico" && papel !== "dono") return json({ erro: "Apenas o dono ou o agendamento." }, 403);
        const comp = /^\d{4}-\d{2}-01$/.test(corpo.competencia) ? corpo.competencia : `${hojeBrasil().slice(0, 7)}-01`;
        const { error } = await db.rpc("gerar_faturas", { p_competencia: comp });
        if (error) throw error;
        q = q.eq("competencia", comp);
      } else if (Array.isArray(corpo.fatura_ids) && corpo.fatura_ids.length) {
        q = q.in("id", corpo.fatura_ids.slice(0, 300));
      } else if (/^\d{4}-\d{2}-01$/.test(corpo.competencia)) {
        q = q.eq("competencia", corpo.competencia);
      } else return json({ erro: "Informe fatura_ids ou competencia." }, 400);
      const { data: faturas, error } = await q;
      if (error) throw error;
      return json(await emitirVarias(db, asaas, faturas as Fatura[]));
    }

    if (acao === "consultar" || acao === "cancelar") {
      const { data: f } = await db.from("faturas").select("*").eq("id", corpo.fatura_id ?? "").maybeSingle();
      if (!f) return json({ erro: "Fatura não encontrada." }, 404);

      if (acao === "cancelar") {
        if (!podeEmitir) return json({ erro: "Seu papel não permite cancelar cobranças." }, 403);
        if (f.status === "paga") return json({ erro: "Fatura já paga: faça o estorno pelo painel do Asaas." }, 409);
        if (f.gateway_id) {
          try { await asaas.removerCobranca(f.gateway_id); }
          catch (e) { if (!(e instanceof ErroAsaas && e.status === 404)) throw e; }
        }
        await db.from("faturas").update({ status: "cancelada" }).eq("id", f.id);
        return json({ ok: true });
      }

      if (!f.gateway_id) return json({ erro: "Fatura ainda não foi emitida no gateway." }, 409);
      const p = await asaas.buscarCobranca(f.gateway_id);
      const patch = patchDoPagamento(p);
      const mudou = !!patch && podeAplicar(f.status, patch);
      if (mudou) await db.from("faturas").update(patch).eq("id", f.id);
      return json({ ok: true, situacao_gateway: p.status, mudou, status: mudou ? patch!.status : f.status });
    }

    return json({ erro: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error("cobranca:", e);
    return json({ erro: (e as Error).message || "Erro no gateway." }, e instanceof ErroAsaas && e.status < 500 ? 422 : 500);
  }
});
