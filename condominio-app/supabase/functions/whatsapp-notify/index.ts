// Edge Function: envia para o WhatsApp as mensagens do chat e os comunicados.
// Usa a WhatsApp Cloud API oficial da Meta. O token NUNCA vai para o navegador:
// fica nos "secrets" do Supabase (veja README → WhatsApp).
//
// Chamada pelo app logo após gravar a mensagem/comunicado:
//   POST /functions/v1/whatsapp-notify   { "tipo": "mensagem" | "comunicado", "id": "<uuid>" }
//
// Regras: só o autor pode disparar; em grupos/geral só a gestão; cada registro
// é enviado uma única vez; só recebe quem cadastrou WhatsApp e autorizou.

import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const GESTORES = ["sindico", "subsindico", "administradora"];
const env = (k: string, padrao = "") => Deno.env.get(k) ?? padrao;

// Parâmetros de template não aceitam quebra de linha/tab nem 4+ espaços seguidos.
const limpar = (s: string, max = 900) => {
  const t = (s || "").replace(/[\n\r\t]+/g, " ").replace(/ {4,}/g, "   ").trim();
  return t.length > max ? t.slice(0, max - 1) + "…" : t || "-";
};

async function enviarWhatsApp(telefone: string, condominio: string, autor: string, texto: string) {
  const token = env("WHATSAPP_TOKEN");
  const phoneId = env("WHATSAPP_PHONE_NUMBER_ID");
  if (!token || !phoneId) throw new Error("WHATSAPP_TOKEN/WHATSAPP_PHONE_NUMBER_ID não configurados");

  // Fora da janela de 24 h a Meta só permite mensagens de TEMPLATE aprovado.
  // Template sugerido (categoria "Utilidade", idioma pt_BR), corpo:
  //   "{{1}} — nova mensagem de {{2}}: {{3}}  Responda aqui ou abra o app."
  const modoTexto = env("WHATSAPP_MODO") === "texto";
  const corpo = modoTexto
    ? { type: "text", text: { body: `*${condominio}*\n${autor}: ${texto}` } }
    : {
        type: "template",
        template: {
          name: env("WHATSAPP_TEMPLATE", "aviso_condominio"),
          language: { code: env("WHATSAPP_TEMPLATE_LANG", "pt_BR") },
          components: [{
            type: "body",
            parameters: [
              { type: "text", text: limpar(condominio, 60) },
              { type: "text", text: limpar(autor, 60) },
              { type: "text", text: limpar(texto) },
            ],
          }],
        },
      };

  const r = await fetch(`https://graph.facebook.com/${env("WHATSAPP_API_VERSION", "v21.0")}/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: telefone, ...corpo }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error?.message || `HTTP ${r.status}`);
  return d?.messages?.[0]?.id as string | undefined;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);

  // 1) Quem está chamando? (token do usuário logado no app)
  const auth = req.headers.get("Authorization") ?? "";
  const comoUsuario = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
  const { data: u } = await comoUsuario.auth.getUser();
  if (!u?.user) return json({ erro: "Não autenticado" }, 401);
  const eu = u.user.id;

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { tipo, id } = await req.json().catch(() => ({}));
  if (!["mensagem", "comunicado"].includes(tipo) || typeof id !== "string") return json({ erro: "Requisição inválida" }, 400);

  // 2) Carrega o registro e confere a permissão
  let condominioId: string, autorId: string, texto: string, destinatarios: string[] = [];
  let conversaId: string | null = null;
  const papelDe = async (c: string, user: string) =>
    (await admin.from("membros").select("papel,status").eq("condominio_id", c).eq("user_id", user).maybeSingle()).data;
  const ativosDoCondominio = async (c: string) =>
    ((await admin.from("membros").select("user_id").eq("condominio_id", c).eq("status", "ativo")).data ?? []).map((m) => m.user_id);

  if (tipo === "mensagem") {
    const { data: m } = await admin.from("mensagens").select("*").eq("id", id).maybeSingle();
    if (!m) return json({ erro: "Mensagem não encontrada" }, 404);
    if (m.autor_id !== eu) return json({ erro: "Só o autor pode enviar" }, 403);
    if (!m.notificar_whatsapp) return json({ enviados: 0, motivo: "mensagem sem aviso no WhatsApp" });
    const { data: conv } = await admin.from("conversas").select("*").eq("id", m.conversa_id).single();
    const papel = await papelDe(conv.condominio_id, eu);
    if (papel?.status !== "ativo") return json({ erro: "Sem acesso" }, 403);
    if (conv.tipo !== "direta" && !GESTORES.includes(papel.papel)) return json({ erro: "Em grupos, só a gestão envia para o WhatsApp" }, 403);
    condominioId = conv.condominio_id; autorId = eu; texto = m.texto; conversaId = conv.id;
    destinatarios = conv.tipo === "geral"
      ? await ativosDoCondominio(condominioId)
      : ((await admin.from("conversa_membros").select("user_id").eq("conversa_id", conv.id)).data ?? []).map((x) => x.user_id);
  } else {
    const { data: c } = await admin.from("comunicados").select("*").eq("id", id).maybeSingle();
    if (!c) return json({ erro: "Comunicado não encontrado" }, 404);
    const papel = await papelDe(c.condominio_id, eu);
    if (c.autor_id !== eu || papel?.status !== "ativo" || !GESTORES.includes(papel.papel)) return json({ erro: "Sem permissão" }, 403);
    condominioId = c.condominio_id; autorId = eu; texto = `${c.titulo} — ${c.corpo}`;
    destinatarios = await ativosDoCondominio(condominioId);
  }

  // 3) Não reenviar o mesmo registro (evita spam por cliques repetidos)
  const col = tipo === "mensagem" ? "mensagem_id" : "comunicado_id";
  const { count } = await admin.from("whatsapp_envios").select("id", { count: "exact", head: true }).eq(col, id);
  if (count) return json({ enviados: 0, motivo: "já enviado" });

  destinatarios = [...new Set(destinatarios)].filter((x) => x !== autorId);
  if (!destinatarios.length) return json({ enviados: 0 });

  // Plano: WhatsApp incluído? Ainda há envios disponíveis no mês?
  const { data: ass } = await admin.from("assinaturas").select("status, teste_ate, planos(limite_whatsapp_mes)").eq("condominio_id", condominioId).maybeSingle();
  const liberado = ass && (["ativa", "inadimplente"].includes(ass.status) || (ass.status === "teste" && new Date(ass.teste_ate) > new Date()));
  if (!liberado) return json({ erro: "Assinatura do condomínio inativa" }, 402);
  // deno-lint-ignore no-explicit-any
  const limite = (ass as any).planos?.limite_whatsapp_mes as number | null;
  if (limite === 0) return json({ erro: "O plano atual não inclui WhatsApp. Faça upgrade para o Profissional." }, 402);
  if (limite != null) {
    const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
    const { count: usados } = await admin.from("whatsapp_envios").select("id", { count: "exact", head: true })
      .eq("condominio_id", condominioId).neq("status", "erro").gte("criado_em", inicioMes.toISOString());
    if ((usados ?? 0) >= limite) return json({ erro: `Limite de ${limite} envios de WhatsApp do mês atingido.` }, 402);
  }

  const [{ data: contatos }, { data: autor }, { data: condo }] = await Promise.all([
    admin.from("perfis_privados").select("id,whatsapp,whatsapp_optin").in("id", destinatarios).eq("whatsapp_optin", true).not("whatsapp", "is", null),
    admin.from("perfis").select("nome").eq("id", autorId).single(),
    admin.from("condominios").select("nome").eq("id", condominioId).single(),
  ]);

  // 4) Envia (em lotes de 10) e registra cada resultado
  let enviados = 0;
  const lista = contatos ?? [];
  for (let i = 0; i < lista.length; i += 10) {
    const lote = lista.slice(i, i + 10);
    const resultados = await Promise.all(lote.map(async (p) => {
      try {
        const wamid = await enviarWhatsApp(p.whatsapp, condo?.nome ?? "Condomínio", autor?.nome ?? "Gestão", texto);
        enviados++;
        return { status: "enviado", wamid, erro: null, p };
      } catch (e) {
        return { status: "erro", wamid: null, erro: String((e as Error).message ?? e).slice(0, 300), p };
      }
    }));
    await admin.from("whatsapp_envios").insert(resultados.map((r) => ({
      condominio_id: condominioId, conversa_id: conversaId,
      mensagem_id: tipo === "mensagem" ? id : null, comunicado_id: tipo === "comunicado" ? id : null,
      destinatario_id: r.p.id, telefone: r.p.whatsapp, wamid: r.wamid, status: r.status, erro: r.erro,
    })));
  }
  return json({ enviados, total: lista.length });
});
