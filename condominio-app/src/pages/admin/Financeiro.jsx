import React, { useEffect, useState } from "react";
import { Ban, Check, Copy, ExternalLink, FilePlus, Link2, MessageCircle, RefreshCw, Send, Zap } from "lucide-react";
import { backend } from "../../lib/backend.js";
import { dataISO, fmtData, fmtMoeda, linkWhatsapp } from "../../lib/util.js";
import { Abas, Botao, BotaoCopiar, Cabecalho, Campo, Modal, Selo, Vazio, confirmar, useAcao, useAviso } from "../../components/ui.jsx";

export const COR_FATURA = { aberta: "azul", paga: "verde", vencida: "vermelho", cancelada: "cinza", estornada: "roxo" };
const mesTexto = (comp) => new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" }).format(new Date(`${comp}T12:00`));

// Situação do gateway de pagamento (consultada uma vez por sessão).
let gatewayCache = null;
export function useGateway() {
  const [gw, setGw] = useState(gatewayCache);
  useEffect(() => {
    if (gatewayCache) return;
    backend.funcao("cobranca", { acao: "status" })
      .then((r) => (gatewayCache = r), (e) => ({ configurado: false, erro: e.message }))
      .then(setGw);
  }, []);
  return gw;
}

// Resultado de uma emissão em texto para o aviso.
function textoEmissao(r) {
  const partes = [r.emitidas ? `${r.emitidas} cobrança(s) emitida(s).` : "Nenhuma cobrança nova."];
  if (r.erros?.length) partes.push(`${r.erros.length} com problema: ${r.erros[0].erro}`);
  return partes.join(" ");
}

export default function Financeiro({ dados, recarregar }) {
  const hoje = new Date();
  const [comp, setComp] = useState(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`);
  const [filtro, setFiltro] = useState("mes");
  const [rodar, ocupado] = useAcao();
  const avisar = useAviso();
  const gw = useGateway();
  const doMes = dados.faturas.filter((f) => f.competencia.slice(0, 7) === comp);
  const soma = (l, st) => l.filter((f) => !st || f.status === st).reduce((s, f) => s + Number(f.valor), 0);
  const lista = filtro === "mes" ? doMes : dados.faturas.filter((f) => f.status === filtro);
  const semCobranca = doMes.filter((f) => ["aberta", "vencida"].includes(f.status) && !f.gateway_id).length;

  const gerar = () => rodar(async () => {
    const n = await backend.rpc("gerar_faturas", { p_competencia: `${comp}-01` });
    await recarregar();
    avisar(n ? `${n} fatura(s) gerada(s) para ${mesTexto(`${comp}-01`)}.` : "Nenhuma fatura nova: todas já existem.");
  });
  const emitir = () => rodar(async () => {
    const r = await backend.funcao("cobranca", { acao: "emitir", competencia: `${comp}-01` });
    await recarregar();
    avisar(textoEmissao(r), r.erros?.length && !r.emitidas ? "erro" : "ok");
  });
  const inadimplencia = () => rodar(async () => {
    const r = await backend.rpc("atualizar_inadimplencia", {});
    await recarregar();
    avisar(`${r.faturas_vencidas} fatura(s) marcada(s) como vencida(s); ${r.assinaturas_inadimplentes} cliente(s) inadimplente(s).`);
  });

  return (
    <div className="pagina">
      <Cabecalho titulo="Financeiro" sub="Faturas e cobrança das assinaturas dos condomínios">
        <input type="month" value={comp} onChange={(e) => setComp(e.target.value)} aria-label="Competência" className="input-mes" />
        <Botao icone={FilePlus} carregando={ocupado} onClick={gerar}>Gerar faturas do mês</Botao>
        {gw?.configurado && <Botao icone={Send} carregando={ocupado} onClick={emitir} disabled={!semCobranca} title={semCobranca ? "" : "Todas as faturas em aberto deste mês já têm cobrança"}>Emitir cobranças{semCobranca ? ` (${semCobranca})` : ""}</Botao>}
        <Botao variante="secundario" icone={RefreshCw} carregando={ocupado} onClick={inadimplencia}>Atualizar vencidas</Botao>
      </Cabecalho>
      <div className="grade-kpi kpi-admin">
        <div className="kpi"><span>Emitido em {mesTexto(`${comp}-01`)}</span><strong>{fmtMoeda(soma(doMes.filter((f) => !["cancelada", "estornada"].includes(f.status))))}</strong><small>{doMes.length} fatura(s)</small></div>
        <div className="kpi"><span>Recebido</span><strong>{fmtMoeda(soma(doMes, "paga"))}</strong></div>
        <div className="kpi"><span>A receber</span><strong>{fmtMoeda(soma(doMes, "aberta"))}</strong></div>
        <div className="kpi alerta-kpi"><span>Vencido (todos os meses)</span><strong>{fmtMoeda(soma(dados.faturas, "vencida"))}</strong></div>
      </div>
      <AvisoGateway gw={gw} />
      <Abas ativa={filtro} aoMudar={setFiltro} abas={[["mes", "Do mês"], ["aberta", "Em aberto", dados.faturas.filter((f) => f.status === "aberta").length], ["vencida", "Vencidas", dados.faturas.filter((f) => f.status === "vencida").length], ["paga", "Pagas"]]} />
      <div className="cartao"><Faturas faturas={lista} clientes={dados.clientes} recarregar={recarregar} mostrarCliente /></div>
    </div>
  );
}

function AvisoGateway({ gw }) {
  if (!gw) return null;
  if (!gw.configurado)
    return (
      <div className="alerta alerta-aviso">
        <Zap size={16} />
        <div><b>Cobrança automática desligada.</b> Configure o Asaas (chave de API e webhook) para emitir boleto, PIX e cartão e dar baixa sozinho quando o cliente pagar — passo a passo no README, seção 6.6. Enquanto isso, registre os pagamentos com o botão “Pago”.</div>
      </div>
    );
  return (
    <div className="alerta alerta-info">
      <Zap size={16} />
      <div><b>Cobrança pelo Asaas{gw.ambiente ? ` (${gw.ambiente})` : ""}.</b> “Emitir cobranças” cria a cobrança de cada fatura em aberto do mês; o cliente paga por boleto, PIX ou cartão
      e a fatura é baixada sozinha quando o Asaas confirma — a assinatura inadimplente volta a ficar ativa.
      {gw.simulado && <> No modo demonstração nada é enviado: use “Simular pagamento”.</>}
      {gw.ambiente === "sandbox" && <> Ambiente de testes: nenhuma cobrança é real.</>}</div>
    </div>
  );
}

export function Faturas({ faturas, clientes, recarregar, mostrarCliente, condominioId }) {
  const [editar, setEditar] = useState(null);
  const [rodar] = useAcao();
  const avisar = useAviso();
  const gw = useGateway();
  const cliente = (id) => clientes.find((c) => c.id === id);
  const mudar = (f, patch, msg) => rodar(async () => { await backend.atualizar("faturas", f.id, patch); await recarregar(); }, msg);
  const cobranca = (corpo, msg) => rodar(async () => {
    const r = await backend.funcao("cobranca", corpo);
    await recarregar();
    if (corpo.acao === "emitir") avisar(textoEmissao(r), r.erros?.length && !r.emitidas ? "erro" : "ok");
    else if (corpo.acao === "consultar") avisar(r.mudou ? `Atualizada: ${r.status}.` : `Sem mudança (no Asaas: ${r.situacao_gateway}).`);
    else if (msg) avisar(msg);
  });

  return (
    <>
      {condominioId && <div className="acoes-topo"><Botao variante="secundario" icone={FilePlus} onClick={() => setEditar({ condominio_id: condominioId })}>Nova fatura avulsa</Botao></div>}
      {faturas.length === 0 ? <Vazio titulo="Nenhuma fatura" /> : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead><tr>{mostrarCliente && <th>Condomínio</th>}<th>Competência</th><th>Vencimento</th><th>Valor</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {faturas.map((f) => {
                const c = cliente(f.condominio_id);
                const tel = c?.assinatura?.responsavel_telefone;
                const emAberto = ["aberta", "vencida"].includes(f.status);
                const textoCobranca = `Olá ${c?.assinatura?.responsavel_nome || ""}! Lembrete da mensalidade do Condomínio Fácil (${mesTexto(f.competencia)}) no valor de ${fmtMoeda(f.valor)}, vencimento ${fmtData(`${f.vencimento}T12:00`)}.${f.link_pagamento ? ` Pague por boleto, PIX ou cartão aqui: ${f.link_pagamento}` : f.pix_copia_cola ? ` PIX copia e cola: ${f.pix_copia_cola}` : ""}`;
                return (
                  <tr key={f.id}>
                    {mostrarCliente && <td>{c?.nome || "—"}</td>}
                    <td>{mesTexto(f.competencia)}</td>
                    <td>{fmtData(`${f.vencimento}T12:00`)}</td>
                    <td>{fmtMoeda(f.valor)}{f.valor_pago != null && Number(f.valor_pago) !== Number(f.valor) && <small className="sub">pago {fmtMoeda(f.valor_pago)}</small>}</td>
                    <td>
                      <Selo cor={COR_FATURA[f.status]}>{f.status}</Selo>
                      {f.gateway_id && <small className="sub" title={f.gateway_id}>cobrança Asaas</small>}
                      {f.pago_em && f.status === "paga" && <small className="sub">em {fmtData(f.pago_em)}{f.forma_pagamento ? ` · ${f.forma_pagamento}` : ""}</small>}
                    </td>
                    <td className="acoes-celula">
                      {emAberto && !f.gateway_id && gw?.configurado && (
                        <Botao icone={Send} onClick={() => cobranca({ acao: "emitir", fatura_ids: [f.id] })} title="Emitir boleto/PIX/cartão no Asaas">Cobrar</Botao>
                      )}
                      {emAberto && f.gateway_id && gw?.simulado && (
                        <Botao icone={Zap} onClick={() => cobranca({ acao: "simular_pagamento", fatura_id: f.id, forma: "PIX" }, "Pagamento simulado: fatura baixada.")}>Simular pagamento</Botao>
                      )}
                      {emAberto && (!f.gateway_id || !gw?.configurado) && (
                        <Botao variante={f.gateway_id ? "secundario" : "primario"} icone={Check} title="Registrar pagamento recebido por fora do gateway"
                          onClick={() => mudar(f, { status: "paga", pago_em: new Date().toISOString(), forma_pagamento: "PIX", valor_pago: Number(f.valor) }, "Pagamento registrado.")}>Pago</Botao>
                      )}
                      {f.link_pagamento && emAberto && <a className="icone-btn" title="Abrir página de pagamento" target="_blank" rel="noreferrer" href={f.link_pagamento}><ExternalLink size={16} /></a>}
                      {f.pix_copia_cola && emAberto && <BotaoCopiar texto={f.pix_copia_cola} rotulo="" icone={Copy} titulo="PIX copia e cola" aviso="Código PIX copiado." variante="fantasma" />}
                      {emAberto && tel && <a className="btn btn-whats" title="Cobrar no WhatsApp" target="_blank" rel="noreferrer" href={linkWhatsapp(tel, textoCobranca)}><MessageCircle size={15} /></a>}
                      {f.gateway_id && gw?.configurado && !gw.simulado && <button className="icone-btn" title="Consultar situação no Asaas" onClick={() => cobranca({ acao: "consultar", fatura_id: f.id })}><RefreshCw size={16} /></button>}
                      {emAberto && f.gateway_id && gw?.configurado && (
                        <button className="icone-btn perigo" title="Cancelar cobrança" onClick={() => confirmar("Cancelar esta cobrança? O boleto/PIX deixa de valer e a fatura fica cancelada.").then((ok) => ok && cobranca({ acao: "cancelar", fatura_id: f.id }, "Cobrança cancelada."))}><Ban size={16} /></button>
                      )}
                      <button className="icone-btn" title="Editar fatura" onClick={() => setEditar(f)}><Link2 size={16} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {editar && <EditarFatura f={editar} aoFechar={() => setEditar(null)} recarregar={recarregar} />}
    </>
  );
}

function EditarFatura({ f, aoFechar, recarregar }) {
  const hoje = new Date();
  const [g, setG] = useState({
    competencia: f.competencia?.slice(0, 7) || `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`,
    valor: f.valor ?? "", vencimento: f.vencimento || dataISO(new Date(Date.now() + 7 * 864e5)), status: f.status || "aberta",
    link_pagamento: f.link_pagamento || "", forma_pagamento: f.forma_pagamento || "", observacao: f.observacao || "",
  });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setG({ ...g, [k]: e.target.value });
  const doGateway = !!f.gateway_id; // valor e vencimento ficam no Asaas: cancele e emita de novo para mudar
  async function salvar() {
    const dados = {
      competencia: `${g.competencia}-01`, valor: Number(g.valor) || 0, vencimento: g.vencimento, status: g.status, link_pagamento: g.link_pagamento || null,
      forma_pagamento: g.forma_pagamento || null, observacao: g.observacao || null, pago_em: g.status === "paga" ? f.pago_em || new Date().toISOString() : null,
    };
    const ok = await rodar(async () => {
      if (f.id) await backend.atualizar("faturas", f.id, dados);
      else await backend.inserir("faturas", { ...dados, condominio_id: f.condominio_id });
      await recarregar();
      return true;
    }, "Fatura salva.");
    if (ok) aoFechar();
  }
  return (
    <Modal titulo={f.id ? "Editar fatura" : "Nova fatura"} aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>}>
      {doGateway && <div className="alerta alerta-info">Cobrança emitida no Asaas ({f.gateway_id}). Para mudar valor ou vencimento, cancele a cobrança e emita de novo.</div>}
      <div className="linha">
        <Campo rotulo="Competência"><input type="month" value={g.competencia} onChange={set("competencia")} disabled={doGateway} /></Campo>
        <Campo rotulo="Valor (R$)"><input type="number" step="0.01" value={g.valor} onChange={set("valor")} disabled={doGateway} /></Campo>
        <Campo rotulo="Vencimento"><input type="date" value={g.vencimento} onChange={set("vencimento")} disabled={doGateway} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Situação"><select value={g.status} onChange={set("status")}>{["aberta", "paga", "vencida", "cancelada", "estornada"].map((s) => <option key={s}>{s}</option>)}</select></Campo>
        <Campo rotulo="Forma de pagamento"><select value={g.forma_pagamento} onChange={set("forma_pagamento")}><option value="">—</option>{["PIX", "Boleto", "Cartão", "Transferência"].map((s) => <option key={s}>{s}</option>)}</select></Campo>
      </div>
      <Campo rotulo="Link de pagamento" dica={doGateway ? "Gerado pelo Asaas." : "Opcional, para cobranças feitas fora do app."}><input value={g.link_pagamento} onChange={set("link_pagamento")} placeholder="https://…" disabled={doGateway} /></Campo>
      <Campo rotulo="Observação"><input value={g.observacao} onChange={set("observacao")} /></Campo>
    </Modal>
  );
}
