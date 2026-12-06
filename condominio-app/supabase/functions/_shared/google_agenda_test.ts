// Testes da sincronização com o Google Agenda, sem rede: banco em memória e Google simulado.
//   deno test supabase/functions/_shared/google_agenda_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";
import { comParametro, compromissoDoEvento, eventoDaConta, eventoDoCompromisso, sincronizarUsuario, voltaSegura, type Conexao } from "./google_agenda.ts";

// ---- banco em memória com o pedaço da API do supabase-js usado pela sincronização
type Linha = Record<string, any>;
function bancoFalso(tabelas: Record<string, Linha[]>) {
  class Q {
    filtros: ((l: Linha) => boolean)[] = []; modo = "select"; patch: Linha = {}; lim = Infinity; um = false;
    constructor(public t: string) { tabelas[t] ??= []; }
    select() { return this; }
    eq(c: string, v: unknown) { this.filtros.push((l) => l[c] === v); return this; }
    gte(c: string, v: string) { this.filtros.push((l) => l[c] >= v); return this; }
    not(c: string, _op: string, _v: null) { this.filtros.push((l) => l[c] != null); return this; }
    limit(n: number) { this.lim = n; return this; }
    maybeSingle() { this.um = true; return this; }
    update(p: Linha) { this.modo = "update"; this.patch = p; return this; }
    delete() { this.modo = "delete"; return this; }
    insert(l: Linha) { tabelas[this.t].push({ id: crypto.randomUUID(), ...l }); return Promise.resolve({ data: null, error: null }); }
    then(ok: (r: unknown) => void) {
      const alvo = tabelas[this.t].filter((l) => this.filtros.every((f) => f(l)));
      if (this.modo === "update") alvo.forEach((l) => Object.assign(l, this.patch));
      if (this.modo === "delete") tabelas[this.t] = tabelas[this.t].filter((l) => !alvo.includes(l));
      const data = this.modo === "select" ? (this.um ? (alvo[0] ?? null) : alvo.slice(0, this.lim)) : null;
      ok({ data, error: null });
    }
  }
  return { from: (t: string) => new Q(t) } as any;
}

// ---- Google Agenda simulado
function googleFalso() {
  const eventos = new Map<string, any>();
  let n = 0;
  const chamadas: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const u = new URL(url); const m = init.method ?? "GET";
    chamadas.push(`${m} ${u.pathname}`);
    if (u.hostname === "oauth2.googleapis.com") return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
    const partes = u.pathname.split("/events");
    const id = partes[1]?.slice(1) ? decodeURIComponent(partes[1].slice(1)) : null;
    const corpo = init.body ? JSON.parse(String(init.body)) : null;
    const r = (s: number, b: unknown) => new Response(s === 204 ? null : JSON.stringify(b), { status: s });
    if (m === "POST") { const ev = { id: `g${++n}`, status: "confirmed", ...corpo }; eventos.set(ev.id, ev); return r(200, ev); }
    if (m === "PATCH") { if (!eventos.has(id!)) return r(404, { error: { message: "Not Found" } }); Object.assign(eventos.get(id!), corpo); return r(200, eventos.get(id!)); }
    if (m === "DELETE") { if (!eventos.has(id!)) return r(410, { error: { message: "Gone" } }); eventos.get(id!).status = "cancelled"; return r(204, null); }
    return r(200, { items: [...eventos.values()] });
  }) as typeof fetch;
  return { eventos, chamadas, criar: (ev: any) => { const e = { id: `nativo${++n}`, status: "confirmed", ...ev }; eventos.set(e.id, e); return e; } };
}

const U = "u1";
const con = (): Conexao => ({ user_id: U, email: "x@gmail.com", refresh_token: "r", calendario: "primary", ultimo_sync: null });
const hoje = new Date().toISOString().slice(0, 10);

Deno.test("app → Google: compromisso e conta viram eventos com lembrete", async () => {
  const g = googleFalso();
  const t: Record<string, Linha[]> = {
    meus_compromissos: [{ id: "c1", user_id: U, titulo: "Dentista", inicio: "2026-12-10T14:00:00-03:00", fim: null, dia_todo: false, local: "Rua A", observacoes: null, lembrete_min: 60, origem: "app", google_event_id: null, pendente_google: true, atualizado_em: "t0" }],
    minhas_contas: [{ id: "k1", user_id: U, tipo: "agua", descricao: "Sabesp", valor: 96.4, vencimento: hoje, pago_em: null, codigo: "123", google_event_id: null, pendente_google: true }],
    google_conexoes: [con()],
  };
  const r = await sincronizarUsuario(bancoFalso(t), con());
  assertEquals(r.enviados, 2);
  const c = t.meus_compromissos[0];
  assert(c.google_event_id && !c.pendente_google, "compromisso marcado como enviado");
  const ev = g.eventos.get(c.google_event_id);
  assertEquals(ev.summary, "Dentista");
  assertEquals(ev.reminders.overrides[0].minutes, 60);
  assertEquals(ev.extendedProperties.private.cf_id, "c1");
  const evConta = g.eventos.get(t.minhas_contas[0].google_event_id);
  assert(evConta.summary.startsWith("💧 Vence: Água"), evConta.summary);
  assertEquals(evConta.start.date, hoje);
  assert(t.google_conexoes[0].ultimo_sync, "registra a sincronização");
  // o evento que acabou de ir não vira compromisso duplicado na volta
  assertEquals(t.meus_compromissos.length, 1);
});

Deno.test("Google → app: evento novo, alteração e exclusão feitos no Google", async () => {
  const g = googleFalso();
  const t: Record<string, Linha[]> = { meus_compromissos: [], minhas_contas: [], google_conexoes: [con()] };
  const db = bancoFalso(t);
  const ev = g.criar({ summary: "Reunião da escola", start: { dateTime: "2026-12-12T19:00:00-03:00" }, end: { dateTime: "2026-12-12T20:00:00-03:00" }, reminders: { useDefault: true } });
  await sincronizarUsuario(db, con());
  assertEquals(t.meus_compromissos.length, 1);
  assertEquals(t.meus_compromissos[0].origem, "google");
  assertEquals(t.meus_compromissos[0].titulo, "Reunião da escola");
  assertEquals(t.meus_compromissos[0].lembrete_min, 30);

  ev.summary = "Reunião da escola (mudou)";
  await sincronizarUsuario(db, con());
  assertEquals(t.meus_compromissos.length, 1);
  assertEquals(t.meus_compromissos[0].titulo, "Reunião da escola (mudou)");

  ev.status = "cancelled";
  await sincronizarUsuario(db, con());
  assertEquals(t.meus_compromissos.length, 0);
});

Deno.test("editar no app vence a versão do Google ainda não enviada; editar no Google atualiza o do app", async () => {
  const g = googleFalso();
  const t: Record<string, Linha[]> = {
    meus_compromissos: [{ id: "c1", user_id: U, titulo: "Pilates", inicio: "2026-12-11T08:00:00-03:00", fim: null, dia_todo: false, local: null, observacoes: null, lembrete_min: 30, origem: "app", google_event_id: null, pendente_google: true, atualizado_em: "t0" }],
    minhas_contas: [], google_conexoes: [con()],
  };
  const db = bancoFalso(t);
  await sincronizarUsuario(db, con());
  const gid = t.meus_compromissos[0].google_event_id;
  // mudou no Google
  g.eventos.get(gid).summary = "Pilates (sala 2)";
  await sincronizarUsuario(db, con());
  assertEquals(t.meus_compromissos[0].titulo, "Pilates (sala 2)");
  // mudou no app (pendente) → vai para o Google
  Object.assign(t.meus_compromissos[0], { titulo: "Pilates às 9h", pendente_google: true, atualizado_em: "t1" });
  await sincronizarUsuario(db, con());
  assertEquals(g.eventos.get(gid).summary, "Pilates às 9h");
  assertEquals(t.meus_compromissos[0].titulo, "Pilates às 9h");
});

Deno.test("evento apagado no Google some do app; evento sumido é recriado ao editar", async () => {
  const g = googleFalso();
  const t: Record<string, Linha[]> = {
    meus_compromissos: [{ id: "c1", user_id: U, titulo: "Vacina do Rex", inicio: "2026-12-20T00:00:00-03:00", fim: null, dia_todo: true, local: null, observacoes: null, lembrete_min: null, origem: "app", google_event_id: "nao-existe", pendente_google: true, atualizado_em: "t0" }],
    minhas_contas: [], google_conexoes: [con()],
  };
  const db = bancoFalso(t);
  await sincronizarUsuario(db, con());
  const gid = t.meus_compromissos[0].google_event_id;
  assert(gid !== "nao-existe", "recriou o evento");
  assertEquals(g.eventos.get(gid).start, { date: "2026-12-20" });
  assertEquals(g.eventos.get(gid).end, { date: "2026-12-21" });
  g.eventos.get(gid).status = "cancelled";
  await sincronizarUsuario(db, con());
  assertEquals(t.meus_compromissos.length, 0);
});

Deno.test("conta paga atualiza o evento: verde e sem lembrete", () => {
  const ev = eventoDaConta({ id: "k", tipo: "luz", descricao: null, valor: 200, vencimento: "2026-12-10", pago_em: "2026-12-08", codigo: "x", google_event_id: null });
  assert(ev.summary.startsWith("✅ Paga: Luz"));
  assertEquals(ev.colorId, "10");
  assertEquals(ev.reminders, { useDefault: false, overrides: [] });
  assert(!ev.description.includes("Código"));
});

Deno.test("conversões de dia inteiro e horário", () => {
  const e = eventoDoCompromisso({ id: "c", user_id: U, titulo: "Viagem", inicio: "2026-12-24T00:00:00-03:00", fim: "2026-12-26T00:00:00-03:00", dia_todo: true, local: null, observacoes: null, lembrete_min: 1440, origem: "app", google_event_id: null, atualizado_em: "" });
  assertEquals(e.start, { date: "2026-12-24" });
  assertEquals(e.end, { date: "2026-12-27" });
  const sem = eventoDoCompromisso({ id: "c", user_id: U, titulo: "x", inicio: "2026-12-24T13:00:00.000Z", fim: null, dia_todo: false, local: null, observacoes: null, lembrete_min: null, origem: "app", google_event_id: null, atualizado_em: "" });
  assertEquals((sem.end as any).dateTime, "2026-12-24T14:00:00.000Z");
  assertEquals(sem.reminders, { useDefault: true });
  const volta = compromissoDoEvento({ start: { date: "2026-12-24" }, end: { date: "2026-12-27" }, reminders: { overrides: [{ minutes: 600 }] } });
  assertEquals(volta.dia_todo, true);
  assertEquals(volta.inicio, "2026-12-24T00:00:00-03:00");
  assertEquals(volta.fim, "2026-12-26T00:00:00-03:00");
  assertEquals(volta.titulo, "(sem título)");
  assertEquals(volta.lembrete_min, 600);
});

Deno.test("retorno só para o endereço do app e parâmetro depois do #", () => {
  Deno.env.set("APP_URL", "https://app.exemplo.com.br");
  assertEquals(voltaSegura("https://app.exemplo.com.br/#/pasta?aba=agenda"), "https://app.exemplo.com.br/#/pasta?aba=agenda");
  assertEquals(voltaSegura("https://malicioso.com/#/x"), "https://app.exemplo.com.br");
  Deno.env.delete("APP_URL");
  assertEquals(voltaSegura("http://malicioso.com/"), null);
  assertEquals(comParametro("https://a.com/#/pasta?aba=agenda", "google", "ok"), "https://a.com/#/pasta?aba=agenda&google=ok");
  assertEquals(comParametro("https://a.com/#/pasta", "google", "ok"), "https://a.com/#/pasta?google=ok");
});
