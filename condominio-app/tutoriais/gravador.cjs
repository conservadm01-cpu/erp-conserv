// Grava os vídeos tutoriais a partir do modo demonstração do app.
// Para cada roteiro: gera a narração (Piper, voz pt-BR), grava a tela com o
// Playwright mostrando cursor, destaque e legenda, e junta tudo com o ffmpeg.
//
// Uso (com o app rodando em modo demonstração):
//   PIPER=/caminho/piper VOZ=/caminho/pt_BR-faber-medium.onnx node tutoriais/gravador.cjs [id ...]
// Veja tutoriais/README.md.

const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const roteiros = require("./roteiros.cjs");

const URL = process.env.URL || "http://localhost:5180/";
const PIPER = process.env.PIPER || "piper";
const VOZ = process.env.VOZ;
const RAIZ = path.resolve(__dirname, "..");
const SAIDA = path.join(RAIZ, "public", "tutoriais");
const INDICE = path.join(RAIZ, "src", "lib", "tutoriais-indice.json");
const TMP = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "tutoriais-"));

const TELAS = {
  desktop: { viewport: { width: 1280, height: 720 }, video: { width: 1280, height: 720 }, escala: 1 },
  celular: { viewport: { width: 412, height: 732 }, video: { width: 412, height: 732 }, escala: 2, celular: true },
};

// ---------- Camada visual injetada na página: cursor, destaque, legenda, vinhetas ----------
const CAMADA = () => {
  const css = `
  #tut-cursor{position:fixed;left:-60px;top:-60px;width:26px;height:26px;z-index:2147483647;pointer-events:none;transition:left .55s cubic-bezier(.4,0,.2,1),top .55s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
  #tut-cursor svg{width:26px;height:26px}
  .tut-clique{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(245,180,0,.45);z-index:2147483646;pointer-events:none;animation:tutclique .5s ease-out forwards}
  @keyframes tutclique{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
  #tut-anel{position:fixed;border:3px solid #f5b400;border-radius:12px;box-shadow:0 0 0 6px rgba(245,180,0,.25);z-index:2147483645;pointer-events:none;opacity:0;transition:all .3s}
  #tut-legenda{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);width:max-content;max-width:min(86vw,1000px);background:rgba(16,32,28,.92);color:#fff;font:600 21px/1.4 system-ui,sans-serif;padding:12px 22px;border-radius:14px;z-index:2147483644;pointer-events:none;text-align:center;opacity:0;transition:opacity .25s}
  #tut-capitulo{position:fixed;left:50%;transform:translateX(-50%);top:10px;background:#f5b400;color:#1d1b0f;font:700 13px/1 system-ui,sans-serif;padding:7px 11px;border-radius:99px;z-index:2147483644;pointer-events:none;opacity:0;transition:opacity .25s;letter-spacing:.02em}
  #tut-vinheta{position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:18px;text-align:center;padding:40px;background:linear-gradient(135deg,#0f5c4d,#10201c);color:#fff;font-family:system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .45s}
  #tut-vinheta.on{opacity:1}
  #tut-vinheta .marca{font:700 15px/1 system-ui;letter-spacing:.14em;text-transform:uppercase;color:#f5b400}
  #tut-vinheta h1{font:800 46px/1.15 system-ui;margin:0;max-width:900px}
  #tut-vinheta p{font:400 22px/1.45 system-ui;margin:0;max-width:820px;color:#cfe0db}
  #tut-vinheta ul{list-style:none;padding:0;margin:6px 0 0;font:500 20px/1.6 system-ui;color:#e8f3f0;text-align:left}
  #tut-vinheta ul li:before{content:"✓ ";color:#f5b400;font-weight:800}
  .tut-celular #tut-legenda{font-size:15px;bottom:84px;padding:9px 14px;max-width:92vw}
  .tut-celular #tut-vinheta h1{font-size:30px}
  .tut-celular #tut-vinheta p{font-size:16px}
  .tut-celular #tut-vinheta ul{font-size:15px}
  .faixa-demo{display:none!important}`;
  const montar = () => {
    if (document.getElementById("tut-cursor")) return;
    const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
    const add = (id, html = "") => { const d = document.createElement("div"); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
    add("tut-cursor", '<svg viewBox="0 0 24 24"><path d="M4 2l16 11-7 1.4L9.5 22z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>');
    add("tut-anel"); add("tut-legenda"); add("tut-capitulo"); add("tut-vinheta");
  };
  window.__tut = {
    montar,
    celular(on) { document.documentElement.classList.toggle("tut-celular", on); },
    cursor(x, y) { montar(); const c = document.getElementById("tut-cursor"); c.style.left = x - 4 + "px"; c.style.top = y - 2 + "px"; },
    clique(x, y) { const d = document.createElement("div"); d.className = "tut-clique"; d.style.left = x + "px"; d.style.top = y + "px"; document.body.appendChild(d); setTimeout(() => d.remove(), 600); },
    anel(r) { montar(); const a = document.getElementById("tut-anel"); if (!r) { a.style.opacity = 0; return; } Object.assign(a.style, { left: r.x - 6 + "px", top: r.y - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px", opacity: 1 }); },
    legenda(t) { montar(); const l = document.getElementById("tut-legenda"); l.textContent = t || ""; l.style.opacity = t ? 1 : 0; },
    capitulo(t) { montar(); const c = document.getElementById("tut-capitulo"); c.textContent = t || ""; c.style.opacity = t ? 1 : 0; },
    vinheta(html) { montar(); const v = document.getElementById("tut-vinheta"); if (html) { v.innerHTML = html; v.classList.add("on"); } else v.classList.remove("on"); },
  };
  document.addEventListener("DOMContentLoaded", montar);
};

// ---------- Narração ----------
const SECO = !!process.env.SECO; // SECO=1 só testa os passos, sem narrar nem gravar
function narrar(texto, arquivo) {
  if (SECO) return 0.2;
  execFileSync(PIPER, ["-m", VOZ, "-f", arquivo, "--length_scale", process.env.VELOCIDADE || "1.02", "--sentence_silence", "0.25"], { input: texto, stdio: ["pipe", "ignore", "ignore"] });
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arquivo]).toString().trim());
}

// ---------- Ferramentas usadas pelos roteiros ----------
function ferramentas(p, tela) {
  const esperar = (ms) => p.waitForTimeout(ms);
  async function centro(loc) {
    await loc.first().scrollIntoViewIfNeeded().catch(() => {});
    await esperar(150);
    let b = await loc.first().boundingBox();
    if (!b) b = await loc.first().locator("xpath=..").boundingBox().catch(() => null); // ex.: input de arquivo escondido dentro do rótulo
    if (!b) throw new Error("Elemento não encontrado na tela: " + loc);
    return { b, x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
  const t = {
    p, esperar, tela,
    modal: () => p.locator(".modal").last(),
    async apontar(loc, { anel = true, pausa = 450 } = {}) {
      const { b, x, y } = await centro(loc);
      await p.evaluate(([x, y]) => window.__tut.cursor(x, y), [x, y]);
      await esperar(600);
      if (anel) await p.evaluate((r) => window.__tut.anel(r), b);
      await esperar(pausa);
      return { x, y };
    },
    async soltar() { await p.evaluate(() => window.__tut.anel(null)); },
    async clicar(loc, opcoes = {}) {
      const { x, y } = await t.apontar(loc, opcoes);
      await p.evaluate(([x, y]) => window.__tut.clique(x, y), [x, y]);
      await t.soltar();
      await loc.first().click();
      await esperar(opcoes.depois ?? 650);
    },
    async digitar(loc, texto, { limpar = true } = {}) {
      await t.apontar(loc, { pausa: 200 });
      await loc.first().click();
      if (limpar) await loc.first().fill("");
      await loc.first().pressSequentially(texto, { delay: tela.celular ? 45 : 38 });
      await t.soltar();
      await esperar(300);
    },
    async preencher(loc, valor) {
      await t.apontar(loc, { pausa: 250 });
      await loc.first().fill(valor);
      await t.soltar();
      await esperar(400);
    },
    async escolher(loc, valor) {
      await t.apontar(loc, { pausa: 300 });
      await loc.first().selectOption(valor);
      await t.soltar();
      await esperar(500);
    },
    async marcar(loc) { await t.clicar(loc, { depois: 350 }); },
    async ir(hash) { await p.evaluate((h) => { location.hash = h; }, hash); await esperar(900); },
    async menu(nome) {
      if (tela.celular) {
        await t.clicar(p.locator(".barra-inferior button", { hasText: "Menu" }));
        await t.clicar(p.locator(".lateral nav button", { hasText: nome }));
      } else await t.clicar(p.locator(".lateral nav button", { hasText: nome }));
    },
    async rolar(px) { await p.mouse.wheel(0, px); await esperar(700); },
    async aba(nome) { await t.clicar(p.getByRole("tab", { name: nome })); },
    async botao(nome, dentro) { await t.clicar((dentro || p).getByRole("button", { name: nome, exact: true })); },
    async entrar(conta) { await t.clicar(p.getByRole("button", { name: conta, exact: true }), { depois: 1300 }); },
    async sair() { await t.clicar(p.locator("[aria-label=Sair]").first(), { depois: 900 }); },
  };
  return t;
}

// ---------- Prepara o estado inicial (sem gravar) ----------
async function prepararEstado(navegador, r, tela) {
  const ctx = await navegador.newContext({ viewport: tela.viewport });
  const p = await ctx.newPage();
  await p.goto(URL);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForTimeout(700);
  if (r.preparar) await r.preparar(p);
  if (r.conta) { await p.getByRole("button", { name: r.conta, exact: true }).click(); await p.waitForTimeout(1300); }
  await p.evaluate((h) => { location.hash = h || ""; }, r.inicio || "");
  const estado = await ctx.storageState();
  await ctx.close();
  return estado;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function gravar(navegador, r, numero) {
  const tela = TELAS[r.tela || "desktop"];
  const pasta = path.join(TMP, r.id);
  fs.mkdirSync(pasta, { recursive: true });

  // 1) narração de cada trecho
  const trechos = [{ fala: r.abertura, vinheta: "abertura" }, ...r.passos, { fala: r.encerramento, vinheta: "fim" }];
  trechos.forEach((x, i) => { x.audio = path.join(pasta, `f${i}.wav`); x.dur = narrar(x.fala, x.audio); });

  // 2) gravação da tela
  const estado = await prepararEstado(navegador, r, tela);
  const ctx = await navegador.newContext({
    viewport: tela.viewport, deviceScaleFactor: tela.escala, isMobile: !!tela.celular, hasTouch: false,
    storageState: estado, ...(SECO ? {} : { recordVideo: { dir: pasta, size: tela.video } }),
  });
  await ctx.addInitScript(CAMADA);
  const p = await ctx.newPage();
  p.setDefaultTimeout(10000);
  const criadaEm = Date.now();
  p.on("pageerror", (e) => console.warn(`  [${r.id}] erro na página: ${e.message}`));
  await p.goto(URL + (r.inicio ? `#${r.inicio}` : ""));
  await p.waitForTimeout(1500);
  await p.evaluate((c) => { window.__tut.montar(); window.__tut.celular(c); }, !!tela.celular);
  const t = ferramentas(p, tela);

  const vinhetaAbertura = `<span class="marca">Condomínio Fácil · Tutorial ${numero}</span><h1>${esc(r.titulo)}</h1><p>${esc(r.descricao)}</p>`;
  const vinhetaFim = `<span class="marca">Pronto!</span><h1>${esc(r.resumoTitulo || "Agora é com você")}</h1><ul>${(r.resumo || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  await p.evaluate((h) => window.__tut.vinheta(h), vinhetaAbertura);
  await p.waitForTimeout(500);
  const inicio = Date.now();
  const capitulos = [];

  for (const [i, x] of trechos.entries()) {
    const comeco = Date.now();
    x.offset = (comeco - inicio) / 1000;
    if (x.vinheta === "fim") {
      await p.evaluate(() => { window.__tut.legenda(""); window.__tut.capitulo(""); });
      await p.evaluate((h) => window.__tut.vinheta(h), vinhetaFim);
    } else if (x.vinheta !== "abertura") {
      if (i === 1) { await p.evaluate(() => window.__tut.vinheta(null)); await p.waitForTimeout(450); x.offset = (Date.now() - inicio) / 1000; }
      if (x.capitulo) { capitulos.push({ t: Math.round(x.offset), titulo: x.capitulo }); await p.evaluate((c) => window.__tut.capitulo(c), x.capitulo); }
      await p.evaluate((f) => window.__tut.legenda(f), x.legenda || x.fala);
    }
    if (x.acao) {
      try { await x.acao(t); } catch (e) { console.error(`  [${r.id}] passo ${i} falhou: ${e.message.split("\n")[0]}`); throw e; }
    }
    const resta = x.dur * 1000 + 450 - (Date.now() - (inicio + x.offset * 1000));
    if (resta > 0) await p.waitForTimeout(resta);
  }
  if (SECO) { await ctx.close(); return null; }
  await p.waitForTimeout(1200);
  const total = (Date.now() - inicio) / 1000;
  const video = await p.video().path();
  await ctx.close();

  // 3) montagem: corta o começo, mistura as falas nos tempos certos e codifica em MP4
  const corte = (inicio - criadaEm) / 1000;
  fs.mkdirSync(SAIDA, { recursive: true });
  const mp4 = path.join(SAIDA, `${r.id}.mp4`);
  const args = ["-y", "-v", "error", "-ss", corte.toFixed(2), "-i", video];
  trechos.forEach((x) => args.push("-i", x.audio));
  const filtros = trechos.map((x, i) => `[${i + 1}:a]adelay=${Math.round(x.offset * 1000)}:all=1[a${i}]`).join(";");
  const mix = `${trechos.map((_, i) => `[a${i}]`).join("")}amix=inputs=${trechos.length}:normalize=0,apad,aresample=44100,loudnorm=I=-16:TP=-1.5:LRA=11[aud]`;
  const escala = tela.celular ? "scale=720:-2" : "scale=1280:-2";
  args.push("-filter_complex", `${filtros};${mix};[0:v]${escala},fps=25,format=yuv420p[v]`,
    "-map", "[v]", "-map", "[aud]", "-t", total.toFixed(2),
    "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-tune", "stillimage", "-c:a", "aac", "-profile:a", "aac_low", "-ar", "44100", "-ac", "2", "-b:a", "128k",
    "-movflags", "+faststart", mp4);
  execFileSync("ffmpeg", args);
  // capa: um quadro do meio do vídeo (mostra o app, não a vinheta)
  execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", (total * 0.4).toFixed(1), "-i", mp4, "-frames:v", "1", "-vf", tela.celular ? "scale=360:-2" : "scale=640:-2", "-q:v", "4", path.join(SAIDA, `${r.id}.jpg`)]);

  // legendas (WebVTT) para acessibilidade
  const hms = (s) => new Date(s * 1000).toISOString().slice(11, 23);
  const vtt = ["WEBVTT", ""];
  trechos.forEach((x, i) => {
    const fim = i + 1 < trechos.length ? trechos[i + 1].offset : total;
    vtt.push(`${hms(x.offset)} --> ${hms(Math.min(fim, x.offset + x.dur + 0.4))}`, x.legenda || x.fala, "");
  });
  fs.writeFileSync(path.join(SAIDA, `${r.id}.vtt`), vtt.join("\n"));

  return { id: r.id, titulo: r.titulo, descricao: r.descricao, grupo: r.grupo, papeis: r.papeis, tela: r.tela || "desktop", duracao: Math.round(total), capitulos };
}

(async () => {
  if (!VOZ && !SECO) { console.error("Defina VOZ com o caminho do modelo de voz do Piper (veja tutoriais/README.md)."); process.exit(1); }
  const pedidos = process.argv.slice(2);
  const navegador = await chromium.launch();
  const indice = fs.existsSync(INDICE) ? JSON.parse(fs.readFileSync(INDICE, "utf8")) : [];
  for (const [i, r] of roteiros.entries()) {
    if (pedidos.length && !pedidos.includes(r.id)) continue;
    process.stdout.write(`Gravando ${i + 1}. ${r.titulo}… `);
    if (SECO) { try { await gravar(navegador, r, i + 1); console.log("ok"); } catch { console.log("FALHOU"); } continue; }
    const item = await gravar(navegador, r, i + 1);
    const k = indice.findIndex((x) => x.id === r.id);
    if (k >= 0) indice[k] = item; else indice.push(item);
    console.log(`${item.duracao}s`);
  }
  await navegador.close();
  if (SECO) return;
  const ordem = roteiros.map((r) => r.id);
  indice.sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));
  fs.writeFileSync(INDICE, JSON.stringify(indice.filter((x) => ordem.includes(x.id)), null, 2) + "\n");
  fs.rmSync(TMP, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
