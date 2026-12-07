import React, { useState } from "react";
import { resumoDependente } from "../components/Dependentes.jsx";
import { Briefcase, Check, Copy, Link2, Pencil, Plus, RefreshCw, Smartphone, Trash2, Unlink, UserX, X } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { diasAte, fmtData, fmtDataHora, fmtMoeda, fmtWhatsapp, limiteTexto, linkWhatsapp, PAPEIS, statusReal, STATUS_ASSINATURA, WHATSAPP_VENDAS } from "../lib/util.js";
import { CartoesPlanos, usePlanos } from "./Planos.jsx";
import { Abas, Avatar, Botao, BotaoCopiar, Cabecalho, Campo, Modal, Selo, Vazio, useAcao, useAviso, confirmar } from "../components/ui.jsx";

export default function Gestao() {
  const { membros } = useApp();
  const [aba, setAba] = useState(window.location.hash.includes("?assinatura") ? "assinatura" : membros.some((m) => m.status === "pendente") ? "pendentes" : "membros");
  return (
    <div className="pagina">
      <Cabecalho titulo="Gestão do condomínio" sub="Cadastros, espaços, convite e integração com WhatsApp" />
      <Abas ativa={aba} aoMudar={setAba} abas={[
        ["pendentes", "Aprovar cadastros", membros.filter((m) => m.status === "pendente").length],
        ["membros", "Moradores e equipe"],
        ["espacos", "Espaços"],
        ["condominio", "Condomínio e convite"],
        ["whatsapp", "Envios WhatsApp"],
        ["administradora", "Administradora"],
        ["assinatura", "Plano e assinatura"],
      ]} />
      {aba === "pendentes" && <Membros status="pendente" />}
      {aba === "membros" && <Membros status="ativo" />}
      {aba === "espacos" && <Espacos />}
      {aba === "condominio" && <DadosCondominio />}
      {aba === "whatsapp" && <EnviosWhatsapp />}
      {aba === "administradora" && <VinculoAdministradora />}
      {aba === "assinatura" && <Assinatura />}
    </div>
  );
}

function Membros({ status }) {
  const { condo, membros, nome, usuario, recarregarMembros } = useApp();
  const ids = membros.map((m) => m.user_id);
  const [privados] = useLista("perfis_privados", { where: [["id", "in", ids]] }, { desligado: !ids.length });
  const [deps] = useLista("dependentes", { where: [["condominio_id", "eq", condo.id]], order: ["criado_em", "asc"] });
  const [busca, setBusca] = useState("");
  const [editar, setEditar] = useState(null);
  const [rodar] = useAcao();
  const lista = membros
    .filter((m) => (status === "ativo" ? m.status !== "pendente" : m.status === "pendente"))
    .filter((m) => `${nome(m.user_id)} ${m.bloco || ""} ${m.unidade || ""}`.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => `${a.bloco}${a.unidade}`.localeCompare(`${b.bloco}${b.unidade}`, "pt-BR", { numeric: true }));
  const contato = (id) => privados.find((p) => p.id === id);
  const mudar = (m, patch, msg) => rodar(() => backend.atualizar("membros", m.id, patch).then(recarregarMembros), msg);

  return (
    <div className="cartao">
      {status === "ativo" && <Campo><input placeholder="Buscar por nome, bloco ou unidade…" value={busca} onChange={(e) => setBusca(e.target.value)} /></Campo>}
      {lista.length === 0 ? <Vazio titulo={status === "pendente" ? "Nenhum cadastro aguardando aprovação" : "Ninguém encontrado"}>{status === "pendente" && `Compartilhe o código ${condo.codigo_convite} com os moradores.`}</Vazio> : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead><tr><th>Pessoa</th><th>Unidade</th><th>Papel</th><th>Contato</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {lista.map((m) => {
                const c = contato(m.user_id);
                return (
                  <tr key={m.id}>
                    <td>
                      <div className="pessoa-celula"><Avatar nome={nome(m.user_id)} tamanho={30} /> {nome(m.user_id)}</div>
                      {deps.some((d) => d.user_id === m.user_id) && (
                        <small className="dep-na-gestao" title="Dependentes cadastrados pelo morador">
                          👪 {deps.filter((d) => d.user_id === m.user_id).map((d) => `${resumoDependente(d)}${d.observacoes ? " 📝" : ""}`).join(" · ")}
                        </small>
                      )}
                    </td>
                    <td>{[m.bloco, m.unidade].filter(Boolean).join("-") || "—"}</td>
                    <td>{PAPEIS[m.papel]}</td>
                    <td><small>{c?.email}<br />{c?.whatsapp ? <>{fmtWhatsapp(c.whatsapp)} {c.whatsapp_optin ? <Selo cor="verde">WA</Selo> : <Selo>sem WA</Selo>}</> : "—"}</small></td>
                    <td><Selo cor={m.status === "ativo" ? "verde" : m.status === "pendente" ? "amarelo" : "vermelho"}>{m.status}</Selo></td>
                    <td className="acoes-celula">
                      {m.status === "pendente" && <>
                        <Botao icone={Check} onClick={() => mudar(m, { status: "ativo" }, "Cadastro aprovado.")}>Aprovar</Botao>
                        <Botao variante="perigo-suave" icone={X} onClick={() => confirmar("Recusar este cadastro?").then((ok) => ok && (rodar(() => backend.remover("membros", m.id).then(recarregarMembros), "Cadastro recusado.")))}>Recusar</Botao>
                      </>}
                      {m.status !== "pendente" && m.user_id !== usuario.id && <>
                        <button className="icone-btn" title="Editar" onClick={() => setEditar(m)}><Pencil size={16} /></button>
                        {m.status === "ativo"
                          ? <button className="icone-btn perigo" title="Bloquear acesso" onClick={() => confirmar(`Bloquear o acesso de ${nome(m.user_id)}?`).then((ok) => ok && (mudar(m, { status: "bloqueado" }, "Acesso bloqueado.")))}><UserX size={16} /></button>
                          : <button className="icone-btn" title="Reativar" onClick={() => mudar(m, { status: "ativo" }, "Acesso reativado.")}><Check size={16} /></button>}
                        <button className="icone-btn perigo" title="Remover do condomínio" onClick={() => confirmar(`Remover ${nome(m.user_id)} do condomínio?`).then((ok) => ok && (rodar(() => backend.remover("membros", m.id).then(recarregarMembros), "Removido.")))}><Trash2 size={16} /></button>
                      </>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {editar && <EditarMembro m={editar} aoFechar={() => setEditar(null)} />}
    </div>
  );
}

function EditarMembro({ m, aoFechar }) {
  const { nome, recarregarMembros } = useApp();
  const [f, setF] = useState({ papel: m.papel, bloco: m.bloco || "", unidade: m.unidade || "" });
  const [rodar, ocupado] = useAcao();
  const salvar = async () => {
    const ok = await rodar(() => backend.atualizar("membros", m.id, { papel: f.papel, bloco: f.bloco || null, unidade: f.unidade || null }).then(() => true), "Alterações salvas.");
    if (ok) { recarregarMembros(); aoFechar(); }
  };
  return (
    <Modal titulo={nome(m.user_id)} aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>}>
      <Campo rotulo="Papel"><select value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })}>{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
      <div className="linha">
        <Campo rotulo="Bloco"><input value={f.bloco} onChange={(e) => setF({ ...f, bloco: e.target.value })} /></Campo>
        <Campo rotulo="Unidade"><input value={f.unidade} onChange={(e) => setF({ ...f, unidade: e.target.value })} /></Campo>
      </div>
    </Modal>
  );
}

const CORES = ["#7c3aed", "#ea580c", "#0284c7", "#16a34a", "#be185d", "#0f766e", "#b45309", "#4f46e5"];

function Espacos() {
  const { condo } = useApp();
  const [areas, , recarregar] = useLista("areas", { where: [["condominio_id", "eq", condo.id]], order: ["nome", "asc"] });
  const [edit, setEdit] = useState(null);
  const [rodar] = useAcao();
  return (
    <>
      <div className="acoes-topo"><Botao icone={Plus} onClick={() => setEdit({})}>Novo espaço</Botao></div>
      {areas.length === 0 ? <div className="cartao"><Vazio titulo="Nenhum espaço cadastrado">Cadastre salão de festas, churrasqueira, piscina, quadra…</Vazio></div> : (
        <div className="grade-cartoes">
          {areas.map((a) => (
            <div key={a.id} className="cartao espaco" style={{ borderTopColor: a.cor }}>
              <div className="cartao-topo">
                <h3>{a.nome} {!a.ativa && <Selo cor="vermelho">Indisponível</Selo>}</h3>
                <div className="acoes-linha">
                  <button className="icone-btn" title="Editar" onClick={() => setEdit(a)}><Pencil size={16} /></button>
                  <button className="icone-btn perigo" title="Apagar" onClick={() => confirmar(`Apagar "${a.nome}" e todas as reservas dele?`).then((ok) => ok && (rodar(() => backend.remover("areas", a.id).then(recarregar), "Espaço apagado.")))}><Trash2 size={16} /></button>
                </div>
              </div>
              <ul className="mini">
                <li>{a.exige_aprovacao ? "Precisa de aprovação" : "Confirmação automática"}</li>
                <li>Antecedência {a.antecedencia_min_horas} h · Máx. {a.duracao_max_horas} h</li>
              </ul>
            </div>
          ))}
        </div>
      )}
      {edit && <EditarEspaco a={edit} aoFechar={() => setEdit(null)} aoSalvar={recarregar} />}
    </>
  );
}

function EditarEspaco({ a, aoFechar, aoSalvar }) {
  const { condo } = useApp();
  const [f, setF] = useState({ nome: "", descricao: "", regras: "", capacidade: "", exige_aprovacao: false, antecedencia_min_horas: 24, duracao_max_horas: 6, ativa: true, cor: CORES[0], ...a });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function salvar() {
    const dados = {
      nome: f.nome.trim(), descricao: f.descricao || null, regras: f.regras || null, capacidade: f.capacidade ? Number(f.capacidade) : null,
      exige_aprovacao: f.exige_aprovacao, antecedencia_min_horas: Number(f.antecedencia_min_horas) || 0, duracao_max_horas: Number(f.duracao_max_horas) || 1, ativa: f.ativa, cor: f.cor,
    };
    const ok = await rodar(async () => {
      if (!dados.nome) throw new Error("Informe o nome do espaço.");
      if (a.id) await backend.atualizar("areas", a.id, dados);
      else await backend.inserir("areas", { ...dados, condominio_id: condo.id });
      return true;
    }, "Espaço salvo.");
    if (ok) { aoSalvar(); aoFechar(); }
  }
  return (
    <Modal titulo={a.id ? "Editar espaço" : "Novo espaço"} aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>}>
      <div className="linha">
        <Campo rotulo="Nome" className="cresce"><input value={f.nome} onChange={set("nome")} placeholder="Salão de festas" /></Campo>
        <Campo rotulo="Capacidade"><input type="number" value={f.capacidade ?? ""} onChange={set("capacidade")} /></Campo>
      </div>
      <Campo rotulo="Descrição"><input value={f.descricao || ""} onChange={set("descricao")} /></Campo>
      <Campo rotulo="Regras de uso"><textarea rows={3} value={f.regras || ""} onChange={set("regras")} placeholder="Horário de silêncio, limpeza, nº de convidados…" /></Campo>
      <div className="linha">
        <Campo rotulo="Antecedência mínima (h)"><input type="number" min={0} value={f.antecedencia_min_horas} onChange={set("antecedencia_min_horas")} /></Campo>
        <Campo rotulo="Duração máxima (h)"><input type="number" min={1} value={f.duracao_max_horas} onChange={set("duracao_max_horas")} /></Campo>
      </div>
      <Campo rotulo="Cor na agenda">
        <div className="cores">{CORES.map((c) => <button key={c} type="button" className={f.cor === c ? "sel" : ""} style={{ background: c }} onClick={() => setF({ ...f, cor: c })} aria-label={c} />)}</div>
      </Campo>
      <label className="check"><input type="checkbox" checked={f.exige_aprovacao} onChange={set("exige_aprovacao")} /> Reservas precisam de aprovação da gestão</label>
      <label className="check"><input type="checkbox" checked={f.ativa} onChange={set("ativa")} /> Disponível para reservas</label>
    </Modal>
  );
}

function DadosCondominio() {
  const { condo, recarregarConta } = useApp();
  const avisar = useAviso();
  const [f, setF] = useState({ nome: condo.nome, endereco: condo.endereco || "", cnpj: condo.cnpj || "" });
  const [rodar, ocupado] = useAcao();
  const link = `${window.location.origin}`;
  const copiar = (t) => navigator.clipboard?.writeText(t).then(() => avisar("Copiado!"));
  const novoCodigo = () => confirmar("Gerar um novo código? O código atual deixará de funcionar.").then((ok) => ok && (rodar(() => backend.atualizar("condominios", condo.id, { codigo_convite: Math.random().toString(36).slice(2, 10).toUpperCase() }).then(recarregarConta), "Novo código gerado.")));
  const textoConvite = `Olá! O ${condo.nome} agora tem app: reservas, comunicados, chat com a gestão e mais.\n1) Acesse ${link}\n2) Crie sua conta\n3) Use o código de convite: ${condo.codigo_convite}`;
  return (
    <div className="grade-2">
      <div className="cartao">
        <h2>Convidar moradores</h2>
        <div className="codigo-convite">
          <span>{condo.codigo_convite}</span>
          <button className="icone-btn" title="Copiar código" onClick={() => copiar(condo.codigo_convite)}><Copy size={18} /></button>
          <button className="icone-btn" title="Gerar novo código" onClick={novoCodigo}><RefreshCw size={18} /></button>
        </div>
        <p className="sub">Quem entrar com este código fica <strong>pendente</strong> até você aprovar em “Aprovar cadastros”.</p>
        <Campo rotulo="Mensagem pronta para enviar no grupo do prédio"><textarea rows={5} readOnly value={textoConvite} /></Campo>
        <div className="acoes-linha">
          <Botao variante="secundario" icone={Copy} onClick={() => copiar(textoConvite)}>Copiar mensagem</Botao>
          <a className="btn btn-whats" href={`https://wa.me/?text=${encodeURIComponent(textoConvite)}`} target="_blank" rel="noreferrer"><Smartphone size={16} /> Enviar no WhatsApp</a>
        </div>
      </div>
      <div className="cartao">
        <h2>Dados do condomínio</h2>
        <Campo rotulo="Nome"><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
        <Campo rotulo="Endereço"><input value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} /></Campo>
        <Campo rotulo="CNPJ"><input value={f.cnpj} onChange={(e) => setF({ ...f, cnpj: e.target.value })} /></Campo>
        <Botao carregando={ocupado} onClick={() => rodar(() => backend.atualizar("condominios", condo.id, { nome: f.nome, endereco: f.endereco || null, cnpj: f.cnpj || null }).then(recarregarConta), "Dados salvos.")}>Salvar</Botao>
      </div>
    </div>
  );
}

// Síndico vincula a administradora (com o código dela) ou desfaz o vínculo.
function VinculoAdministradora() {
  const { condo, vinculo, membros, nome, recarregarConta, recarregarMembros } = useApp();
  const [adm] = useLista("administradoras", { where: [["id", "eq", condo.administradora_id || ""]] }, { desligado: !condo.administradora_id });
  const [codigo, setCodigo] = useState("");
  const [rodar, ocupado] = useAcao();
  const souSindico = ["sindico", "subsindico"].includes(vinculo.papel) && !vinculo.via_administradora;
  const equipe = membros.filter((m) => m.via_administradora);
  const atual = condo.administradora_id ? adm[0] : null;
  async function vincular(e) {
    e.preventDefault();
    await rodar(async () => {
      const n = await backend.rpc("vincular_administradora", { p_condominio: condo.id, p_codigo: codigo });
      setCodigo("");
      await Promise.all([recarregarConta(), recarregarMembros()]);
      return n;
    }, "Administradora vinculada. A equipe dela já tem acesso de gestão.");
  }
  const desvincular = () => confirmar(`Desfazer o vínculo com ${atual?.nome || "a administradora"}? A equipe dela perde o acesso a este condomínio.`).then((ok) =>
    ok && rodar(() => backend.rpc("desvincular_administradora", { p_condominio: condo.id }).then(() => Promise.all([recarregarConta(), recarregarMembros()])), "Vínculo desfeito."));
  return (
    <div className="grade-2">
      <div className="cartao">
        <h2><Briefcase size={18} /> Administradora do condomínio</h2>
        {condo.administradora_id ? (
          <>
            <dl className="detalhes">
              <dt>Empresa</dt><dd><strong>{atual?.nome || "…"}</strong></dd>
              {atual?.cnpj && <><dt>CNPJ</dt><dd>{atual.cnpj}</dd></>}
              {atual?.telefone && <><dt>Telefone</dt><dd>{atual.telefone}</dd></>}
              {atual?.email && <><dt>E-mail</dt><dd>{atual.email}</dd></>}
            </dl>
            <h4>Equipe com acesso de gestão</h4>
            {equipe.length === 0 ? <p className="sub">Ninguém.</p> : (
              <ul className="lista-pessoas">{equipe.map((m) => <li key={m.id}><Avatar nome={nome(m.user_id)} tamanho={28} /><div>{nome(m.user_id)}<small>Administradora</small></div></li>)}</ul>
            )}
            {souSindico && <Botao variante="perigo-suave" icone={Unlink} carregando={ocupado} onClick={desvincular}>Desfazer vínculo</Botao>}
          </>
        ) : souSindico ? (
          <form onSubmit={vincular}>
            <p>Sua administradora usa o Condomínio Fácil? Digite o <strong>código da administradora</strong> (ela encontra em <em>Portal → Dados e código</em>).</p>
            <Campo rotulo="Código da administradora"><input value={codigo} onChange={(e) => setCodigo(e.target.value)} required style={{ textTransform: "uppercase" }} /></Campo>
            <Botao type="submit" icone={Link2} carregando={ocupado}>Vincular administradora</Botao>
          </form>
        ) : <p className="sub">Nenhuma administradora vinculada. Só o síndico ou subsíndico pode vincular.</p>}
      </div>
      <div className="cartao">
        <h2>O que muda ao vincular</h2>
        <ul className="mini">
          <li>A equipe da administradora entra como <strong>gestão</strong> do condomínio: aprova cadastros e reservas, publica comunicados, cuida da equipe e dos documentos.</li>
          <li>A administradora acompanha este condomínio no portal dela, junto com os outros da carteira (pendências, agenda, vencimentos).</li>
          <li>O síndico continua com todo o acesso e pode desfazer o vínculo quando quiser.</li>
          <li>Conversas privadas do chat continuam privadas: só quem participa delas lê.</li>
        </ul>
      </div>
    </div>
  );
}

function EnviosWhatsapp() {
  const { condo, nome } = useApp();
  const [envios] = useLista("whatsapp_envios", { where: [["condominio_id", "eq", condo.id]], order: ["criado_em", "desc"], limit: 200 });
  return (
    <div className="cartao">
      <p className="sub">Cada aviso enviado ao WhatsApp dos moradores (mensagens do chat e comunicados). Só recebe quem cadastrou o número e autorizou.</p>
      {backend.modo === "demo" && <div className="alerta alerta-info">No modo demonstração os envios são simulados. Configure a API do WhatsApp (veja o README) para enviar de verdade.</div>}
      {envios.length === 0 ? <Vazio icone={Smartphone} titulo="Nenhum envio ainda" /> : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead><tr><th>Quando</th><th>Para</th><th>Número</th><th>Origem</th><th>Status</th></tr></thead>
            <tbody>
              {envios.map((e) => (
                <tr key={e.id}>
                  <td>{fmtDataHora(e.criado_em)}</td>
                  <td>{e.destinatario_id ? nome(e.destinatario_id) : "—"}</td>
                  <td>{fmtWhatsapp(e.telefone)}</td>
                  <td>{e.comunicado_id ? "Comunicado" : "Chat"}</td>
                  <td><Selo cor={["enviado", "entregue", "lido"].includes(e.status) ? "verde" : e.status === "erro" ? "vermelho" : "azul"}>{e.status}</Selo>{e.erro && <small className="sub"> {e.erro}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Plano contratado, uso dos limites, faturas e upgrade (visível só para a gestão).
export function Assinatura() {
  const { condo, plano, perfil, privados, recarregarPlano } = useApp();
  const avisar = useAviso();
  const planos = usePlanos();
  const [assinatura] = useLista("assinaturas", { where: [["condominio_id", "eq", condo.id]] });
  const [faturas] = useLista("faturas", { where: [["condominio_id", "eq", condo.id]], order: ["competencia", "desc"] });
  const [rodar] = useAcao();
  const a = assinatura[0];
  const st = statusReal(a || { status: plano.status, teste_ate: plano.teste_ate });
  const [cor, nomeStatus] = STATUS_ASSINATURA[st] || ["cinza", st];
  const uso = (v, lim) => (lim ? Math.min(100, Math.round((v / lim) * 100)) : 0);

  const escolher = (p, anual) => rodar(async () => {
    await backend.rpc("solicitar_contato", {
      p_nome: perfil.nome, p_condominio: condo.nome, p_telefone: privados?.whatsapp || null, p_email: privados?.email || null,
      p_cidade: condo.endereco || null, p_unidades: plano.unidades_em_uso || null, p_cargo: "cliente — mudança de plano",
      p_plano: p.id || null, p_mensagem: `Quer contratar/mudar para ${p.nome}${anual ? " (anual)" : ""}. Plano atual: ${plano.plano_nome || "—"} (${plano.status}).`,
    });
    avisar("Pedido enviado! Nossa equipe vai entrar em contato para concluir.");
    if (WHATSAPP_VENDAS) window.open(linkWhatsapp(WHATSAPP_VENDAS, `Olá! Sou ${perfil.nome}, do ${condo.nome}. Quero contratar o plano ${p.nome}${anual ? " anual" : ""}.`), "_blank");
    recarregarPlano();
  });

  return (
    <div className="pilha">
      <div className="grade-2">
        <div className="cartao">
          <div className="cartao-topo"><h2>Plano {plano.plano_nome || "—"}</h2><Selo cor={cor}>{nomeStatus}</Selo></div>
          {st === "teste" && <p>Teste grátis até <strong>{fmtData(plano.teste_ate)}</strong> ({Math.max(0, diasAte(plano.teste_ate))} dias). Escolha um plano abaixo para continuar sem interrupção.</p>}
          {a && <dl className="detalhes">
            <dt>Mensalidade</dt><dd>{fmtMoeda(a.valor_mensal)}{a.ciclo === "anual" ? " (cobrança anual)" : ""}</dd>
            <dt>Vencimento</dt><dd>todo dia {a.dia_vencimento}</dd>
          </dl>}
          <div className="uso">
            <span>Unidades: {plano.unidades_em_uso ?? 0} de {limiteTexto(plano.limite_unidades, "")}</span>
            {plano.limite_unidades ? <div className="barra"><i style={{ width: `${uso(plano.unidades_em_uso, plano.limite_unidades)}%` }} /></div> : null}
            <span>WhatsApp no mês: {plano.whatsapp_mes ?? 0} de {limiteTexto(plano.limite_whatsapp_mes, "")}</span>
            {plano.limite_whatsapp_mes ? <div className="barra"><i style={{ width: `${uso(plano.whatsapp_mes, plano.limite_whatsapp_mes)}%` }} /></div> : null}
            <span>Câmeras: {limiteTexto(plano.limite_cameras, "")}</span>
          </div>
        </div>
        <div className="cartao">
          <h2>Faturas</h2>
          {faturas.length === 0 ? <Vazio titulo="Nenhuma fatura ainda" /> : (
            <table className="tabela">
              <tbody>
                {faturas.slice(0, 8).map((f) => (
                  <tr key={f.id}>
                    <td>{new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" }).format(new Date(`${f.competencia}T12:00`))}</td>
                    <td>{fmtMoeda(f.valor)}</td>
                    <td>vence {fmtData(`${f.vencimento}T12:00`)}</td>
                    <td><Selo cor={{ paga: "verde", vencida: "vermelho", aberta: "azul", estornada: "roxo" }[f.status] || "cinza"}>{f.status}</Selo>{f.status === "paga" && f.forma_pagamento && <small className="sub">{f.forma_pagamento}</small>}</td>
                    <td className="acoes-celula">
                      {["aberta", "vencida"].includes(f.status) && f.link_pagamento && <a className="btn btn-primario" href={f.link_pagamento} target="_blank" rel="noreferrer" title="Boleto, PIX ou cartão">Pagar</a>}
                      {["aberta", "vencida"].includes(f.status) && f.pix_copia_cola && <BotaoCopiar texto={f.pix_copia_cola} rotulo="PIX" icone={Copy} titulo="PIX copia e cola" aviso="Código PIX copiado. Cole no app do seu banco." />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <h2>Mudar de plano</h2>
      {planos ? <CartoesPlanos planos={planos} atual={st === "ativa" || st === "inadimplente" ? plano.plano_id : null} aoEscolher={escolher} textoBotao={st === "ativa" ? "Mudar para este" : "Contratar"} /> : null}
    </div>
  );
}
