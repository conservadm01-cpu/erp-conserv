// Edge Function: liga a "Minha agenda" do morador ao Google Agenda dele (nos dois sentidos).
//
//   POST /functions/v1/google-agenda  { "acao": "...", ... }   (usuário logado)
//     status                      → { configurado, conexao: { email, ultimo_sync, erro } | null }
//     iniciar   { volta }         → { url } da tela de permissão do Google
//     sincronizar                 → envia o que mudou no app e traz o que mudou no Google
//     apagar    { tabela, id }    → apaga o item no app e o evento correspondente no Google
//     desconectar                 → revoga o acesso e apaga a conexão
//   POST { "acao": "sincronizar_todos" }  (agendamento: x-cron-token = GOOGLE_CRON_TOKEN ou service_role)
//   GET  ?code=…&state=…          → retorno do Google depois que a pessoa autoriza
//
// Publique com:  supabase functions deploy google-agenda --no-verify-jwt
// (o retorno do Google chega sem login; as ações POST conferem o token do usuário aqui dentro).
//
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CRON_TOKEN,
//          APP_URL (endereço do app, ex.: https://app.seudominio.com.br; aceita vários separados por vírgula).

import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import {
  apagarEvento, assinar, b64url, comParametro, cors, deB64url, env, ErroGoogle, ESCOPOS, iguais, json, redirectUri,
  sincronizarComErro, sincronizarUsuario, tokenDeAcesso, voltaSegura, type Conexao,
} from "../_shared/google_agenda.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const configurado = !!(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET"));

  // Retorno do Google (OAuth)
  if (req.method === "GET") {
    const u = new URL(req.url);
    const [dados, sig] = (u.searchParams.get("state") || "").split(".");
    let estado: { u: string; v: string; e: number } | null = null;
    try { if (dados && sig && iguais(sig, await assinar(dados))) estado = JSON.parse(deB64url(dados)); } catch { /* inválido */ }
    if (!estado || estado.e < Date.now()) return new Response("Link expirado. Volte ao app e tente conectar de novo.", { status: 400 });
    const volta = voltaSegura(estado.v) || env("APP_URL").split(",")[0] || "/";
    const erroGoogle = u.searchParams.get("error");
    if (erroGoogle || !u.searchParams.get("code")) return Response.redirect(comParametro(volta, "google", "cancelado"), 302);

    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code: u.searchParams.get("code")!, client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), redirect_uri: redirectUri(), grant_type: "authorization_code" }),
    });
    const t = await r.json();
    if (!r.ok || !t.refresh_token) return Response.redirect(comParametro(volta, "google", "erro"), 302);
    // id_token veio direto do Google por HTTPS: basta ler o e-mail.
    let email: string | null = null;
    try { email = JSON.parse(deB64url(t.id_token.split(".")[1])).email ?? null; } catch { /* sem e-mail */ }

    const { error } = await db.from("google_conexoes").upsert({ user_id: estado.u, email, refresh_token: t.refresh_token, conectado_em: new Date().toISOString(), ultimo_sync: null, erro: null });
    if (error) return Response.redirect(comParametro(volta, "google", "erro"), 302);
    // Vai mandar tudo de novo para esta conta Google.
    await db.from("meus_compromissos").update({ pendente_google: true }).eq("user_id", estado.u).eq("origem", "app");
    await db.from("minhas_contas").update({ pendente_google: true }).eq("user_id", estado.u);
    try { await sincronizarUsuario(db, { user_id: estado.u, email, refresh_token: t.refresh_token, calendario: "primary", ultimo_sync: null }); } catch { /* a próxima rodada tenta */ }
    return Response.redirect(comParametro(volta, "google", "ok"), 302);
  }

  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);
  const corpo = await req.json().catch(() => ({}));

  // Agendamento: todos os usuários conectados
  if (corpo.acao === "sincronizar_todos") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") || "";
    const cron = req.headers.get("x-cron-token") || "";
    const ok = (env("GOOGLE_CRON_TOKEN") && iguais(cron, env("GOOGLE_CRON_TOKEN"))) || iguais(auth, env("SUPABASE_SERVICE_ROLE_KEY"));
    if (!ok) return json({ erro: "Não autorizado" }, 401);
    if (!configurado) return json({ erro: "Google não configurado" }, 400);
    const { data: cons } = await db.from("google_conexoes").select("*").limit(2000);
    let ok_ = 0, falhas = 0;
    for (const con of (cons || []) as Conexao[]) { try { await sincronizarComErro(db, con); ok_++; } catch { falhas++; } }
    return json({ sincronizados: ok_, falhas });
  }

  // Demais ações: usuário logado
  const jwt = req.headers.get("authorization")?.replace(/^Bearer /, "") || "";
  const { data: quem } = await db.auth.getUser(jwt);
  const uid = quem?.user?.id;
  if (!uid) return json({ erro: "Faça login de novo." }, 401);
  const { data: con } = await db.from("google_conexoes").select("*").eq("user_id", uid).maybeSingle();

  try {
    switch (corpo.acao) {
      case "status":
        return json({ configurado, conexao: con ? { email: con.email, ultimo_sync: con.ultimo_sync, erro: con.erro, conectado_em: con.conectado_em } : null });

      case "iniciar": {
        if (!configurado) return json({ erro: "A conexão com o Google ainda não foi ativada neste app." }, 400);
        if (!voltaSegura(String(corpo.volta || ""))) return json({ erro: "Endereço de retorno não permitido." }, 400);
        const dados = b64url(new TextEncoder().encode(JSON.stringify({ u: uid, v: String(corpo.volta), e: Date.now() + 10 * 60e3 })));
        const state = `${dados}.${await assinar(dados)}`;
        const url = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
          client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: redirectUri(), response_type: "code", scope: ESCOPOS,
          access_type: "offline", prompt: "consent", include_granted_scopes: "true", state, ...(quem?.user?.email ? { login_hint: quem.user.email } : {}),
        });
        return json({ url });
      }

      case "sincronizar":
        if (!con) return json({ erro: "Conecte sua conta Google primeiro." }, 400);
        return json(await sincronizarComErro(db, con as Conexao));

      case "apagar": {
        const tabela = corpo.tabela === "minhas_contas" ? "minhas_contas" : corpo.tabela === "meus_compromissos" ? "meus_compromissos" : null;
        if (!tabela || !corpo.id) return json({ erro: "Pedido inválido." }, 400);
        const { data: linha } = await db.from(tabela).select("id, google_event_id").eq("id", corpo.id).eq("user_id", uid).maybeSingle();
        if (!linha) return json({ erro: "Item não encontrado." }, 404);
        if (con && linha.google_event_id) await apagarEvento(await tokenDeAcesso(con.refresh_token), con.calendario || "primary", linha.google_event_id);
        await db.from(tabela).delete().eq("id", linha.id).eq("user_id", uid);
        return json({ ok: true });
      }

      case "desconectar":
        if (con) {
          await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(con.refresh_token)}`, { method: "POST" }).catch(() => {});
          await db.from("google_conexoes").delete().eq("user_id", uid);
          // Os compromissos que vieram do Google deixam de ser acompanhados.
          await db.from("meus_compromissos").delete().eq("user_id", uid).eq("origem", "google");
        }
        return json({ ok: true });

      default:
        return json({ erro: "Ação desconhecida" }, 400);
    }
  } catch (e) {
    return json({ erro: (e as Error).message }, e instanceof ErroGoogle && e.status === 401 ? 401 : 400);
  }
});
