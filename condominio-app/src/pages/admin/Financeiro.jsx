import React, { useState } from "react";
import { Check, FilePlus, Link2, MessageCircle, RefreshCw } from "lucide-react";
import { backend } from "../../lib/backend.js";
import { dataISO, fmtData, fmtMoeda, linkWhatsapp } from "../../lib/util.js";
import { Abas, Botao, Cabecalho, Campo, Modal, Selo, Vazio, useAcao, useAviso } from "../../components/ui.jsx";

const COR = { aberta: "azul", paga: "verde", vencida: "vermelho", cancelada: "cinza" };
const mesTexto = (comp) => new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" }).format(new Date(`${comp}T12:00`));

export default function Financeiro({ dados, recarregar }) {
  const hoje = new Date();
  const [comp, setComp] = useState(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`);
  const [filtro, setFiltro] = useState("mes");
  const [rodar, ocupado] = useAcao();
  const avisar = useAviso();
  const doMes = dados.faturas.filter((f) => f.competencia.slice(0, 7) === comp);
  const soma = (l, st) => l.filter((f) => !st || f.status === st).reduce((s, f) => s + Number(f.valor), 0);
  const lista = filtro === "mes" ? doMes : dados.faturas.filter((f) => f.status === filtro);

  const gerar = () => rodar(async () => {
    const n = await backend.rpc("gerar_faturas", { p_competencia: `${comp}-01` });
    await recarregar();
    avisar(n ? `${n} fatura(s) gerada(s) para ${mesTexto(`${comp}-01`)}.` : "Nenhuma fatura nova: todas já existem.");
  });
  const inadimplencia = () => rodar(async () => {
    const r = await backend.rpc("atualizar_inadimplencia", {});
    await recarregar();
    avisar(`${r.faturas_vencidas} fatura(s) marcada(s) como vencida(s); ${r.assinaturas_inadimplentes} cliente(s) inadimplente(s).`);
  });

  return (
    <div className="pagina">
      <Cabecalho titulo="Financeiro" sub="Faturas das assinaturas dos condomínios">
        <input type="month" value={comp} onChange={(e) => setComp(e.target.value)} aria-label="Competência" className="input-mes" />
        <Botao icone={FilePlus} carregando={ocupado} onClick={gerar}>Gerar faturas do mês</Botao>
        <Botao variante="secundario" icone={RefreshCw} carregando={ocupado} onClick={inadimplencia}>Atualizar vencidas</Botao>
      </Cabecalho>
      <div className="grade-kpi kpi-admin">
        <div className="kpi"><span>Emitido em {mesTexto(`${comp}-01`)}</span><strong>{fmtMoeda(soma(doMes.filter((f) => f.status !== "cancelada")))}</strong><small>{doMes.length} fatura(s)</small></div>
        <div className="kpi"><span>Recebido</span><strong>{fmtMoeda(soma(doMes, "paga"))}</strong></div>
        <div className="kpi"><span>A receber</span><strong>{fmtMoeda(soma(doMes, "aberta"))}</strong></div>
        <div className="kpi alerta-kpi"><span>Vencido (todos os meses)</span><strong>{fmtMoeda(soma(dados.faturas, "vencida"))}</strong></div>
      </div>
      <div className="alerta alerta-info">
        As faturas guardam o link do boleto/PIX. Para cobrar automaticamente, integre um gateway (Asaas, Mercado Pago, Iugu, Stripe) — veja o plano de vendas, seção “Cobrança”.
      </div>
      <Abas ativa={filtro} aoMudar={setFiltro} abas={[["mes", "Do mês"], ["aberta", "Em aberto", dados.faturas.filter((f) => f.status === "aberta").length], ["vencida", "Vencidas", dados.faturas.filter((f) => f.status === "vencida").length], ["paga", "Pagas"]]} />
      <div className="cartao"><Faturas faturas={lista} clientes={dados.clientes} recarregar={recarregar} mostrarCliente /></div>
    </div>
  );
}

export function Faturas({ faturas, clientes, recarregar, mostrarCliente, condominioId }) {
  const [editar, setEditar] = useState(null);
  const [rodar] = useAcao();
  const cliente = (id) => clientes.find((c) => c.id === id);
  const mudar = (f, patch, msg) => rodar(async () => { await backend.atualizar("faturas", f.id, patch); await recarregar(); }, msg);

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
                const cobranca = `Olá ${c?.assinatura?.responsavel_nome || ""}! Lembrete da mensalidade do Condomínio Fácil (${mesTexto(f.competencia)}) no valor de ${fmtMoeda(f.valor)}, vencimento ${fmtData(`${f.vencimento}T12:00`)}.${f.link_pagamento ? ` Pague aqui: ${f.link_pagamento}` : ""}`;
                return (
                  <tr key={f.id}>
                    {mostrarCliente && <td>{c?.nome || "—"}</td>}
                    <td>{mesTexto(f.competencia)}</td>
                    <td>{fmtData(`${f.vencimento}T12:00`)}</td>
                    <td>{fmtMoeda(f.valor)}</td>
                    <td><Selo cor={COR[f.status]}>{f.status}</Selo>{f.pago_em && <small className="sub">em {fmtData(f.pago_em)}{f.forma_pagamento ? ` · ${f.forma_pagamento}` : ""}</small>}</td>
                    <td className="acoes-celula">
                      {["aberta", "vencida"].includes(f.status) && <>
                        <Botao icone={Check} onClick={() => mudar(f, { status: "paga", pago_em: new Date().toISOString(), forma_pagamento: "PIX" }, "Pagamento registrado.")}>Pago</Botao>
                        {tel && <a className="btn btn-whats" title="Cobrar no WhatsApp" target="_blank" rel="noreferrer" href={linkWhatsapp(tel, cobranca)}><MessageCircle size={15} /></a>}
                      </>}
                      <button className="icone-btn" title="Editar / link de pagamento" onClick={() => setEditar(f)}><Link2 size={16} /></button>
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
      <div className="linha">
        <Campo rotulo="Competência"><input type="month" value={g.competencia} onChange={set("competencia")} /></Campo>
        <Campo rotulo="Valor (R$)"><input type="number" step="0.01" value={g.valor} onChange={set("valor")} /></Campo>
        <Campo rotulo="Vencimento"><input type="date" value={g.vencimento} onChange={set("vencimento")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Situação"><select value={g.status} onChange={set("status")}>{["aberta", "paga", "vencida", "cancelada"].map((s) => <option key={s}>{s}</option>)}</select></Campo>
        <Campo rotulo="Forma de pagamento"><select value={g.forma_pagamento} onChange={set("forma_pagamento")}><option value="">—</option>{["PIX", "Boleto", "Cartão", "Transferência"].map((s) => <option key={s}>{s}</option>)}</select></Campo>
      </div>
      <Campo rotulo="Link de pagamento (boleto/PIX)"><input value={g.link_pagamento} onChange={set("link_pagamento")} placeholder="https://…" /></Campo>
      <Campo rotulo="Observação"><input value={g.observacao} onChange={set("observacao")} /></Campo>
    </Modal>
  );
}
