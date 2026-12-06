// Edge Function: recebe os eventos do WhatsApp (webhook da Meta).
//  • GET  → verificação do webhook (hub.challenge)
//  • POST → respostas dos moradores viram mensagens no chat do app;
//           confirmações de entrega/leitura atualizam o registro de envios.
// Publique SEM verificação de JWT (a Meta não envia token do Supabase):
//   supabase functions deploy whatsapp-webhook --no-verify-jwt
// A autenticidade é garantida pela assinatura X-Hub-Signature-256.

import { createClient } from "jsr:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

async function assinaturaValida(corpo: string, assinatura: string | null) {
  const segredo = env("WHATSAPP_APP_SECRET");
  if (!segredo || !assinatura?.startsWith("sha256=")) return false;
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(corpo)));
  const esperado = "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (esperado.length !== assinatura.length) return false;
  let dif = 0;
  for (let i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ assinatura.charCodeAt(i);
  return dif === 0;
}

// Celulares antigos do Brasil podem chegar sem o 9º dígito (55 11 8888-7777).
function variantesTelefone(t: string) {
  const v = new Set([t]);
  const m = t.match(/^55(\d{2})(\d{8,9})$/);
  if (m) {
    const [, ddd, num] = m;
    if (num.length === 8) v.add(`55${ddd}9${num}`);
    if (num.length === 9 && num.startsWith("9")) v.add(`55${ddd}${num.slice(1)}`);
  }
  return [...v];
}

async function acharConversaDireta(condominio: string, a: string, b: string) {
  const { data: minhas } = await admin.from("conversa_membros").select("conversa_id").eq("user_id", a);
  const ids = (minhas ?? []).map((x) => x.conversa_id);
  if (ids.length) {
    const { data } = await admin.from("conversas").select("id, conversa_membros!inner(user_id)")
      .in("id", ids).eq("tipo", "direta").eq("condominio_id", condominio).eq("conversa_membros.user_id", b).limit(1);
    if (data?.[0]) return data[0].id as string;
  }
  const { data: nova } = await admin.from("conversas").insert({ condominio_id: condominio, tipo: "direta", criado_por: a }).select("id").single();
  await admin.from("conversa_membros").insert([{ conversa_id: nova!.id, user_id: a }, { conversa_id: nova!.id, user_id: b }]);
  return nova!.id as string;
}

async function tratarMensagem(msg: any) {
  if (msg.type !== "text" || !msg.text?.body) return; // por ora só texto
  const texto = String(msg.text.body).slice(0, 4000);

  const { data: pessoas } = await admin.from("perfis_privados").select("id").in("whatsapp", variantesTelefone(msg.from)).eq("whatsapp_optin", true);
  if (!pessoas?.length) return; // número desconhecido: ignora
  const ids = pessoas.map((p) => p.id);

  // Qual aviso a pessoa respondeu? Usa o "responder" (context.id); senão, o último aviso.
  let envio: any = null;
  if (msg.context?.id) {
    envio = (await admin.from("whatsapp_envios").select("*").eq("wamid", msg.context.id).in("destinatario_id", ids).maybeSingle()).data;
  }
  if (!envio) {
    envio = (await admin.from("whatsapp_envios").select("*").in("destinatario_id", ids).eq("status", "enviado")
      .order("criado_em", { ascending: false }).limit(1).maybeSingle()).data
      ?? (await admin.from("whatsapp_envios").select("*").in("destinatario_id", ids)
        .order("criado_em", { ascending: false }).limit(1).maybeSingle()).data;
  }
  if (!envio) return;
  const pessoa = envio.destinatario_id as string;

  // Continua ativo no condomínio?
  const { data: membro } = await admin.from("membros").select("status").eq("condominio_id", envio.condominio_id).eq("user_id", pessoa).maybeSingle();
  if (membro?.status !== "ativo") return;

  let conversaId: string | null = envio.conversa_id;
  if (conversaId) {
    const { data: conv } = await admin.from("conversas").select("tipo, condominio_id").eq("id", conversaId).maybeSingle();
    if (!conv) return;
    if (conv.tipo === "geral" || conv.tipo === "grupo") {
      // Resposta a um aviso de grupo vai no privado com quem escreveu o aviso.
      const { data: original } = await admin.from("mensagens").select("autor_id").eq("id", envio.mensagem_id).maybeSingle();
      if (!original) return;
      conversaId = await acharConversaDireta(conv.condominio_id, pessoa, original.autor_id);
    } else {
      const { data: part } = await admin.from("conversa_membros").select("user_id").eq("conversa_id", conversaId).eq("user_id", pessoa).maybeSingle();
      if (!part) return;
    }
  } else if (envio.comunicado_id) {
    const { data: com } = await admin.from("comunicados").select("autor_id").eq("id", envio.comunicado_id).maybeSingle();
    if (!com) return;
    conversaId = await acharConversaDireta(envio.condominio_id, pessoa, com.autor_id);
  }
  if (!conversaId) return;

  await admin.from("mensagens").insert({
    conversa_id: conversaId, condominio_id: envio.condominio_id, autor_id: pessoa, texto, origem: "whatsapp", notificar_whatsapp: false,
  });
}

async function tratarStatus(st: any) {
  // sent | delivered | read | failed
  const mapa: Record<string, string> = { delivered: "entregue", read: "lido", failed: "erro" };
  if (!mapa[st.status] || !st.id) return;
  await admin.from("whatsapp_envios").update({
    status: mapa[st.status],
    ...(st.status === "failed" ? { erro: st.errors?.[0]?.title ?? "falhou" } : {}),
  }).eq("wamid", st.id);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const ok = url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === env("WHATSAPP_VERIFY_TOKEN");
    return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("Proibido", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Método não permitido", { status: 405 });

  const corpo = await req.text();
  if (!(await assinaturaValida(corpo, req.headers.get("X-Hub-Signature-256")))) return new Response("Assinatura inválida", { status: 401 });

  try {
    const dados = JSON.parse(corpo);
    for (const entry of dados.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const v = change.value ?? {};
        for (const m of v.messages ?? []) await tratarMensagem(m);
        for (const s of v.statuses ?? []) await tratarStatus(s);
      }
    }
  } catch (e) {
    console.error("webhook", e);
  }
  // Sempre 200, senão a Meta fica reenviando.
  return new Response("ok");
});
