// Lógica da sincronização com o Google Agenda (usada pela Edge Function "google-agenda").
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
export const env = (k: string, padrao = "") => Deno.env.get(k) ?? padrao;

const FUSO = "America/Sao_Paulo";
export const ESCOPOS = "openid email https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3";
export const redirectUri = () => `${env("SUPABASE_URL")}/functions/v1/google-agenda`;

// ---------------------------------------------------------------- utilidades
export const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const deB64url = (s: string) => atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));

export async function assinar(texto: string) {
  const segredo = env("GOOGLE_STATE_SECRET") || env("SUPABASE_SERVICE_ROLE_KEY");
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(texto))));
}
export function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Só volta para o endereço do próprio app (evita redirecionamento aberto).
export function voltaSegura(volta: string) {
  const permitidos = env("APP_URL").split(",").map((s) => s.trim()).filter(Boolean);
  try {
    const u = new URL(volta);
    if (permitidos.length) return permitidos.some((p) => new URL(p).origin === u.origin) ? u.toString() : permitidos[0];
    return u.protocol === "https:" || u.hostname === "localhost" ? u.toString() : null;
  } catch {
    return permitidos[0] || null;
  }
}
export function comParametro(url: string, k: string, v: string) {
  // O app usa rotas com "#/": o parâmetro vai depois do hash para a página ler.
  const [base, hash = ""] = url.split("#");
  if (!hash) return `${base}${base.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}`;
  return `${base}#${hash}${hash.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}`;
}

export const dataSP = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(d); // AAAA-MM-DD
export const maisDias = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const reais = (v: number | null) => v == null ? "" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v));

const TIPOS: Record<string, [string, string]> = {
  condominio: ["Condomínio", "🏢"], agua: ["Água", "💧"], luz: ["Luz", "💡"], gas: ["Gás", "🔥"], internet: ["Internet", "📶"],
  celular: ["Celular / TV", "📱"], iptu: ["IPTU", "🏛️"], aluguel: ["Aluguel", "🔑"], seguro: ["Seguro", "🛡️"], outro: ["Conta", "🧾"],
};

// ---------------------------------------------------------------- Google
export class ErroGoogle extends Error { constructor(public status: number, msg: string) { super(msg); } }

export async function tokenDeAcesso(refresh: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), refresh_token: refresh, grant_type: "refresh_token" }),
  });
  const d = await r.json();
  if (!r.ok) throw new ErroGoogle(r.status, d.error === "invalid_grant" ? "O acesso ao Google foi revogado. Conecte de novo." : d.error_description || d.error || "Falha no Google");
  return d.access_token as string;
}

async function google(token: string, metodo: string, caminho: string, corpo?: unknown) {
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { "Content-Type": "application/json" } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (r.status === 204) return null;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroGoogle(r.status, d.error?.message || `Google respondeu ${r.status}`);
  return d;
}

export type Compromisso = {
  id: string; user_id: string; titulo: string; inicio: string; fim: string | null; dia_todo: boolean; local: string | null;
  observacoes: string | null; lembrete_min: number | null; origem: string; google_event_id: string | null; atualizado_em: string;
};
export type Conta = {
  id: string; tipo: string; descricao: string | null; valor: number | null; vencimento: string; pago_em: string | null;
  codigo: string | null; google_event_id: string | null;
};
export type Conexao = { user_id: string; email: string | null; refresh_token: string; calendario: string; ultimo_sync: string | null };

export function eventoDoCompromisso(c: Compromisso) {
  const lembretes = c.lembrete_min == null ? { useDefault: true } : { useDefault: false, overrides: [{ method: "popup", minutes: c.lembrete_min }] };
  let start, end;
  if (c.dia_todo) {
    const ini = dataSP(new Date(c.inicio));
    const fim = c.fim ? dataSP(new Date(c.fim)) : ini;
    start = { date: ini }; end = { date: maisDias(fim < ini ? ini : fim, 1) };
  } else {
    const fim = c.fim && new Date(c.fim) > new Date(c.inicio) ? c.fim : new Date(new Date(c.inicio).getTime() + 3600e3).toISOString();
    start = { dateTime: c.inicio, timeZone: FUSO }; end = { dateTime: fim, timeZone: FUSO };
  }
  return {
    summary: c.titulo, location: c.local || undefined, description: c.observacoes || undefined, start, end, reminders: lembretes,
    extendedProperties: { private: { cf: "compromisso", cf_id: c.id } },
  };
}

export function eventoDaConta(c: Conta) {
  const [nome, emoji] = TIPOS[c.tipo] || TIPOS.outro;
  const titulo = c.pago_em ? `✅ Paga: ${nome}` : `${emoji} Vence: ${nome}`;
  const detalhe = [c.descricao, reais(c.valor)].filter(Boolean).join(" · ");
  return {
    summary: detalhe ? `${titulo} (${detalhe})` : titulo,
    description: [c.codigo && !c.pago_em ? `Código para pagar:\n${c.codigo}` : null, "Minha pasta · Condomínio Fácil"].filter(Boolean).join("\n\n"),
    start: { date: c.vencimento }, end: { date: maisDias(c.vencimento, 1) },
    colorId: c.pago_em ? "10" : "6",
    transparency: "transparent",
    // Dia inteiro: minutos contados a partir da meia-noite → 900 = 9h do dia anterior.
    reminders: c.pago_em ? { useDefault: false, overrides: [] } : { useDefault: false, overrides: [{ method: "popup", minutes: 900 }] },
    extendedProperties: { private: { cf: "conta", cf_id: c.id } },
  };
}

// Cria ou atualiza; se o evento sumiu (ou é de outra conta Google), cria de novo.
async function gravarEvento(token: string, cal: string, idExistente: string | null, evento: unknown) {
  const base = `/calendars/${encodeURIComponent(cal)}/events`;
  if (idExistente) {
    try { return (await google(token, "PATCH", `${base}/${encodeURIComponent(idExistente)}`, evento)).id as string; }
    catch (e) { if (!(e instanceof ErroGoogle) || ![404, 410].includes(e.status)) throw e; }
  }
  return (await google(token, "POST", base, evento)).id as string;
}

export async function apagarEvento(token: string, cal: string, id: string) {
  try { await google(token, "DELETE", `/calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(id)}`); }
  catch (e) { if (!(e instanceof ErroGoogle) || ![404, 410].includes(e.status)) throw e; }
}

// Evento do Google → linha de meus_compromissos.
export function compromissoDoEvento(ev: any) {
  const diaTodo = !!ev.start?.date;
  const inicio = diaTodo ? `${ev.start.date}T00:00:00-03:00` : ev.start.dateTime;
  let fim: string | null = null;
  if (diaTodo) { const ult = maisDias(ev.end?.date || ev.start.date, -1); fim = ult > ev.start.date ? `${ult}T00:00:00-03:00` : null; }
  else fim = ev.end?.dateTime || null;
  const lembrete = ev.reminders?.useDefault ? 30 : (ev.reminders?.overrides?.[0]?.minutes ?? null);
  return {
    titulo: (ev.summary || "(sem título)").slice(0, 300), inicio, fim, dia_todo: diaTodo, local: ev.location || null,
    observacoes: ev.description ? String(ev.description).slice(0, 4000) : null, lembrete_min: lembrete,
  };
}

// ---------------------------------------------------------------- sincronização
export async function sincronizarUsuario(db: SupabaseClient, con: Conexao) {
  const inicioSync = new Date();
  const token = await tokenDeAcesso(con.refresh_token);
  const cal = con.calendario || "primary";
  let enviados = 0, recebidos = 0;

  // 1) App → Google: compromissos
  const { data: comps } = await db.from("meus_compromissos").select("*").eq("user_id", con.user_id).eq("pendente_google", true).limit(300);
  for (const c of (comps || []) as Compromisso[]) {
    const gid = await gravarEvento(token, cal, c.google_event_id, eventoDoCompromisso(c));
    // Só desmarca se ninguém mexeu no meio do caminho.
    await db.from("meus_compromissos").update({ google_event_id: gid, pendente_google: false }).eq("id", c.id).eq("atualizado_em", c.atualizado_em);
    enviados++;
  }

  // 2) App → Google: vencimentos das contas (dos últimos 60 dias em diante)
  const { data: contas } = await db.from("minhas_contas").select("*").eq("user_id", con.user_id).eq("pendente_google", true)
    .gte("vencimento", maisDias(dataSP(new Date()), -60)).limit(300);
  for (const c of (contas || []) as Conta[]) {
    const gid = await gravarEvento(token, cal, c.google_event_id, eventoDaConta(c));
    await db.from("minhas_contas").update({ google_event_id: gid, pendente_google: false }).eq("id", c.id);
    enviados++;
  }

  // 3) Google → App: tudo que mudou desde a última vez, de 30 dias atrás até 1 ano à frente
  const agora = Date.now();
  const params = new URLSearchParams({
    singleEvents: "true", showDeleted: "true", maxResults: "250",
    timeMin: new Date(agora - 30 * 864e5).toISOString(), timeMax: new Date(agora + 365 * 864e5).toISOString(),
  });
  if (con.ultimo_sync) params.set("updatedMin", new Date(new Date(con.ultimo_sync).getTime() - 5 * 60e3).toISOString());

  const { data: locais } = await db.from("meus_compromissos").select("id, google_event_id, pendente_google").eq("user_id", con.user_id).not("google_event_id", "is", null);
  const porGid = new Map((locais || []).map((l: any) => [l.google_event_id, l]));

  let pagina: string | undefined;
  do {
    if (pagina) params.set("pageToken", pagina);
    const r = await google(token, "GET", `/calendars/${encodeURIComponent(cal)}/events?${params}`);
    for (const ev of r.items || []) {
      const priv = ev.extendedProperties?.private || {};
      const local: any = porGid.get(ev.id);

      if (priv.cf === "conta") {
        // Apagou no Google o lembrete da conta: o app para de recriar (até a conta mudar).
        if (ev.status === "cancelled") await db.from("minhas_contas").update({ google_event_id: null, pendente_google: false }).eq("user_id", con.user_id).eq("google_event_id", ev.id);
        continue;
      }
      if (ev.status === "cancelled") {
        if (local) { await db.from("meus_compromissos").delete().eq("id", local.id); recebidos++; }
        continue;
      }
      if (!ev.start) continue;
      if (local?.pendente_google) continue; // mudança do app ainda não enviada: vale a do app
      if (!local && priv.cf === "compromisso" && priv.cf_id) {
        // Criado pelo app e já apagado no app: some do Google também.
        const { data: existe } = await db.from("meus_compromissos").select("id").eq("id", priv.cf_id).maybeSingle();
        if (!existe) { await apagarEvento(token, cal, ev.id); continue; }
      }
      const linha = compromissoDoEvento(ev);
      if (local) await db.from("meus_compromissos").update({ ...linha, pendente_google: false }).eq("id", local.id);
      else if (priv.cf_id) await db.from("meus_compromissos").update({ ...linha, google_event_id: ev.id, pendente_google: false }).eq("id", priv.cf_id).eq("user_id", con.user_id);
      else await db.from("meus_compromissos").insert({ ...linha, user_id: con.user_id, origem: "google", google_event_id: ev.id, pendente_google: false });
      recebidos++;
    }
    pagina = r.nextPageToken;
  } while (pagina);

  await db.from("google_conexoes").update({ ultimo_sync: inicioSync.toISOString(), erro: null }).eq("user_id", con.user_id);
  return { enviados, recebidos };
}

export async function sincronizarComErro(db: SupabaseClient, con: Conexao) {
  try { return await sincronizarUsuario(db, con); }
  catch (e) {
    await db.from("google_conexoes").update({ erro: (e as Error).message.slice(0, 300) }).eq("user_id", con.user_id);
    throw e;
  }
}

