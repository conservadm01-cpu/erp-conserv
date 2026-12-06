import React, { useState } from "react";
import { CalendarClock, MessageCircle, Plus, Trash2, Trophy } from "lucide-react";
import { backend } from "../../lib/backend.js";
import { ETAPAS_LEAD, fmtData, fmtMoeda, fmtWhatsapp, linkWhatsapp, normalizarWhatsapp, ORIGENS_LEAD } from "../../lib/util.js";
import { Botao, Cabecalho, Campo, Modal, Selo, useAcao, confirmar } from "../../components/ui.jsx";
import { NovoCliente } from "./Clientes.jsx";

const ABERTAS = ["novo", "contato", "demonstracao", "proposta"];

// Roteiro curto por etapa, para quem está vendendo (detalhado no plano de vendas).
const DICA = {
  novo: "Responder em até 1 h. Perguntar nº de unidades e maior dor (reservas? comunicação? inadimplência?).",
  contato: "Agendar demonstração de 20 min por vídeo. Enviar o link da página de planos.",
  demonstracao: "Mostrar agenda + chat com WhatsApp + prestadores. Oferecer 14 dias grátis já configurado.",
  proposta: "Retornar em 2 dias. Objeção de preço: anual (2 meses grátis) ou Essencial.",
};

export default function Vendas({ dados, recarregar, usuario }) {
  const [aberto, setAberto] = useState(null);
  const [converter, setConverter] = useState(null);
  const [verFechados, setVerFechados] = useState(false);
  const [arrastando, setArrastando] = useState(null);
  const [rodar] = useAcao();
  const hoje = new Date().toISOString().slice(0, 10);
  const { leads } = dados;
  const mes = hoje.slice(0, 7);
  const abertos = leads.filter((l) => ABERTAS.includes(l.etapa));
  const ganhosMes = leads.filter((l) => l.etapa === "fechado" && l.atualizado_em.slice(0, 7) === mes);
  const colunas = verFechados ? [...ABERTAS, "fechado", "perdido"] : ABERTAS;

  const mover = (l, etapa) => rodar(async () => {
    if (etapa === "fechado" && !l.condominio_id) return setConverter(l);
    await backend.atualizar("leads", l.id, { etapa, atualizado_em: new Date().toISOString() });
    await recarregar();
  });

  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Vendas" sub="Funil de oportunidades — arraste os cartões entre as etapas">
        <label className="check"><input type="checkbox" checked={verFechados} onChange={(e) => setVerFechados(e.target.checked)} /> Mostrar fechados e perdidos</label>
        <Botao icone={Plus} onClick={() => setAberto({ etapa: "novo", origem: "manual", responsavel_id: usuario.id })}>Nova oportunidade</Botao>
      </Cabecalho>
      <div className="grade-kpi kpi-admin">
        <div className="kpi"><span>Em negociação</span><strong>{abertos.length}</strong><small>{fmtMoeda(abertos.reduce((s, l) => s + Number(l.valor_estimado || 0), 0))}/mês em potencial</small></div>
        <div className="kpi"><span>Fechados no mês</span><strong>{ganhosMes.length}</strong><small>+{fmtMoeda(ganhosMes.reduce((s, l) => s + Number(l.valor_estimado || 0), 0))} MRR</small></div>
        <div className="kpi"><span>Retornos atrasados</span><strong>{abertos.filter((l) => l.proximo_contato && l.proximo_contato < hoje).length}</strong><small>{abertos.filter((l) => l.proximo_contato === hoje).length} para hoje</small></div>
        <div className="kpi"><span>Vindos do site</span><strong>{leads.filter((l) => l.origem === "site" && l.criado_em.slice(0, 7) === mes).length}</strong><small>neste mês</small></div>
      </div>

      <div className="kanban">
        {colunas.map((et) => {
          const itens = leads.filter((l) => l.etapa === et);
          return (
            <div key={et} className={`kanban-coluna ${arrastando ? "alvo" : ""}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { const l = leads.find((x) => x.id === arrastando); setArrastando(null); if (l && l.etapa !== et) mover(l, et); }}>
              <div className="kanban-topo">
                <strong>{ETAPAS_LEAD[et]}</strong>
                <span className="sub">{itens.length} · {fmtMoeda(itens.reduce((s, l) => s + Number(l.valor_estimado || 0), 0))}</span>
              </div>
              {DICA[et] && <p className="kanban-dica">{DICA[et]}</p>}
              {itens.map((l) => {
                const atrasado = l.proximo_contato && l.proximo_contato < hoje && ABERTAS.includes(l.etapa);
                return (
                  <div key={l.id} className="kanban-cartao" draggable onDragStart={() => setArrastando(l.id)} onDragEnd={() => setArrastando(null)} onClick={() => setAberto(l)}>
                    <strong>{l.nome_condominio}</strong>
                    <small>{[l.contato_nome, l.cargo].filter(Boolean).join(" · ")}</small>
                    <div className="acoes-linha">
                      {l.unidades ? <Selo>{l.unidades} un.</Selo> : null}
                      {l.valor_estimado ? <Selo cor="verde">{fmtMoeda(l.valor_estimado)}</Selo> : null}
                      <Selo cor="azul">{l.origem}</Selo>
                    </div>
                    {l.proximo_contato && ABERTAS.includes(l.etapa) && <small className={atrasado ? "atrasado" : ""}><CalendarClock size={12} /> {fmtData(`${l.proximo_contato}T12:00`)}</small>}
                    {l.etapa === "perdido" && l.motivo_perda && <small className="sub">{l.motivo_perda}</small>}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {aberto && <EditarLead lead={aberto} planos={dados.planos} aoFechar={() => setAberto(null)} recarregar={recarregar} aoConverter={(l) => { setAberto(null); setConverter(l); }} />}
      {converter && <NovoCliente planos={dados.planos} lead={converter} aoFechar={() => setConverter(null)} aoCriar={recarregar} />}
    </div>
  );
}

function EditarLead({ lead, planos, aoFechar, recarregar, aoConverter }) {
  const [f, setF] = useState({
    nome_condominio: "", contato_nome: "", cargo: "", telefone: "", email: "", cidade: "", unidades: "", plano_interesse: "", valor_estimado: "",
    proximo_contato: "", motivo_perda: "", observacoes: "", ...lead, telefone: lead.telefone ? fmtWhatsapp(normalizarWhatsapp(lead.telefone)) : "",
  });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function salvar() {
    const d = {
      nome_condominio: f.nome_condominio.trim(), contato_nome: f.contato_nome || null, cargo: f.cargo || null, telefone: normalizarWhatsapp(f.telefone),
      email: f.email || null, cidade: f.cidade || null, unidades: f.unidades ? Number(f.unidades) : null, origem: f.origem, etapa: f.etapa,
      plano_interesse: f.plano_interesse || null, valor_estimado: f.valor_estimado ? Number(f.valor_estimado) : null, proximo_contato: f.proximo_contato || null,
      motivo_perda: f.etapa === "perdido" ? f.motivo_perda || null : null, observacoes: f.observacoes || null, responsavel_id: f.responsavel_id || null,
      atualizado_em: new Date().toISOString(),
    };
    const ok = await rodar(async () => {
      if (!d.nome_condominio) throw new Error("Informe o nome do condomínio.");
      if (lead.id) await backend.atualizar("leads", lead.id, d);
      else await backend.inserir("leads", d);
      await recarregar();
      return true;
    }, "Oportunidade salva.");
    if (ok) aoFechar();
  }
  const tel = normalizarWhatsapp(f.telefone);
  return (
    <Modal titulo={lead.id ? lead.nome_condominio : "Nova oportunidade"} aberto largo aoFechar={aoFechar}
      rodape={<>
        {lead.id && <Botao variante="fantasma" icone={Trash2} onClick={() => confirmar("Apagar esta oportunidade?").then((ok) => ok && (rodar(async () => { await backend.remover("leads", lead.id); await recarregar(); aoFechar(); })))}>Apagar</Botao>}
        {tel && <a className="btn btn-whats" target="_blank" rel="noreferrer" href={linkWhatsapp(tel, `Olá ${f.contato_nome || ""}! Aqui é do Condomínio Fácil, tudo bem?`)}><MessageCircle size={16} /> WhatsApp</a>}
        {lead.id && !lead.condominio_id && <Botao variante="secundario" icone={Trophy} onClick={() => aoConverter(lead)}>Fechou! Criar cliente</Botao>}
        <Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>
      </>}>
      <div className="linha">
        <Campo rotulo="Condomínio"><input value={f.nome_condominio} onChange={set("nome_condominio")} /></Campo>
        <Campo rotulo="Cidade"><input value={f.cidade || ""} onChange={set("cidade")} /></Campo>
        <Campo rotulo="Unidades"><input type="number" value={f.unidades ?? ""} onChange={set("unidades")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Contato"><input value={f.contato_nome || ""} onChange={set("contato_nome")} /></Campo>
        <Campo rotulo="Cargo"><input value={f.cargo || ""} onChange={set("cargo")} placeholder="síndico, administradora…" /></Campo>
        <Campo rotulo="WhatsApp"><input value={f.telefone} onChange={set("telefone")} /></Campo>
        <Campo rotulo="E-mail"><input value={f.email || ""} onChange={set("email")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Etapa"><select value={f.etapa} onChange={set("etapa")}>{Object.entries(ETAPAS_LEAD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        <Campo rotulo="Origem"><select value={f.origem} onChange={set("origem")}>{ORIGENS_LEAD.map((o) => <option key={o}>{o}</option>)}</select></Campo>
        <Campo rotulo="Plano de interesse">
          <select value={f.plano_interesse || ""} onChange={(e) => setF({ ...f, plano_interesse: e.target.value, valor_estimado: f.valor_estimado || planos.find((p) => p.id === e.target.value)?.preco_mensal || "" })}>
            <option value="">—</option>{planos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Valor mensal estimado"><input type="number" step="0.01" value={f.valor_estimado ?? ""} onChange={set("valor_estimado")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Próximo contato"><input type="date" value={f.proximo_contato || ""} onChange={set("proximo_contato")} /></Campo>
        {f.etapa === "perdido" && <Campo rotulo="Motivo da perda"><select value={f.motivo_perda || ""} onChange={set("motivo_perda")}><option value="">—</option>{["Preço", "Já usa outro app", "Assembleia não aprovou", "Sem interesse agora", "Sem resposta", "Outro"].map((m) => <option key={m}>{m}</option>)}</select></Campo>}
      </div>
      {DICA[f.etapa] && <div className="alerta alerta-info">Próximo passo: {DICA[f.etapa]}</div>}
      <Campo rotulo="Anotações"><textarea rows={4} value={f.observacoes || ""} onChange={set("observacoes")} /></Campo>
    </Modal>
  );
}
