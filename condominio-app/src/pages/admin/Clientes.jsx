import React, { useState } from "react";
import { Check, Copy, MessageCircle, Plus, Search } from "lucide-react";
import { backend } from "../../lib/backend.js";
import { useLista } from "../../lib/hooks.js";
import {
  dataISO, diasAte, fmtData, fmtMoeda, fmtRelativo, fmtWhatsapp, linkWhatsapp, normalizarWhatsapp, ORIGENS_LEAD, PAPEIS,
} from "../../lib/util.js";
import { Abas, Botao, Cabecalho, Campo, Modal, Selo, Vazio, useAcao, useAviso, confirmar } from "../../components/ui.jsx";
import { SeloStatus } from "./Painel.jsx";
import { Faturas } from "./Financeiro.jsx";

const FILTROS = [["todos", "Todos"], ["ativa", "Ativos"], ["teste", "Em teste"], ["teste_expirado", "Teste expirado"], ["inadimplente", "Inadimplentes"], ["suspensa", "Suspensos"], ["cancelada", "Cancelados"]];

export default function Clientes({ dados, recarregar }) {
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState(null);
  const [novo, setNovo] = useState(false);
  const lista = dados.clientes
    .filter((c) => filtro === "todos" || c.status === filtro)
    .filter((c) => `${c.nome} ${c.endereco || ""} ${c.assinatura?.responsavel_nome || ""} ${c.administradora?.nome || ""}`.toLowerCase().includes(busca.toLowerCase()));
  const atual = dados.clientes.find((c) => c.id === aberto);

  return (
    <div className="pagina">
      <Cabecalho titulo="Clientes" sub={`${dados.clientes.length} condomínios na plataforma`}>
        <Botao icone={Plus} onClick={() => setNovo(true)}>Novo cliente</Botao>
      </Cabecalho>
      <Abas ativa={filtro} aoMudar={setFiltro} abas={FILTROS.map(([k, n]) => [k, n, k === "todos" ? null : dados.clientes.filter((c) => c.status === k).length])} />
      <div className="filtros"><div className="input-icone cresce"><Search size={16} /><input placeholder="Buscar condomínio, endereço ou responsável…" value={busca} onChange={(e) => setBusca(e.target.value)} /></div></div>
      <div className="cartao">
        {lista.length === 0 ? <Vazio titulo="Nenhum cliente neste filtro" /> : (
          <div className="tabela-rolagem">
            <table className="tabela clicavel">
              <thead><tr><th>Condomínio</th><th>Plano</th><th>Situação</th><th>Mensalidade</th><th>Unidades</th><th>Usuários</th><th>Última atividade</th><th>Cliente desde</th></tr></thead>
              <tbody>
                {lista.map((c) => {
                  const lim = c.plano?.limite_unidades;
                  const uso = c.metricas.unidades || 0;
                  return (
                    <tr key={c.id} onClick={() => setAberto(c.id)}>
                      <td><strong>{c.nome}</strong><small className="sub">{c.assinatura?.responsavel_nome}</small>{c.administradora && <small className="sub"> · via {c.administradora.nome}</small>}</td>
                      <td>{c.plano?.nome || "—"}</td>
                      <td>
                        <SeloStatus status={c.status} />
                        {c.status === "teste" && <small className="sub">{diasAte(c.assinatura.teste_ate)} dia(s) restantes</small>}
                      </td>
                      <td>{c.assinatura ? fmtMoeda(c.assinatura.valor_mensal) : "—"}{c.assinatura?.ciclo === "anual" && <small className="sub">anual</small>}</td>
                      <td>{uso}{lim ? ` / ${lim}` : ""}{lim && uso / lim >= 0.9 && <Selo cor="amarelo">upgrade</Selo>}</td>
                      <td>{c.metricas.membros_ativos || 0}{c.metricas.pendentes ? <Selo cor="amarelo">+{c.metricas.pendentes}</Selo> : null}</td>
                      <td>{c.metricas.ultima_atividade ? fmtRelativo(c.metricas.ultima_atividade) : <span className="sub">sem uso</span>}</td>
                      <td>{c.assinatura ? fmtData(c.assinatura.criado_em) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {atual && <ClienteDetalhe c={atual} dados={dados} aoFechar={() => setAberto(null)} recarregar={recarregar} />}
      {novo && <NovoCliente planos={dados.planos} aoFechar={() => setNovo(false)} aoCriar={recarregar} />}
    </div>
  );
}

function ClienteDetalhe({ c, dados, aoFechar, recarregar }) {
  const [aba, setAba] = useState("assinatura");
  return (
    <Modal titulo={c.nome} aberto largo aoFechar={aoFechar}>
      <div className="acoes-linha"><SeloStatus status={c.status} /> <span className="sub">{c.endereco}</span></div>
      <Abas ativa={aba} aoMudar={setAba} abas={[["assinatura", "Assinatura"], ["faturas", "Faturas"], ["membros", "Usuários", c.metricas.pendentes], ["uso", "Uso"], ["dados", "Dados e convite"]]} />
      {aba === "assinatura" && <EditarAssinatura c={c} planos={dados.planos} recarregar={recarregar} />}
      {aba === "faturas" && <Faturas faturas={dados.faturas.filter((f) => f.condominio_id === c.id)} clientes={dados.clientes} recarregar={recarregar} condominioId={c.id} />}
      {aba === "membros" && <Membros c={c} recarregar={recarregar} />}
      {aba === "uso" && (
        <dl className="detalhes">
          <dt>Usuários ativos</dt><dd>{c.metricas.membros_ativos || 0}</dd>
          <dt>Unidades</dt><dd>{c.metricas.unidades || 0}{c.plano?.limite_unidades ? ` de ${c.plano.limite_unidades}` : ""}</dd>
          <dt>Mensagens (30 dias)</dt><dd>{c.metricas.mensagens_30d || 0}</dd>
          <dt>Reservas (30 dias)</dt><dd>{c.metricas.reservas_30d || 0}</dd>
          <dt>Ocorrências abertas</dt><dd>{c.metricas.ocorrencias_abertas || 0}</dd>
          <dt>WhatsApp no mês</dt><dd>{c.metricas.whatsapp_mes || 0}{c.plano?.limite_whatsapp_mes ? ` de ${c.plano.limite_whatsapp_mes}` : ""}</dd>
          <dt>Última atividade</dt><dd>{c.metricas.ultima_atividade ? fmtRelativo(c.metricas.ultima_atividade) : "nunca"}</dd>
          <dt>Privacidade</dt><dd className="sub">A plataforma vê só números de uso — nunca o conteúdo das mensagens, reservas ou câmeras.</dd>
        </dl>
      )}
      {aba === "dados" && <DadosConvite c={c} recarregar={recarregar} />}
    </Modal>
  );
}

function EditarAssinatura({ c, planos, recarregar }) {
  const a = c.assinatura || {};
  const [f, setF] = useState({
    plano_id: a.plano_id || "profissional", status: a.status || "teste", valor_mensal: a.valor_mensal ?? "", ciclo: a.ciclo || "mensal",
    dia_vencimento: a.dia_vencimento || 10, teste_ate: a.teste_ate ? dataISO(a.teste_ate) : "", responsavel_nome: a.responsavel_nome || "",
    responsavel_email: a.responsavel_email || "", responsavel_telefone: a.responsavel_telefone ? fmtWhatsapp(a.responsavel_telefone) : "",
    documento: a.documento || "", origem: a.origem || "", observacoes: a.observacoes || "",
  });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const salvar = (extra = {}, msg = "Assinatura atualizada.") => {
    const g = { ...f, ...extra };
    const patch = {
      plano_id: g.plano_id, status: g.status, valor_mensal: Number(g.valor_mensal) || 0, ciclo: g.ciclo, dia_vencimento: Number(g.dia_vencimento) || 10,
      teste_ate: g.teste_ate ? new Date(`${g.teste_ate}T23:59:00`).toISOString() : null, responsavel_nome: g.responsavel_nome || null,
      responsavel_email: g.responsavel_email || null, responsavel_telefone: normalizarWhatsapp(g.responsavel_telefone), documento: g.documento || null,
      origem: g.origem || null, observacoes: g.observacoes || null, atualizado_em: new Date().toISOString(),
      cancelado_em: g.status === "cancelada" ? a.cancelado_em || new Date().toISOString() : null,
    };
    setF(g);
    return rodar(async () => {
      if (c.assinatura) await backend.atualizar("assinaturas", c.id, patch, "condominio_id");
      else await backend.inserir("assinaturas", { ...patch, condominio_id: c.id });
      await recarregar();
    }, msg);
  };
  const prorrogar = () => {
    const base = f.teste_ate && new Date(f.teste_ate) > new Date() ? new Date(`${f.teste_ate}T12:00`) : new Date();
    base.setDate(base.getDate() + 7);
    salvar({ status: "teste", teste_ate: dataISO(base) }, "Teste prorrogado por 7 dias.");
  };
  const plano = planos.find((p) => p.id === f.plano_id);

  return (
    <>
      <div className="acoes-linha acoes-rapidas">
        <Botao icone={Check} carregando={ocupado} onClick={() => salvar({ status: "ativa" }, "Assinatura ativada.")}>Ativar (cliente pagou)</Botao>
        <Botao variante="secundario" carregando={ocupado} onClick={prorrogar}>Prorrogar teste +7 dias</Botao>
        <Botao variante="perigo-suave" carregando={ocupado} onClick={() => confirmar("Suspender o acesso deste condomínio?").then((ok) => ok && (salvar({ status: "suspensa" }, "Acesso suspenso.")))}>Suspender</Botao>
        <Botao variante="fantasma" carregando={ocupado} onClick={() => confirmar("Cancelar a assinatura?").then((ok) => ok && (salvar({ status: "cancelada" }, "Assinatura cancelada.")))}>Cancelar</Botao>
      </div>
      <div className="linha">
        <Campo rotulo="Plano">
          <select value={f.plano_id} onChange={(e) => { const p = planos.find((x) => x.id === e.target.value); setF({ ...f, plano_id: e.target.value, valor_mensal: p?.preco_mensal ?? f.valor_mensal }); }}>
            {planos.map((p) => <option key={p.id} value={p.id}>{p.nome} — {fmtMoeda(p.preco_mensal)}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Situação">
          <select value={f.status} onChange={set("status")}>{["teste", "ativa", "inadimplente", "suspensa", "cancelada"].map((s) => <option key={s}>{s}</option>)}</select>
        </Campo>
        {f.status === "teste" && <Campo rotulo="Teste até"><input type="date" value={f.teste_ate} onChange={set("teste_ate")} /></Campo>}
      </div>
      <div className="linha">
        <Campo rotulo="Mensalidade negociada (R$)" dica={plano && Number(f.valor_mensal) < plano.preco_mensal ? `Desconto de ${(100 - (f.valor_mensal / plano.preco_mensal) * 100).toFixed(0)}% sobre a tabela` : null}>
          <input type="number" step="0.01" value={f.valor_mensal} onChange={set("valor_mensal")} />
        </Campo>
        <Campo rotulo="Cobrança"><select value={f.ciclo} onChange={set("ciclo")}><option value="mensal">Mensal</option><option value="anual">Anual (10× a mensalidade)</option></select></Campo>
        <Campo rotulo="Dia do vencimento"><input type="number" min={1} max={28} value={f.dia_vencimento} onChange={set("dia_vencimento")} /></Campo>
      </div>
      <h4>Responsável financeiro</h4>
      <div className="linha">
        <Campo rotulo="Nome"><input value={f.responsavel_nome} onChange={set("responsavel_nome")} /></Campo>
        <Campo rotulo="E-mail"><input type="email" value={f.responsavel_email} onChange={set("responsavel_email")} /></Campo>
        <Campo rotulo="WhatsApp"><input value={f.responsavel_telefone} onChange={set("responsavel_telefone")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="CNPJ do condomínio"><input value={f.documento} onChange={set("documento")} /></Campo>
        <Campo rotulo="Origem da venda"><select value={f.origem} onChange={set("origem")}><option value="">—</option>{[...ORIGENS_LEAD, "cadastro no app", "administradora parceira"].map((o) => <option key={o}>{o}</option>)}</select></Campo>
      </div>
      <Campo rotulo="Observações internas"><textarea rows={2} value={f.observacoes} onChange={set("observacoes")} /></Campo>
      <div className="acoes-linha">
        <Botao carregando={ocupado} onClick={() => salvar()}>Salvar</Botao>
        {a.responsavel_telefone && <a className="btn btn-whats" target="_blank" rel="noreferrer" href={linkWhatsapp(a.responsavel_telefone, `Olá ${a.responsavel_nome || ""}! Aqui é do Condomínio Fácil.`)}><MessageCircle size={16} /> Falar com responsável</a>}
      </div>
    </>
  );
}

function Membros({ c, recarregar }) {
  const [membros, , recM] = useLista("membros", { where: [["condominio_id", "eq", c.id]] });
  const ids = membros.map((m) => m.user_id);
  const [perfis] = useLista("perfis", { where: [["id", "in", ids]] }, { desligado: !ids.length });
  const [contatos] = useLista("perfis_privados", { where: [["id", "in", ids]] }, { desligado: !ids.length });
  const [rodar] = useAcao();
  const nome = (id) => perfis.find((p) => p.id === id)?.nome || "—";
  const contato = (id) => contatos.find((p) => p.id === id);
  const ordem = ["sindico", "subsindico", "administradora"];
  const lista = [...membros].sort((a, b) => (a.status === "pendente" ? -1 : 0) - (b.status === "pendente" ? -1 : 0) || (ordem.includes(b.papel) ? 1 : 0) - (ordem.includes(a.papel) ? 1 : 0));
  if (!membros.length) return <Vazio titulo="Nenhum usuário ainda">Envie o código de convite ao síndico (aba “Dados e convite”).</Vazio>;
  return (
    <div className="tabela-rolagem">
      <p className="sub">Suporte: use para aprovar o primeiro síndico ou ajudar quando a gestão não consegue acessar.</p>
      <table className="tabela">
        <thead><tr><th>Nome</th><th>Papel</th><th>Unidade</th><th>Contato</th><th>Situação</th><th /></tr></thead>
        <tbody>
          {lista.map((m) => {
            const ct = contato(m.user_id);
            return (
              <tr key={m.id}>
                <td>{nome(m.user_id)}</td><td>{PAPEIS[m.papel]}</td><td>{[m.bloco, m.unidade].filter(Boolean).join("-") || "—"}</td>
                <td><small>{ct?.email}<br />{ct?.whatsapp && fmtWhatsapp(ct.whatsapp)}</small></td>
                <td><Selo cor={m.status === "ativo" ? "verde" : m.status === "pendente" ? "amarelo" : "vermelho"}>{m.status}</Selo></td>
                <td className="acoes-celula">
                  {m.status !== "ativo" && <Botao onClick={() => rodar(async () => { await backend.atualizar("membros", m.id, { status: "ativo" }); await recM(); await recarregar(); }, "Usuário aprovado.")}>Aprovar</Botao>}
                  {m.status === "ativo" && <Botao variante="fantasma" onClick={() => confirmar("Bloquear este usuário?").then((ok) => ok && (rodar(async () => { await backend.atualizar("membros", m.id, { status: "bloqueado" }); await recM(); }, "Bloqueado.")))}>Bloquear</Botao>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function textoBoasVindas(nome, codigo) {
  return `Olá! Seja bem-vindo(a) ao Condomínio Fácil 🎉\n\nO ${nome} já está cadastrado. Para começar:\n1) Acesse ${window.location.origin}\n2) Crie sua conta\n3) Escolha "Tenho um código de convite" e use: ${codigo}\n4) Selecione "Síndico(a)" — nós liberamos o seu acesso\n\nDepois é só convidar os moradores com o mesmo código. Qualquer dúvida, estamos aqui!`;
}

function DadosConvite({ c, recarregar }) {
  const avisar = useAviso();
  const [f, setF] = useState({ nome: c.nome, endereco: c.endereco || "" });
  const [rodar, ocupado] = useAcao();
  const texto = textoBoasVindas(c.nome, c.codigo_convite);
  const tel = c.assinatura?.responsavel_telefone;
  return (
    <div className="grade-2">
      <div>
        <Campo rotulo="Nome"><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
        <Campo rotulo="Endereço"><input value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} /></Campo>
        <Botao carregando={ocupado} onClick={() => rodar(async () => { await backend.atualizar("condominios", c.id, { nome: f.nome, endereco: f.endereco || null }); await recarregar(); }, "Dados salvos.")}>Salvar</Botao>
      </div>
      <div>
        <div className="codigo-convite"><span>{c.codigo_convite}</span><button className="icone-btn" onClick={() => navigator.clipboard?.writeText(c.codigo_convite).then(() => avisar("Copiado!"))}><Copy size={18} /></button></div>
        <Campo rotulo="Mensagem de boas-vindas para o síndico"><textarea rows={7} readOnly value={texto} /></Campo>
        <div className="acoes-linha">
          <Botao variante="secundario" icone={Copy} onClick={() => navigator.clipboard?.writeText(texto).then(() => avisar("Copiado!"))}>Copiar</Botao>
          <a className="btn btn-whats" target="_blank" rel="noreferrer" href={tel ? linkWhatsapp(tel, texto) : `https://wa.me/?text=${encodeURIComponent(texto)}`}><MessageCircle size={16} /> Enviar no WhatsApp</a>
        </div>
      </div>
    </div>
  );
}

export function NovoCliente({ planos, aoFechar, aoCriar, lead }) {
  const [f, setF] = useState({
    nome: lead?.nome_condominio || "", endereco: lead?.cidade || "", plano: lead?.plano_interesse || "profissional", status: "teste", teste_dias: 14,
    valor: lead?.valor_estimado ?? planos.find((p) => p.id === (lead?.plano_interesse || "profissional"))?.preco_mensal ?? "",
    responsavel_nome: lead?.contato_nome || "", responsavel_email: lead?.email || "", responsavel_telefone: lead?.telefone ? fmtWhatsapp(normalizarWhatsapp(lead.telefone)) : "", origem: lead?.origem || "manual",
  });
  const [criado, setCriado] = useState(null);
  const [rodar, ocupado] = useAcao();
  const avisar = useAviso();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function criar() {
    const r = await rodar(() => backend.rpc("admin_criar_condominio", {
      p_nome: f.nome, p_endereco: f.endereco || null, p_plano: f.plano, p_status: f.status, p_valor: Number(f.valor) || null, p_teste_dias: Number(f.teste_dias) || 14,
      p_responsavel_nome: f.responsavel_nome || null, p_responsavel_email: f.responsavel_email || null, p_responsavel_telefone: normalizarWhatsapp(f.responsavel_telefone),
      p_origem: f.origem || null, p_lead: lead?.id || null,
    }), "Cliente criado!");
    if (r) { setCriado(r); aoCriar(); }
  }
  if (criado) {
    const texto = textoBoasVindas(f.nome, criado.codigo_convite);
    const tel = normalizarWhatsapp(f.responsavel_telefone);
    return (
      <Modal titulo="Cliente criado" aberto aoFechar={aoFechar}>
        <p>Envie ao síndico o código de convite. Quando ele se cadastrar como síndico, aprove o acesso em <strong>Clientes → Usuários</strong>.</p>
        <div className="codigo-convite"><span>{criado.codigo_convite}</span></div>
        <Campo rotulo="Mensagem de boas-vindas"><textarea rows={7} readOnly value={texto} /></Campo>
        <div className="acoes-linha">
          <Botao variante="secundario" icone={Copy} onClick={() => navigator.clipboard?.writeText(texto).then(() => avisar("Copiado!"))}>Copiar</Botao>
          <a className="btn btn-whats" target="_blank" rel="noreferrer" href={tel ? linkWhatsapp(tel, texto) : `https://wa.me/?text=${encodeURIComponent(texto)}`}><MessageCircle size={16} /> Enviar no WhatsApp</a>
        </div>
      </Modal>
    );
  }
  return (
    <Modal titulo={lead ? `Converter "${lead.nome_condominio}" em cliente` : "Novo cliente"} aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={criar}>Criar cliente</Botao>}>
      <div className="linha">
        <Campo rotulo="Condomínio"><input value={f.nome} onChange={set("nome")} /></Campo>
        <Campo rotulo="Endereço / cidade"><input value={f.endereco} onChange={set("endereco")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Plano"><select value={f.plano} onChange={(e) => setF({ ...f, plano: e.target.value, valor: planos.find((p) => p.id === e.target.value)?.preco_mensal })}>{planos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
        <Campo rotulo="Mensalidade (R$)"><input type="number" step="0.01" value={f.valor} onChange={set("valor")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Começa como"><select value={f.status} onChange={set("status")}><option value="teste">Teste grátis</option><option value="ativa">Ativo (já pagou)</option></select></Campo>
        {f.status === "teste" && <Campo rotulo="Dias de teste"><input type="number" min={1} max={90} value={f.teste_dias} onChange={set("teste_dias")} /></Campo>}
        <Campo rotulo="Origem"><select value={f.origem} onChange={set("origem")}>{ORIGENS_LEAD.map((o) => <option key={o}>{o}</option>)}</select></Campo>
      </div>
      <h4>Responsável (síndico / financeiro)</h4>
      <div className="linha">
        <Campo rotulo="Nome"><input value={f.responsavel_nome} onChange={set("responsavel_nome")} /></Campo>
        <Campo rotulo="WhatsApp"><input value={f.responsavel_telefone} onChange={set("responsavel_telefone")} /></Campo>
      </div>
      <Campo rotulo="E-mail"><input type="email" value={f.responsavel_email} onChange={set("responsavel_email")} /></Campo>
    </Modal>
  );
}
