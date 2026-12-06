import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Lock, Plus, CheckCircle2, FileText, Paperclip, Pencil, Trash2, ChevronLeft, ChevronRight, Receipt, AlertTriangle, Undo2, ExternalLink,
  CalendarDays, CalendarPlus, RefreshCw, Unlink, MapPin, Bell,
} from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { dataISO, fmtMoeda } from "../lib/util.js";
import { Abas, Botao, BotaoCopiar, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, confirmar, useAcao, useAviso } from "../components/ui.jsx";

export const TIPOS_CONTA = {
  condominio: ["Condomínio", "🏢"], agua: ["Água", "💧"], luz: ["Luz", "💡"], gas: ["Gás", "🔥"], internet: ["Internet", "📶"],
  celular: ["Celular / TV", "📱"], iptu: ["IPTU", "🏛️"], aluguel: ["Aluguel", "🔑"], seguro: ["Seguro", "🛡️"], outro: ["Outra conta", "🧾"],
};
export const CATEGORIAS_DOC = {
  planta: ["Planta do imóvel", "📐"], escritura: ["Escritura / matrícula", "📜"], contrato: ["Contratos", "✍️"], pessoal: ["Documentos pessoais", "🪪"],
  veiculo: ["Veículo", "🚗"], garantia: ["Garantias e notas", "🧾"], manual: ["Manuais", "📘"], seguro: ["Seguros", "🛡️"], saude: ["Saúde", "🩺"],
  pet: ["Pet", "🐾"], outro: ["Outros", "📁"],
};

// Datas "AAAA-MM-DD" tratadas como dia local (sem o deslocamento de fuso do new Date("AAAA-MM-DD")).
const diaLocal = (iso) => { const [a, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(a, m - 1, d); };
export const fmtDia = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
export const diasPara = (iso) => Math.round((diaLocal(iso) - diaLocal(dataISO(new Date()))) / 864e5);
const somarMes = (iso, n) => {
  const d = diaLocal(iso); const dia = d.getDate();
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  x.setDate(Math.min(dia, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
  return dataISO(x);
};
const nomeMes = (ano, mes) => { const t = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(ano, mes, 1)); return t[0].toUpperCase() + t.slice(1); };

export function situacaoConta(c) {
  if (c.pago_em) return { cor: "verde", texto: `Paga em ${fmtDia(c.pago_em)}`, ordem: 3 };
  const n = diasPara(c.vencimento);
  if (n < 0) return { cor: "vermelho", texto: `Vencida há ${-n} dia${n === -1 ? "" : "s"}`, ordem: 0 };
  if (n === 0) return { cor: "vermelho", texto: "Vence hoje", ordem: 1 };
  if (n <= 5) return { cor: "amarelo", texto: `Vence em ${n} dia${n === 1 ? "" : "s"}`, ordem: 1 };
  return { cor: "azul", texto: `Vence em ${n} dias`, ordem: 2 };
}

async function abrirArquivo(ref, avisar) {
  // Abre a aba já no clique (senão o navegador bloqueia) e depois põe o endereço assinado.
  const aba = window.open("", "_blank");
  try {
    const url = await backend.urlArquivo(ref);
    if (aba) aba.location.href = url; else window.location.href = url;
  } catch (e) {
    aba?.close();
    avisar(e);
  }
}

// Ligação com o Google Agenda: estado da conexão e sincronização em segundo plano.
function useGoogle(aoSincronizar) {
  const [g, setG] = useState({ configurado: false, conexao: null, carregado: false });
  const [sincronizando, setSinc] = useState(false);
  const avisar = useAviso();
  const conectado = !!g.conexao;
  const ref = useRef(aoSincronizar); ref.current = aoSincronizar;

  const carregar = useCallback(async () => {
    try { const r = await backend.funcao("google-agenda", { acao: "status" }); setG({ ...r, carregado: true }); return r; }
    catch { setG({ configurado: false, conexao: null, carregado: true }); return null; }
  }, []);
  const sincronizar = useCallback(async (silencioso = true) => {
    setSinc(true);
    try {
      const r = await backend.funcao("google-agenda", { acao: "sincronizar" });
      if (!silencioso) avisar(`Agenda sincronizada com o Google${r?.recebidos ? ` (${r.recebidos} novidade${r.recebidos > 1 ? "s" : ""})` : ""}.`);
    } catch (e) { if (!silencioso) avisar(e); }
    finally { setSinc(false); await carregar(); ref.current?.(); }
  }, [avisar, carregar]);

  useEffect(() => {
    // Volta da tela do Google: avisa e limpa o parâmetro da URL.
    const m = window.location.hash.match(/[?&]google=(ok|cancelado|erro)/);
    if (m) {
      avisar(m[1] === "ok" ? "Google Agenda conectado! Seus compromissos e vencimentos já estão lá." : m[1] === "cancelado" ? "Conexão com o Google cancelada." : "Não foi possível conectar ao Google. Tente de novo.");
      window.history.replaceState(null, "", window.location.hash.replace(/[?&]google=[a-z]+/, ""));
    }
    carregar().then((r) => { if (r?.conexao) sincronizar(true); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const conectar = async () => {
    try {
      const volta = `${window.location.origin}${window.location.pathname}#/pasta?aba=agenda`;
      const r = await backend.funcao("google-agenda", { acao: "iniciar", volta });
      if (r?.url) window.location.href = r.url;
      else { await carregar(); ref.current?.(); avisar("Google Agenda conectado (simulação do modo demonstração)."); }
    } catch (e) { avisar(e); }
  };
  const desconectar = () => confirmar("Desconectar o Google Agenda? Os eventos que já estão no Google continuam lá, mas deixam de ser atualizados.").then(async (ok) => {
    if (!ok) return;
    try { await backend.funcao("google-agenda", { acao: "desconectar" }); await carregar(); ref.current?.(); avisar("Google Agenda desconectado."); }
    catch (e) { avisar(e); }
  });
  // Depois de mudar algo no app: manda para o Google sem travar a tela.
  const aposMudar = () => { ref.current?.(); if (conectado) sincronizar(true); };
  // Excluir: se o item está no Google, a função apaga lá e aqui.
  const remover = async (tabela, item) => {
    if (conectado && item.google_event_id) await backend.funcao("google-agenda", { acao: "apagar", tabela, id: item.id });
    else await backend.remover(tabela, item.id);
  };
  return { ...g, conectado, sincronizando, carregar, sincronizar, conectar, desconectar, aposMudar, remover };
}

export default function MinhaPasta() {
  const [aba, setAba] = useState(() => { const m = window.location.hash.match(/aba=(contas|agenda|documentos)/); return m ? m[1] : "contas"; });
  const { usuario } = useApp();
  const [contas, carregandoC, recarregarC] = useLista("minhas_contas", { where: [["user_id", "eq", usuario.id]], order: ["vencimento", "asc"] });
  const [docs, carregandoD, recarregarD] = useLista("meus_documentos", { where: [["user_id", "eq", usuario.id]], order: ["criado_em", "desc"] });
  const [comps, carregandoA, recarregarA] = useLista("meus_compromissos", { where: [["user_id", "eq", usuario.id]], order: ["inicio", "asc"] });
  const google = useGoogle(() => { recarregarC(); recarregarA(); });
  const pendentes = contas.filter((c) => !c.pago_em && diasPara(c.vencimento) <= 5).length;
  const docsVencendo = docs.filter((d) => d.validade && diasPara(d.validade) <= 30).length;
  const hojeIni = new Date(); hojeIni.setHours(0, 0, 0, 0);
  const amanhaFim = new Date(hojeIni.getTime() + 2 * 864e5);
  const proximos = comps.filter((c) => new Date(c.inicio) >= hojeIni && new Date(c.inicio) < amanhaFim).length;

  return (
    <div className="pagina">
      <Cabecalho titulo="Minha pasta" sub="Suas contas, compromissos e documentos importantes, sempre à mão." />
      <div className="alerta alerta-info pasta-privada">
        <Lock size={16} />
        <span><strong>Só você vê esta pasta.</strong> Nem o síndico, nem a administradora, nem os vizinhos têm acesso às suas contas, à sua agenda e aos seus documentos.</span>
      </div>
      <Abas abas={[["contas", "Contas da casa", pendentes], ["agenda", "Agenda", proximos], ["documentos", "Documentos", docsVencendo]]} ativa={aba} aoMudar={setAba} />
      {aba === "contas" && (carregandoC ? <Carregando /> : <Contas contas={contas} google={google} />)}
      {aba === "agenda" && (carregandoA || carregandoC ? <Carregando /> : <Agenda comps={comps} contas={contas} google={google} irContas={() => setAba("contas")} />)}
      {aba === "documentos" && (carregandoD ? <Carregando /> : <Documentos docs={docs} recarregar={recarregarD} />)}
    </div>
  );
}

// ------------------------------------------------------------------ Contas
const ACEITA = "application/pdf,image/*";

// Botão de anexo: sem arquivo → "Anexar …" (abre câmera/arquivos); com arquivo → abrir + trocar.
function Anexo({ arquivo, rotulo, aoEscolher }) {
  const avisar = useAviso();
  const escolher = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) aoEscolher(f); };
  if (!arquivo) {
    return (
      <label className="btn btn-anexar">
        <Paperclip size={16} /><span>Anexar {rotulo.toLowerCase()}</span>
        <input type="file" accept={ACEITA} hidden onChange={escolher} />
      </label>
    );
  }
  return (
    <span className="pasta-anexo">
      <button className="btn btn-secundario" onClick={() => abrirArquivo(arquivo, avisar)} title={`Ver ${rotulo.toLowerCase()}`}><FileText size={16} /><span>{rotulo}</span></button>
      <label className="btn btn-fantasma" title={`Trocar ${rotulo.toLowerCase()}`} aria-label={`Trocar ${rotulo.toLowerCase()}`}>
        <RefreshCw size={14} />
        <input type="file" accept={ACEITA} hidden onChange={escolher} />
      </label>
    </span>
  );
}

function Contas({ contas, google }) {
  const recarregar = google.aposMudar;
  const { usuario } = useApp();
  const [modo, setModo] = useState("mes");
  const hoje = new Date();
  const [mes, setMes] = useState({ a: hoje.getFullYear(), m: hoje.getMonth() });
  const [editar, setEditar] = useState(null);
  const [pagar, setPagar] = useState(null);
  const [rodar] = useAcao();
  const avisar = useAviso();

  const prefixo = `${mes.a}-${String(mes.m + 1).padStart(2, "0")}`;
  const doMes = contas.filter((c) => c.vencimento.startsWith(prefixo));
  const atrasadas = contas.filter((c) => !c.pago_em && diasPara(c.vencimento) < 0);
  // No mês atual, as atrasadas de meses anteriores também aparecem (para não serem esquecidas).
  const ehMesAtual = mes.a === hoje.getFullYear() && mes.m === hoje.getMonth();
  const lista = useMemo(() => {
    const extras = ehMesAtual ? atrasadas.filter((c) => !c.vencimento.startsWith(prefixo)) : [];
    return [...extras, ...doMes].sort((x, y) => situacaoConta(x).ordem - situacaoConta(y).ordem || x.vencimento.localeCompare(y.vencimento));
  }, [contas, prefixo, ehMesAtual]); // eslint-disable-line react-hooks/exhaustive-deps

  const soma = (l) => l.reduce((t, c) => t + (Number(c.valor) || 0), 0);
  const aPagar = doMes.filter((c) => !c.pago_em);
  const pagas = doMes.filter((c) => c.pago_em);
  const mudarMes = (n) => setMes(({ a, m }) => { const d = new Date(a, m + n, 1); return { a: d.getFullYear(), m: d.getMonth() }; });

  const desfazer = (c) => rodar(async () => { await backend.atualizar("minhas_contas", c.id, { pago_em: null }); recarregar(); }, "Conta voltou para “a pagar”.");
  // Anexar comprovante numa conta ainda não paga já abre o "Marcar como paga" com o arquivo.
  const anexar = (c, campo, arquivo) => {
    if (campo === "comprovante_url" && !c.pago_em) { setPagar({ ...c, _arquivo: arquivo }); return; }
    return rodar(async () => {
      const ref = await backend.enviarArquivoPrivado(arquivo, usuario.id);
      await backend.atualizar("minhas_contas", c.id, { [campo]: ref });
      if (c[campo]) await backend.apagarArquivoPrivado?.(c[campo]);
      recarregar();
    }, campo === "boleto_url" ? (c.boleto_url ? "Conta trocada." : "Conta anexada.") : (c.comprovante_url ? "Comprovante trocado." : "Comprovante anexado."));
  };
  const anexos = (c) => (
    <>
      <Anexo arquivo={c.boleto_url} rotulo="Conta" aoEscolher={(f) => anexar(c, "boleto_url", f)} />
      <Anexo arquivo={c.comprovante_url} rotulo="Comprovante" aoEscolher={(f) => anexar(c, "comprovante_url", f)} />
    </>
  );
  const excluir = (c) => confirmar(`Excluir a conta “${c.descricao || TIPOS_CONTA[c.tipo][0]}” de ${fmtDia(c.vencimento)}?`).then((ok) => ok && rodar(async () => {
    await google.remover("minhas_contas", c);
    for (const ref of [c.boleto_url, c.comprovante_url]) await backend.apagarArquivoPrivado?.(ref);
    recarregar();
  }, "Conta excluída."));

  return (
    <>
      <div className="pasta-mes">
        <div className="segmentado pequeno pasta-ver">
          <button className={modo === "mes" ? "ativo" : ""} onClick={() => setModo("mes")}>Contas do mês</button>
          <button className={modo === "comprovantes" ? "ativo" : ""} onClick={() => setModo("comprovantes")}>Comprovantes</button>
        </div>
        <Botao icone={Plus} onClick={() => setEditar({ tipo: "condominio", vencimento: `${prefixo}-10`, recorrente: true })}>Nova conta</Botao>
      </div>
      {modo === "comprovantes" ? <Comprovantes contas={contas} anexos={anexos} /> : (<>
      <div className="pasta-mes pasta-navmes">
        <button className="btn btn-fantasma" aria-label="Mês anterior" onClick={() => mudarMes(-1)}><ChevronLeft size={18} /></button>
        <strong>{nomeMes(mes.a, mes.m)}</strong>
        <button className="btn btn-fantasma" aria-label="Próximo mês" onClick={() => mudarMes(1)}><ChevronRight size={18} /></button>
      </div>

      <div className="grade-kpi">
        <div className="kpi"><Receipt size={20} /><strong>{fmtMoeda(soma(aPagar))}</strong><span>a pagar neste mês ({aPagar.length})</span></div>
        <div className="kpi"><CheckCircle2 size={20} /><strong>{fmtMoeda(soma(pagas))}</strong><span>já pago ({pagas.length})</span></div>
        <div className={`kpi ${atrasadas.length ? "kpi-alerta" : ""}`}><AlertTriangle size={20} /><strong>{atrasadas.length}</strong><span>{atrasadas.length === 1 ? "conta vencida" : "contas vencidas"}</span></div>
      </div>

      {atrasadas.length > 0 && (
        <div className="alerta alerta-erro">
          <AlertTriangle size={16} />
          <span>Você tem {atrasadas.length === 1 ? "uma conta vencida" : `${atrasadas.length} contas vencidas`} ({fmtMoeda(soma(atrasadas))}). Pague o quanto antes para evitar multa e juros.</span>
        </div>
      )}

      {lista.length === 0 ? (
        <Vazio icone={Receipt} titulo="Nenhuma conta neste mês">
          Cadastre condomínio, água, luz, gás, internet… e marque quando pagar. As contas fixas se repetem sozinhas todo mês.
        </Vazio>
      ) : (
        <ul className="pasta-contas">
          {lista.map((c) => {
            const s = situacaoConta(c);
            const [nome, emoji] = TIPOS_CONTA[c.tipo] || TIPOS_CONTA.outro;
            return (
              <li key={c.id} className={`cartao pasta-conta conta-${s.cor}`}>
                <span className="pasta-emoji" aria-hidden>{emoji}</span>
                <div className="pasta-conta-info">
                  <strong>{nome}{c.descricao ? <small> · {c.descricao}</small> : null}</strong>
                  <span className="sub">Vencimento {fmtDia(c.vencimento)}{c.recorrente ? " · todo mês" : ""}</span>
                  <Selo cor={s.cor}>{s.texto}</Selo>
                </div>
                <strong className="pasta-valor">{c.valor != null ? fmtMoeda(c.valor) : "—"}</strong>
                <div className="pasta-acoes">
                  {!c.pago_em
                    ? <Botao icone={CheckCircle2} onClick={() => setPagar(c)}>Marcar como paga</Botao>
                    : <Botao variante="fantasma" icone={Undo2} onClick={() => desfazer(c)}>Desfazer</Botao>}
                  {c.codigo && !c.pago_em && <BotaoCopiar texto={c.codigo} rotulo="Copiar código" aviso="Código copiado! Cole no app do banco." />}
                  {anexos(c)}
                  <button className="btn btn-fantasma" aria-label="Editar conta" title="Editar" onClick={() => setEditar(c)}><Pencil size={16} /></button>
                  <button className="btn btn-fantasma" aria-label="Excluir conta" title="Excluir" onClick={() => excluir(c)}><Trash2 size={16} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      </>)}

      {editar && <EditarConta conta={editar} aoFechar={() => setEditar(null)} aoSalvar={() => { setEditar(null); recarregar(); }} />}
      {pagar && <PagarConta conta={pagar} contas={contas} aoFechar={() => setPagar(null)} aoSalvar={() => { setPagar(null); recarregar(); }} />}
    </>
  );
}

// Todas as contas pagas, por mês do pagamento, com o comprovante guardado.
function Comprovantes({ contas, anexos }) {
  const pagas = contas.filter((c) => c.pago_em).sort((a, b) => b.pago_em.localeCompare(a.pago_em));
  const semComprovante = pagas.filter((c) => !c.comprovante_url).length;
  if (!pagas.length) return <Vazio icone={FileText} titulo="Nenhuma conta paga ainda">Quando marcar uma conta como paga, anexe o comprovante. Ele fica guardado aqui, organizado por mês.</Vazio>;
  const grupos = [];
  for (const c of pagas) { const m = c.pago_em.slice(0, 7); const g = grupos[grupos.length - 1]; if (g && g.m === m) g.l.push(c); else grupos.push({ m, l: [c] }); }
  return (
    <>
      <div className={`alerta ${semComprovante ? "alerta-aviso" : "alerta-info"}`}>
        <FileText size={16} />
        <span>{pagas.length - semComprovante} comprovante{pagas.length - semComprovante === 1 ? "" : "s"} guardado{pagas.length - semComprovante === 1 ? "" : "s"}.{semComprovante ? ` ${semComprovante} conta${semComprovante > 1 ? "s pagas estão" : " paga está"} sem comprovante: toque em “Anexar comprovante”.` : " Tudo em ordem!"}</span>
      </div>
      {grupos.map(({ m, l }) => (
        <section key={m} className="pasta-grupo">
          <h2>{nomeMes(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1)} <small className="sub">· {fmtMoeda(l.reduce((t, c) => t + (Number(c.valor) || 0), 0))}</small></h2>
          <ul className="pasta-contas">
            {l.map((c) => {
              const [nome, emoji] = TIPOS_CONTA[c.tipo] || TIPOS_CONTA.outro;
              return (
                <li key={c.id} className={`cartao pasta-conta ${c.comprovante_url ? "conta-verde" : "conta-amarelo"}`}>
                  <span className="pasta-emoji" aria-hidden>{emoji}</span>
                  <div className="pasta-conta-info">
                    <strong>{nome}{c.descricao ? <small> · {c.descricao}</small> : null}</strong>
                    <span className="sub">Paga em {fmtDia(c.pago_em)} · vencimento {fmtDia(c.vencimento)}</span>
                  </div>
                  <strong className="pasta-valor">{c.valor != null ? fmtMoeda(c.valor) : "—"}</strong>
                  <div className="pasta-acoes">{anexos(c)}</div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

function EditarConta({ conta, aoFechar, aoSalvar }) {
  const { usuario } = useApp();
  const [f, setF] = useState({ descricao: "", valor: "", codigo: "", ...conta, valor: conta.valor ?? "" });
  const [boleto, setBoleto] = useState(null);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const salvar = () => rodar(async () => {
    if (!f.vencimento) throw new Error("Informe o vencimento.");
    if (f.valor !== "" && !(Number(String(f.valor).replace(",", ".")) >= 0)) throw new Error("Valor inválido.");
    const boleto_url = boleto ? await backend.enviarArquivoPrivado(boleto, usuario.id) : conta.boleto_url || null;
    const linha = {
      tipo: f.tipo, descricao: f.descricao.trim() || null, valor: f.valor === "" ? null : Number(String(f.valor).replace(",", ".")),
      vencimento: f.vencimento, codigo: (f.codigo || "").trim() || null, recorrente: !!f.recorrente, boleto_url,
    };
    if (conta.id) await backend.atualizar("minhas_contas", conta.id, linha);
    else await backend.inserir("minhas_contas", linha);
    aoSalvar();
  }, conta.id ? "Conta atualizada." : "Conta cadastrada.");

  return (
    <Modal titulo={conta.id ? "Editar conta" : "Nova conta"} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao carregando={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <Campo rotulo="Tipo de conta">
        <div className="pasta-tipos">
          {Object.entries(TIPOS_CONTA).map(([id, [nome, emoji]]) => (
            <button type="button" key={id} className={f.tipo === id ? "sel" : ""} onClick={() => setF({ ...f, tipo: id })}>
              <span aria-hidden>{emoji}</span>{nome}
            </button>
          ))}
        </div>
      </Campo>
      <Campo rotulo="📷 Foto ou PDF da conta (opcional)" dica={conta.boleto_url && !boleto ? "Já há um arquivo. Escolha outro para substituir." : "No celular, dá para tirar a foto da conta na hora ou anexar o PDF que chegou por e-mail."}>
        <input type="file" accept={ACEITA} onChange={(e) => setBoleto(e.target.files[0] || null)} />
      </Campo>
      <Campo rotulo="Descrição (opcional)"><input value={f.descricao || ""} onChange={set("descricao")} placeholder="Ex.: Sabesp, Enel, Vivo Fibra…" /></Campo>
      <div className="linha">
        <Campo rotulo="Valor (R$)"><input inputMode="decimal" value={f.valor} onChange={set("valor")} placeholder="0,00" /></Campo>
        <Campo rotulo="Vencimento"><input type="date" value={f.vencimento} onChange={set("vencimento")} /></Campo>
      </div>
      <Campo rotulo="Código de barras ou PIX copia e cola (opcional)" dica="Assim você copia com um toque na hora de pagar.">
        <input value={f.codigo || ""} onChange={set("codigo")} placeholder="Linha digitável do boleto" />
      </Campo>
      <label className="check"><input type="checkbox" checked={!!f.recorrente} onChange={set("recorrente")} /> Conta fixa: criar a do mês seguinte quando eu pagar esta</label>
    </Modal>
  );
}

function PagarConta({ conta, contas, aoFechar, aoSalvar }) {
  const { usuario } = useApp();
  const [data, setData] = useState(dataISO(new Date()));
  const [comprovante, setComprovante] = useState(conta._arquivo || null);
  const [rodar, ocupado] = useAcao();
  const proxVenc = somarMes(conta.vencimento, 1);
  const jaExisteProxima = contas.some((c) => c.id !== conta.id && c.tipo === conta.tipo && (c.descricao || "") === (conta.descricao || "") && c.vencimento.slice(0, 7) === proxVenc.slice(0, 7));
  const criarProxima = conta.recorrente && !jaExisteProxima;

  const salvar = () => rodar(async () => {
    const comprovante_url = comprovante ? await backend.enviarArquivoPrivado(comprovante, usuario.id) : conta.comprovante_url || null;
    await backend.atualizar("minhas_contas", conta.id, { pago_em: data, comprovante_url });
    if (criarProxima) {
      await backend.inserir("minhas_contas", { tipo: conta.tipo, descricao: conta.descricao, valor: conta.valor, vencimento: proxVenc, recorrente: true });
    }
    aoSalvar();
  }, criarProxima ? `Paga! A conta de ${fmtDia(proxVenc).slice(3)} já foi criada.` : "Conta marcada como paga.");

  return (
    <Modal titulo={`Pagar ${TIPOS_CONTA[conta.tipo]?.[0] || "conta"}`} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao icone={CheckCircle2} carregando={ocupado} onClick={salvar}>Confirmar pagamento</Botao></>}>
      <p>{conta.descricao || TIPOS_CONTA[conta.tipo]?.[0]} · vencimento {fmtDia(conta.vencimento)}{conta.valor != null ? ` · ${fmtMoeda(conta.valor)}` : ""}</p>
      {conta.codigo && <Campo rotulo="Código para pagar"><div className="pasta-codigo"><code>{conta.codigo}</code><BotaoCopiar texto={conta.codigo} aviso="Código copiado! Cole no app do banco." /></div></Campo>}
      <Campo rotulo="Data do pagamento"><input type="date" value={data} max={dataISO(new Date())} onChange={(e) => setData(e.target.value)} /></Campo>
      <Campo rotulo="📎 Comprovante (opcional)" dica={comprovante ? null : "Foto ou PDF do comprovante (print do app do banco serve). Fica guardado só para você."}>
        {comprovante
          ? <div className="pasta-arquivo-escolhido"><FileText size={16} /> <span>{comprovante.name}</span> <button type="button" className="link" onClick={() => setComprovante(null)}>trocar</button></div>
          : <input type="file" accept={ACEITA} onChange={(e) => setComprovante(e.target.files[0] || null)} />}
      </Campo>
      {criarProxima && <p className="sub">🔁 Conta fixa: a de {fmtDia(proxVenc)} será criada automaticamente.</p>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Agenda
const LEMBRETES = [[null, "Sem lembrete"], [10, "10 minutos antes"], [30, "30 minutos antes"], [60, "1 hora antes"], [120, "2 horas antes"], [1440, "1 dia antes"], [2880, "2 dias antes"], [10080, "1 semana antes"]];
const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const fmtHoraCurta = (iso) => hhmm(new Date(iso)).replace(":00", "h").replace(":", "h");
function rotuloDia(diaIso) {
  const n = diasPara(diaIso);
  if (n === 0) return "Hoje";
  if (n === 1) return "Amanhã";
  const t = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(diaLocal(diaIso));
  return t[0].toUpperCase() + t.slice(1);
}
const relativo = (iso) => {
  const min = Math.round((Date.now() - new Date(iso)) / 60e3);
  return min < 1 ? "agora mesmo" : min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} dia(s)`;
};

// Link "Adicionar ao Google Agenda" (funciona sem conectar a conta).
export function linkGoogle({ titulo, inicio, fim, dia_todo, local, observacoes }) {
  const z = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  let datas;
  if (dia_todo) {
    const a = dataISO(new Date(inicio)); const b = dataISO(new Date(new Date(fim || inicio).getTime() + 864e5));
    datas = `${a.replace(/-/g, "")}/${b.replace(/-/g, "")}`;
  } else {
    const ini = new Date(inicio); const f = fim && new Date(fim) > ini ? new Date(fim) : new Date(ini.getTime() + 3600e3);
    datas = `${z(ini)}/${z(f)}`;
  }
  const q = new URLSearchParams({ action: "TEMPLATE", text: titulo, dates: datas, ...(local ? { location: local } : {}), details: [observacoes, "Criado no Condomínio Fácil"].filter(Boolean).join("\n\n") });
  return `https://calendar.google.com/calendar/render?${q}`;
}

function CartaoGoogle({ google }) {
  if (!google.carregado) return null;
  if (!google.configurado) {
    return (
      <div className="cartao pasta-google">
        <span className="pasta-google-logo" aria-hidden>📅</span>
        <div><strong>Google Agenda</strong><span className="sub">A conexão automática ainda não foi ativada neste app. Use o botão “Adicionar ao Google” em cada compromisso.</span></div>
      </div>
    );
  }
  if (!google.conectado) {
    return (
      <div className="cartao pasta-google">
        <span className="pasta-google-logo" aria-hidden>📅</span>
        <div>
          <strong>Ligue com o seu Google Agenda</strong>
          <span className="sub">O que você marcar aqui aparece no Google (com aviso no celular), e o que marcar no Google aparece aqui. Os vencimentos das contas vão junto.</span>
        </div>
        <Botao icone={CalendarDays} onClick={google.conectar}>Conectar com Google</Botao>
      </div>
    );
  }
  const c = google.conexao;
  return (
    <div className={`cartao pasta-google conectado ${c.erro ? "com-erro" : ""}`}>
      <span className="pasta-google-logo" aria-hidden>✅</span>
      <div>
        <strong>Ligado ao Google Agenda{c.email ? ` · ${c.email}` : ""}</strong>
        <span className="sub">{c.erro ? `⚠️ ${c.erro}` : google.sincronizando ? "Sincronizando…" : c.ultimo_sync ? `Sincronizado ${relativo(c.ultimo_sync)}. Atualiza sozinho a cada 15 minutos.` : "Aguardando a primeira sincronização."}</span>
      </div>
      <div className="pasta-acoes" style={{ gridColumn: "auto", marginTop: 0 }}>
        {c.erro
          ? <Botao icone={CalendarDays} onClick={google.conectar}>Conectar de novo</Botao>
          : <Botao variante="secundario" icone={RefreshCw} carregando={google.sincronizando} onClick={() => google.sincronizar(false)}>Sincronizar agora</Botao>}
        <Botao variante="fantasma" icone={Unlink} onClick={google.desconectar}>Desconectar</Botao>
      </div>
    </div>
  );
}

function Agenda({ comps, contas, google, irContas }) {
  const [editar, setEditar] = useState(null);
  const [ver, setVer] = useState("proximos");
  const [rodar] = useAcao();
  const hojeIso = dataISO(new Date());

  const itens = useMemo(() => {
    const lista = [
      ...comps.map((c) => ({ tipo: "comp", dia: dataISO(new Date(c.inicio)), ordem: c.dia_todo ? "00:00" : hhmm(new Date(c.inicio)), c })),
      ...contas.filter((k) => !k.pago_em).map((k) => ({ tipo: "conta", dia: k.vencimento.slice(0, 10), ordem: "00:00", k })),
    ];
    const filtrada = ver === "proximos" ? lista.filter((i) => i.dia >= hojeIso) : lista.filter((i) => i.dia < hojeIso && i.tipo === "comp");
    filtrada.sort((a, b) => (ver === "proximos" ? 1 : -1) * (a.dia.localeCompare(b.dia) || a.ordem.localeCompare(b.ordem)));
    const grupos = [];
    for (const i of filtrada) { const g = grupos[grupos.length - 1]; if (g && g.dia === i.dia) g.itens.push(i); else grupos.push({ dia: i.dia, itens: [i] }); }
    return grupos;
  }, [comps, contas, ver, hojeIso]);

  const excluir = (c) => confirmar(`Excluir “${c.titulo}”?${google.conectado && c.google_event_id ? " Ele também será apagado do seu Google Agenda." : ""}`)
    .then((ok) => ok && rodar(async () => { await google.remover("meus_compromissos", c); google.aposMudar(); }, "Compromisso excluído."));

  return (
    <>
      <CartaoGoogle google={google} />
      <div className="pasta-mes">
        <div className="segmentado pequeno pasta-ver">
          <button className={ver === "proximos" ? "ativo" : ""} onClick={() => setVer("proximos")}>Próximos</button>
          <button className={ver === "passados" ? "ativo" : ""} onClick={() => setVer("passados")}>Passados</button>
        </div>
        <Botao icone={CalendarPlus} onClick={() => setEditar({ data: hojeIso, hi: hhmm(new Date(Date.now() + 3600e3)).slice(0, 3) + "00", lembrete_min: 60 })}>Novo compromisso</Botao>
      </div>

      {itens.length === 0 ? (
        <Vazio icone={CalendarDays} titulo={ver === "proximos" ? "Nada marcado por enquanto" : "Nenhum compromisso passado"}>
          Marque consultas, visitas de técnicos, entregas, aniversários… Os vencimentos das suas contas aparecem aqui sozinhos.
        </Vazio>
      ) : itens.map((g) => (
        <section key={g.dia} className="pasta-dia">
          <h2>{rotuloDia(g.dia)} <small>{fmtDia(g.dia)}</small></h2>
          <ul>
            {g.itens.map((i) => i.tipo === "conta" ? (
              <li key={i.k.id} className="pasta-ag conta" onClick={irContas} role="button" tabIndex={0}>
                <span className="pasta-ag-hora">{(TIPOS_CONTA[i.k.tipo] || TIPOS_CONTA.outro)[1]}</span>
                <div className="pasta-ag-info">
                  <strong>Vence: {(TIPOS_CONTA[i.k.tipo] || TIPOS_CONTA.outro)[0]}{i.k.valor != null ? ` · ${fmtMoeda(i.k.valor)}` : ""}</strong>
                  <span className="sub">{i.k.descricao || "Conta da casa"} · toque para pagar</span>
                </div>
                {google.conectado && i.k.google_event_id && !i.k.pendente_google && <Selo cor="verde">No Google</Selo>}
              </li>
            ) : (
              <li key={i.c.id} className={`pasta-ag ${i.c.origem === "google" ? "do-google" : ""}`}>
                <span className="pasta-ag-hora">{i.c.dia_todo ? "Dia todo" : fmtHoraCurta(i.c.inicio)}</span>
                <div className="pasta-ag-info">
                  <strong>{i.c.titulo}</strong>
                  <span className="sub">
                    {!i.c.dia_todo && i.c.fim ? `até ${fmtHoraCurta(i.c.fim)}` : ""}
                    {i.c.local ? <> <MapPin size={12} /> {i.c.local}</> : null}
                    {i.c.lembrete_min != null ? <> <Bell size={12} /> {LEMBRETES.find(([m]) => m === i.c.lembrete_min)?.[1] || `${i.c.lembrete_min} min antes`}</> : null}
                  </span>
                  {i.c.observacoes && <span className="sub">{i.c.observacoes}</span>}
                </div>
                <div className="pasta-ag-acoes">
                  {i.c.origem === "google" ? <Selo cor="azul">Do Google</Selo>
                    : google.conectado ? (i.c.google_event_id && !i.c.pendente_google ? <Selo cor="verde">No Google</Selo> : <Selo cor="amarelo">Enviando…</Selo>)
                    : <a className="btn btn-secundario" href={linkGoogle(i.c)} target="_blank" rel="noreferrer"><CalendarPlus size={16} /><span>Adicionar ao Google</span></a>}
                  <button className="btn btn-fantasma" aria-label="Editar compromisso" title="Editar" onClick={() => setEditar(i.c)}><Pencil size={16} /></button>
                  <button className="btn btn-fantasma" aria-label="Excluir compromisso" title="Excluir" onClick={() => excluir(i.c)}><Trash2 size={16} /></button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {editar && <EditarCompromisso comp={editar} google={google} aoFechar={() => setEditar(null)} aoSalvar={() => { setEditar(null); google.aposMudar(); }} />}
    </>
  );
}

function EditarCompromisso({ comp, google, aoFechar, aoSalvar }) {
  const ini = comp.inicio ? new Date(comp.inicio) : null;
  const [f, setF] = useState({
    titulo: comp.titulo || "", local: comp.local || "", observacoes: comp.observacoes || "", dia_todo: !!comp.dia_todo,
    data: ini ? dataISO(ini) : comp.data, hi: ini ? hhmm(ini) : comp.hi || "09:00", hf: comp.fim && !comp.dia_todo ? hhmm(new Date(comp.fim)) : "",
    lembrete_min: comp.lembrete_min === undefined ? 60 : comp.lembrete_min,
  });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const salvar = () => rodar(async () => {
    if (!f.titulo.trim()) throw new Error("Escreva o que é o compromisso.");
    if (!f.data) throw new Error("Escolha o dia.");
    const inicio = new Date(`${f.data}T${f.dia_todo ? "00:00" : f.hi || "09:00"}:00`);
    let fim = null;
    if (!f.dia_todo && f.hf) { const x = new Date(`${f.data}T${f.hf}:00`); if (x <= inicio) throw new Error("O horário de término precisa ser depois do início."); fim = x.toISOString(); }
    const linha = {
      titulo: f.titulo.trim(), inicio: inicio.toISOString(), fim, dia_todo: f.dia_todo, local: f.local.trim() || null,
      observacoes: f.observacoes.trim() || null, lembrete_min: f.lembrete_min === "" || f.lembrete_min == null ? null : Number(f.lembrete_min),
    };
    if (comp.id) await backend.atualizar("meus_compromissos", comp.id, linha);
    else await backend.inserir("meus_compromissos", linha);
    aoSalvar();
  }, google.conectado ? "Salvo! Já está indo para o seu Google Agenda." : comp.id ? "Compromisso atualizado." : "Compromisso marcado.");

  return (
    <Modal titulo={comp.id ? "Editar compromisso" : "Novo compromisso"} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao carregando={ocupado} onClick={salvar}>Salvar</Botao></>}>
      {comp.origem === "google" && <div className="alerta alerta-info">Este compromisso veio do seu Google Agenda. O que você mudar aqui também muda lá.</div>}
      <Campo rotulo="O quê?"><input value={f.titulo} onChange={set("titulo")} placeholder="Ex.: Técnico da geladeira, dentista, entrega do sofá" autoFocus /></Campo>
      <div className="linha">
        <Campo rotulo="Dia"><input type="date" value={f.data} onChange={set("data")} /></Campo>
        {!f.dia_todo && <Campo rotulo="Início"><input type="time" value={f.hi} onChange={set("hi")} /></Campo>}
        {!f.dia_todo && <Campo rotulo="Término (opcional)"><input type="time" value={f.hf} onChange={set("hf")} /></Campo>}
      </div>
      <label className="check"><input type="checkbox" checked={f.dia_todo} onChange={set("dia_todo")} /> Dia inteiro (aniversário, viagem…)</label>
      <Campo rotulo="Onde? (opcional)"><input value={f.local} onChange={set("local")} placeholder="Ex.: Apto 101, Clínica X" /></Campo>
      <Campo rotulo="Lembrete" dica={google.conectado ? "O aviso chega no celular pelo Google Agenda." : null}>
        <select value={f.lembrete_min ?? ""} onChange={(e) => setF({ ...f, lembrete_min: e.target.value === "" ? null : Number(e.target.value) })}>
          {LEMBRETES.map(([m, t]) => <option key={t} value={m ?? ""}>{t}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Observações"><textarea rows={2} value={f.observacoes} onChange={set("observacoes")} placeholder="Ex.: protocolo, telefone, o que levar" /></Campo>
    </Modal>
  );
}

// ------------------------------------------------------------------ Documentos
function Documentos({ docs, recarregar }) {
  const [editar, setEditar] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [rodar] = useAcao();
  const avisar = useAviso();
  const vencendo = docs.filter((d) => d.validade && diasPara(d.validade) <= 30);
  const usadas = Object.keys(CATEGORIAS_DOC).filter((k) => docs.some((d) => d.categoria === k));
  const visiveis = filtro === "todos" ? docs : docs.filter((d) => d.categoria === filtro);
  const grupos = Object.keys(CATEGORIAS_DOC).map((k) => [k, visiveis.filter((d) => d.categoria === k)]).filter(([, l]) => l.length);

  const excluir = (d) => confirmar(`Excluir “${d.titulo}”?`).then((ok) => ok && rodar(async () => {
    await backend.remover("meus_documentos", d.id);
    await backend.apagarArquivoPrivado?.(d.arquivo_url);
    recarregar();
  }, "Documento excluído."));

  return (
    <>
      <div className="pasta-mes">
        {usadas.length > 1 ? (
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por categoria">
            <option value="todos">Todas as categorias</option>
            {usadas.map((k) => <option key={k} value={k}>{CATEGORIAS_DOC[k][0]}</option>)}
          </select>
        ) : <span />}
        <Botao icone={Plus} onClick={() => setEditar({ categoria: "pessoal" })}>Novo documento</Botao>
      </div>

      {vencendo.length > 0 && (
        <div className="alerta alerta-aviso">
          <AlertTriangle size={16} />
          <span>{vencendo.map((d) => `${d.titulo} (${diasPara(d.validade) < 0 ? "venceu" : "vence"} em ${fmtDia(d.validade)})`).join(" · ")}</span>
        </div>
      )}

      {docs.length === 0 ? (
        <Vazio icone={FileText} titulo="Sua pasta está vazia">
          Guarde aqui a planta do imóvel, contratos, RG, CNH, garantias e manuais dos aparelhos. Fica tudo no celular, protegido.
        </Vazio>
      ) : grupos.map(([cat, lista]) => (
        <section key={cat} className="pasta-grupo">
          <h2>{CATEGORIAS_DOC[cat][1]} {CATEGORIAS_DOC[cat][0]}</h2>
          <div className="pasta-docs">
            {lista.map((d) => {
              const n = d.validade ? diasPara(d.validade) : null;
              return (
                <div key={d.id} className="cartao pasta-doc">
                  <strong>{d.titulo}</strong>
                  {d.observacoes && <span className="sub">{d.observacoes}</span>}
                  {d.validade && <Selo cor={n < 0 ? "vermelho" : n <= 30 ? "amarelo" : "verde"}>{n < 0 ? "Venceu" : "Válido até"} {fmtDia(d.validade)}</Selo>}
                  <div className="pasta-acoes">
                    {d.arquivo_url
                      ? <Botao variante="secundario" icone={ExternalLink} onClick={() => abrirArquivo(d.arquivo_url, avisar)}>Abrir</Botao>
                      : <span className="sub">Sem arquivo anexado</span>}
                    <button className="btn btn-fantasma" aria-label="Editar documento" title="Editar" onClick={() => setEditar(d)}><Pencil size={16} /></button>
                    <button className="btn btn-fantasma" aria-label="Excluir documento" title="Excluir" onClick={() => excluir(d)}><Trash2 size={16} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {editar && <EditarDoc doc={editar} aoFechar={() => setEditar(null)} aoSalvar={() => { setEditar(null); recarregar(); }} />}
    </>
  );
}

function EditarDoc({ doc, aoFechar, aoSalvar }) {
  const { usuario } = useApp();
  const [f, setF] = useState({ titulo: "", observacoes: "", validade: "", ...doc });
  const [arquivo, setArquivo] = useState(null);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const salvar = () => rodar(async () => {
    if (!f.titulo.trim()) throw new Error("Dê um nome ao documento.");
    const arquivo_url = arquivo ? await backend.enviarArquivoPrivado(arquivo, usuario.id) : doc.arquivo_url || null;
    const linha = { titulo: f.titulo.trim(), categoria: f.categoria, validade: f.validade || null, observacoes: (f.observacoes || "").trim() || null, arquivo_url };
    if (doc.id) await backend.atualizar("meus_documentos", doc.id, linha);
    else await backend.inserir("meus_documentos", linha);
    aoSalvar();
  }, doc.id ? "Documento atualizado." : "Documento guardado na sua pasta.");

  return (
    <Modal titulo={doc.id ? "Editar documento" : "Novo documento"} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao carregando={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <Campo rotulo="Nome"><input value={f.titulo} onChange={set("titulo")} placeholder="Ex.: RG do Bruno, Planta do apê, Garantia da TV" autoFocus /></Campo>
      <Campo rotulo="Categoria">
        <select value={f.categoria} onChange={set("categoria")}>
          {Object.entries(CATEGORIAS_DOC).map(([k, [nome, emoji]]) => <option key={k} value={k}>{emoji} {nome}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Arquivo (PDF ou foto)" dica={doc.arquivo_url && !arquivo ? "Já há um arquivo. Escolha outro para substituir." : "Dica: no celular, dá para tirar a foto na hora."}>
        <input type="file" accept="application/pdf,image/*" onChange={(e) => setArquivo(e.target.files[0] || null)} />
      </Campo>
      <Campo rotulo="Validade (opcional)" dica="Avisamos 30 dias antes de vencer (CNH, garantia, seguro…)."><input type="date" value={f.validade || ""} onChange={set("validade")} /></Campo>
      <Campo rotulo="Observações"><textarea rows={2} value={f.observacoes || ""} onChange={set("observacoes")} placeholder="Ex.: original na gaveta do escritório; número da apólice." /></Campo>
    </Modal>
  );
}
