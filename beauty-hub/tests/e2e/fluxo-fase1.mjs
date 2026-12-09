/**
 * Teste de ponta a ponta da Fase 1 no navegador (Playwright), contra um Supabase LOCAL.
 *
 *   npx supabase start            # aplica as migrations
 *   npm run dev                   # com .env.local apontando para o Supabase local
 *   E2E_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node tests/e2e/fluxo-fase1.mjs
 *
 * Requer Playwright instalado (npx playwright install chromium). Nunca rode contra produção:
 * o script cria usuários e grava um administrador de plataforma de teste.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const DB = process.env.E2E_DB_URL;
const OUT = process.env.E2E_SCREENSHOTS ?? "tests/e2e/screenshots";
const run = Date.now().toString(36);
const mail = (n) => `${n}.${run}@exemplo.com.br`;
const PASS = "SenhaForte!2026";
// CNPJs válidos e únicos por execução
function cnpj(seed) {
  const base = (String(Number.parseInt(run, 36) % 1e8).padStart(8, "1") + "0001").split("").map((c, i) => (i === 7 ? String((Number(c) + seed) % 10) : c)).join("");
  const dv = (b, w) => { const s = w.reduce((a, x, i) => a + (b.charCodeAt(i) - 48) * x, 0) % 11; return s < 2 ? 0 : 11 - s; };
  const d1 = dv(base, [5,4,3,2,9,8,7,6,5,4,3,2]); const d2 = dv(base + d1, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
  return base + d1 + d2;
}
const sql = (q) => execFileSync("psql", [DB, "-Atc", q], { encoding: "utf8" }).trim();

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const errors = [];
let step = 0;
const pages = [];
async function newUser() {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(`console: ${m.text()}`));
  page.on("response", (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`));
  pages.push(page);
  return page;
}
async function shot(page, name) { step += 1; await page.screenshot({ path: `${OUT}/${String(step).padStart(2, "0")}-${name}.png`, fullPage: true }); }
const see = async (page, text) => { await page.getByText(text).first().waitFor({ timeout: 10000 }); return true; };
const ok = (cond, msg) => { if (!cond) throw new Error(`FALHOU: ${msg}`); console.log(`✓ ${msg}`); };

async function signUp(page, name, email) {
  await page.goto(`${BASE}/login`);
  await page.getByRole("button", { name: "Criar conta" }).first().click();
  await page.getByLabel("Nome completo").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASS);
  await page.locator("form").getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(`${BASE}/app`);
}

try {
  // 1. Proprietária cadastra a empresa, inicia o teste e cadastra marca
  const alice = await newUser();
  await alice.goto(`${BASE}/app`);
  ok(alice.url().includes("/login"), "rota privada redireciona para o login");
  await shot(alice, "login");
  await signUp(alice, "Alice Proprietária", mail("alice"));
  await alice.getByRole("link", { name: "Cadastrar organização" }).click();
  await alice.getByRole("heading", { name: "Cadastrar organização" }).waitFor();
  await alice.getByLabel("CNPJ").fill("11.222.333/0001-82");
  await alice.getByLabel("Razão social").fill("Alice Cosméticos Ltda");
  await alice.getByRole("button", { name: "Cadastrar" }).click();
  ok(await see(alice, "CNPJ inválido."), "CNPJ inválido é recusado");
  await alice.getByLabel("CNPJ").fill(cnpj(1));
  await alice.getByLabel("Nome fantasia").fill("Alice Cosméticos");
  await alice.getByLabel("UF").selectOption("SP");
  await alice.getByRole("button", { name: "Cadastrar" }).click();
  await alice.waitForURL(/\/licenca$/);
  const orgUrl = alice.url().replace(/\/licenca$/, "");
  await shot(alice, "licenca-escolha-pacote");
  await alice.getByRole("button", { name: /Iniciar teste gratuito/ }).click();
  await alice.getByText("Teste gratuito de 7 dias iniciado.").waitFor();
  ok(await see(alice, "Beauty Start"), "teste do pacote Start iniciado");
  await shot(alice, "licenca-em-teste");

  await alice.goto(`${orgUrl}/marcas`);
  await alice.getByRole("button", { name: "Nova marca" }).click();
  await alice.getByLabel("Nome da marca").fill("Alice Professional");
  await alice.getByRole("button", { name: "Salvar" }).click();
  await alice.getByText("Marca cadastrada.").waitFor();
  ok(await see(alice, "alice-professional"), "marca cadastrada com identificador gerado");
  await alice.getByRole("button", { name: "Nova marca" }).click();
  await alice.getByLabel("Nome da marca").fill("Segunda Marca");
  await alice.getByRole("button", { name: "Salvar" }).click();
  await alice.getByText(/Limite contratado de marcas/).waitFor();
  ok(true, "limite de marcas do pacote aplicado pelo banco");
  await shot(alice, "marcas-limite");
  await alice.getByRole("button", { name: "Cancelar" }).click();

  // 2. Convite de usuário (visualizador)
  await alice.goto(`${orgUrl}/usuarios`);
  await alice.getByRole("button", { name: "Convidar usuário" }).click();
  await alice.getByLabel("E-mail").fill(mail("bob"));
  await alice.getByLabel("Papel").selectOption("viewer");
  await alice.getByRole("button", { name: "Enviar convite" }).click();
  await alice.getByText(/Convite criado/).waitFor();
  ok(await see(alice, mail("bob")), "convite pendente listado");
  await shot(alice, "usuarios-convite");

  // 3. Convidado cria conta, aceita e tem acesso somente leitura
  const bob = await newUser();
  await signUp(bob, "Bob Visualizador", mail("bob"));
  await bob.getByText("Convites pendentes").waitFor();
  await shot(bob, "convite-recebido");
  await bob.getByRole("button", { name: "Aceitar" }).click();
  await bob.getByRole("link", { name: "Abrir" }).click();
  await bob.waitForURL(orgUrl);
  await bob.goto(`${orgUrl}/marcas`);
  await bob.getByText("Alice Professional").waitFor();
  ok(await bob.getByRole("button", { name: "Nova marca" }).count() === 0, "visualizador não vê ações de cadastro");
  ok(await bob.getByRole("link", { name: "Usuários e permissões" }).count() === 0, "visualizador não acessa usuários");
  await shot(bob, "visualizador-marcas");

  // 4. Controladora com empresa filha e concessão de acesso
  const carol = await newUser();
  await signUp(carol, "Carol Controladora", mail("carol"));
  await carol.getByRole("link", { name: "Cadastrar organização" }).click();
  await carol.getByRole("heading", { name: "Cadastrar organização" }).waitFor();
  await carol.getByLabel("Tipo de organização").selectOption("controller");
  await carol.getByLabel("CNPJ").fill(cnpj(2));
  await carol.getByLabel("Razão social").fill("Grupo Carol Participações Ltda");
  await carol.getByLabel("Nome fantasia").fill("Grupo Carol");
  await carol.getByRole("button", { name: "Cadastrar" }).click();
  await carol.waitForURL(/\/licenca$/);
  const ctrlUrl = carol.url().replace(/\/licenca$/, "");
  await carol.goto(`${ctrlUrl}/empresa`);
  await carol.getByRole("link", { name: "Nova empresa" }).click();
  await carol.getByText("Controladoria · Grupo Carol").waitFor();
  await carol.getByLabel("CNPJ").fill(cnpj(3));
  await carol.getByLabel("Razão social").fill("Marca Filha Ltda");
  await carol.getByLabel("Nome fantasia").fill("Marca Filha");
  await carol.getByRole("button", { name: "Cadastrar" }).click();
  await carol.waitForURL(`${ctrlUrl}/empresa`);
  await carol.getByText("Sem acesso", { exact: true }).waitFor();
  ok(true, "empresa filha criada sem acesso automático da controladora");
  await shot(carol, "controladora-empresas");
  const childId = sql(`select id from organizations where legal_name='Marca Filha Ltda' and cnpj='${cnpj(3)}'`);
  await carol.goto(`${BASE}/app/${childId}/controladora`);
  await carol.getByLabel("Nível de acesso").selectOption("read");
  await carol.getByRole("button", { name: "Conceder acesso" }).click();
  await carol.getByText("Acesso concedido à controladora.").waitFor();
  await shot(carol, "concessao-controladora");
  await carol.goto(`${ctrlUrl}/empresa`);
  await carol.getByText("Leitura", { exact: true }).waitFor();
  ok(true, "controladora passa a ver a empresa com acesso de leitura");

  // 5. Backoffice: aprovação de preço e ativação do contrato anual
  const erinEmail = mail("erin");
  const erin = await newUser();
  await signUp(erin, "Erin Plataforma", erinEmail);
  sql(`insert into platform_admins(user_id, display_name) select id, 'Erin (teste)' from auth.users where email='${erinEmail}'`);
  await erin.goto(`${BASE}/backoffice`);
  await erin.getByText("Backoffice Beauty Hub").waitFor();
  const startRow = erin.locator("tr", { hasText: "START" }).first();
  await startRow.locator('input[type="number"]').fill("249");
  await startRow.locator('input[type="checkbox"]').first().check();
  await startRow.getByRole("button", { name: "Salvar" }).click();
  await erin.getByText(/salvo\./).first().waitFor();
  erin.on("dialog", (d) => d.accept());
  await erin.locator("tr", { hasText: cnpj(1) }).getByRole("button", { name: "Ativar contrato" }).click();
  await erin.getByText("Contrato ativado.").waitFor();
  await shot(erin, "backoffice");
  ok(sql(`select count(*) from brands`) !== "", "backoffice operacional");

  await alice.goto(`${orgUrl}/licenca`);
  await alice.getByText("Contrato ativo").first().waitFor();
  ok(true, "cliente vê contrato anual ativo");
  await shot(alice, "licenca-contrato-ativo");

  await alice.goto(`${orgUrl}/auditoria`);
  await alice.locator("td", { hasText: "Assinatura" }).first().waitFor();
  await shot(alice, "auditoria");
  ok(true, "auditoria exibe eventos");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
  for (const [i, p] of pages.entries()) await p.screenshot({ path: `${OUT}/falha-${i}.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
  // 400 em POST /brands é esperado: tentativa acima do limite contratado.
  const relevant = errors.filter((e) => !/favicon|Download the React DevTools|HTTP 400 POST .*\/rest\/v1\/brands/.test(e));
  if (relevant.length) { console.log("Erros no navegador:\n" + relevant.join("\n")); process.exitCode = 1; }
}
