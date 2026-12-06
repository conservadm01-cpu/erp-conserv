import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowLeft, Briefcase, Building2, CalendarDays, ClipboardList, ExternalLink, FileText, KeyRound, LayoutGrid,
  LogOut, Megaphone, Menu, PlayCircle, Plus, Send, Settings, Trash2, Users,
} from "lucide-react";
import { backend } from "../../lib/backend.js";
import { AppCtx } from "../../lib/contexto.js";
import { dataISO, fmtDataCurta, fmtDataHora, fmtHora, fmtRelativo, STATUS_ASSINATURA, TIPOS_SERVICO } from "../../lib/util.js";
import { CATEGORIAS_DOCUMENTO } from "../../lib/rotinas.js";
import { EditarDocumento, situacaoValidade } from "../Documentos.jsx";
import Tutoriais from "../Tutoriais.jsx";
import { Avatar, Botao, BotaoCopiar, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, confirmar, useAcao } from "../../components/ui.jsx";

export const PAPEIS_ADM = { dono: "Dono(a)", gerente: "Gerente de carteira", assistente: "Assistente" };

const statusPainel = (c) => (c.status === "teste" && c.teste_ate && new Date(c.teste_ate) < new Date() ? "teste_expirado" : c.status);

export default function PortalAdministradora({ usuario, perfil, vinculosAdm, administradoras, temCondominio, abrirCondominio, recarregarConta, papelAdmin }) {
  const rotaAtual = () => window.location.hash.replace(/^#\/?/, "").split("/")[1] || "carteira";
  const [rota, setRota] = useState(rotaAtual);
  const [menu, setMenu] = useState(false);
  const [admId, setAdmId] = useState(() => vinculosAdm[0]?.administradora_id);
  const adm = administradoras.find((a) => a.id === admId) || administradoras[0];
  const papel = vinculosAdm.find((v) => v.administradora_id === adm?.id)?.papel;
  const [painel, setPainel] = useState(null);

  useEffect(() => {
    const f = () => setRota(rotaAtual());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const ir = (r) => { window.location.hash = `/adm/${r}`; setMenu(false); };

  const carregarPainel = useCallback(() => adm && backend.rpc("painel_administradora", { p_adm: adm.id }).then(setPainel).catch(() => setPainel([])), [adm]);
  useEffect(() => { setPainel(null); carregarPainel(); }, [carregarPainel]);

  const ctx = useMemo(() => ({ usuario, perfil, adm, papel, painel: painel || [], recarregarPainel: carregarPainel, recarregarConta, abrirCondominio, ir }),
    [usuario, perfil, adm, papel, painel, carregarPainel, recarregarConta, abrirCondominio]);
  if (!adm) return <Carregando />;

  const pendencias = (painel || []).reduce((s, c) => s + c.cadastros_pendentes + c.reservas_pendentes + c.docs_vencidos, 0);
  const itens = [
    ["carteira", "Carteira", LayoutGrid, pendencias],
    ["agenda", "Agenda consolidada", CalendarDays],
    ["comunicados", "Comunicado em massa", Megaphone],
    ["documentos", "Documentos e vencimentos", FileText, (painel || []).reduce((s, c) => s + c.docs_vencidos, 0)],
    ["equipe", "Equipe", Users],
    ["dados", "Dados e código", Settings],
    ["tutoriais", "Tutoriais em vídeo", PlayCircle],
  ];
  const paginas = { carteira: Carteira, agenda: AgendaConsolidada, comunicados: ComunicadoMassa, documentos: DocumentosCarteira, equipe: EquipeAdm, dados: DadosAdm, tutoriais: TutoriaisAdm };
  const Pagina = paginas[rota] || Carteira;

  return (
    <AppCtx.Provider value={ctx}>
      <div className="layout layout-admin layout-adm">
        <aside className={`lateral ${menu ? "aberta" : ""}`}>
          <div className="marca">
            <Briefcase size={22} />
            <div>
              <strong>{adm.nome}</strong>
              {administradoras.length > 1 ? (
                <select value={adm.id} onChange={(e) => setAdmId(e.target.value)} aria-label="Trocar de administradora">
                  {administradoras.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                </select>
              ) : <small>Portal da administradora</small>}
            </div>
          </div>
          <nav>
            {itens.map(([id, nome, Icone, n]) => (
              <button key={id} className={rota === id ? "ativo" : ""} onClick={() => ir(id)}>
                <Icone size={19} /> <span>{nome}</span>{n ? <span className="contador">{n}</span> : null}
              </button>
            ))}
            {temCondominio && <button onClick={() => (window.location.hash = "/inicio")}><ArrowLeft size={19} /> <span>Ir para um condomínio</span></button>}
            {papelAdmin && <button onClick={() => (window.location.hash = "/admin")}><ArrowLeft size={19} /> <span>Administração do app</span></button>}
          </nav>
          <div className="lateral-rodape">
            <Avatar nome={perfil.nome} tamanho={34} />
            <div className="quem"><strong>{perfil.nome}</strong><small>{PAPEIS_ADM[papel]}</small></div>
            <button className="icone-btn" title="Sair" aria-label="Sair" onClick={() => backend.auth.sair()}><LogOut size={18} /></button>
          </div>
        </aside>
        {menu && <div className="lateral-fundo" onClick={() => setMenu(false)} />}
        <main className="conteudo">
          <button className="icone-btn so-mobile botao-menu" onClick={() => setMenu(true)} aria-label="Menu"><Menu /></button>
          {!painel ? <Carregando /> : <Pagina />}
        </main>
      </div>
    </AppCtx.Provider>
  );
}

const usePortal = () => React.useContext(AppCtx);
const TutoriaisAdm = () => <Tutoriais papeis={["administradora", "gestao"]} />;

// ---------------------------------------------------------------------
// Carteira: todos os condomínios e o que precisa de atenção
// ---------------------------------------------------------------------
function Carteira() {
  const { painel, papel, abrirCondominio, ir } = usePortal();
  const [novo, setNovo] = useState(false);
  const soma = (k) => painel.reduce((s, c) => s + (c[k] || 0), 0);
  const ordenados = [...painel].sort((a, b) => atencao(b) - atencao(a) || a.nome.localeCompare(b.nome, "pt-BR"));

  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Carteira de condomínios" sub="Tudo o que precisa de atenção, em todos os condomínios que você administra">
        {papel !== "assistente" && <Botao icone={Plus} onClick={() => setNovo(true)}>Cadastrar condomínio</Botao>}
      </Cabecalho>
      <div className="grade-kpi kpi-admin">
        <div className="kpi"><span>Condomínios</span><strong>{painel.length}</strong><small>{soma("unidades")} unidades no app</small></div>
        <div className="kpi"><span>Aguardando aprovação</span><strong>{soma("cadastros_pendentes") + soma("reservas_pendentes")}</strong><small>{soma("cadastros_pendentes")} cadastros · {soma("reservas_pendentes")} reservas</small></div>
        <div className="kpi"><span>Ocorrências abertas</span><strong>{soma("ocorrencias_abertas")}</strong></div>
        <div className="kpi"><span>Tarefas da equipe sem registro</span><strong>{soma("tarefas_atrasadas")}</strong><small>últimos 7 dias</small></div>
        <div className="kpi"><span>Documentos</span><strong>{soma("docs_vencidos")}</strong><small>vencidos · {soma("docs_vencendo")} vencem em 60 dias</small></div>
      </div>
      {painel.length === 0 ? (
        <Vazio icone={Building2} titulo="Nenhum condomínio na carteira ainda">
          Cadastre um condomínio aqui ou peça ao síndico de um condomínio que já usa o app para vincular sua administradora em <strong>Gestão → Administradora</strong>, usando o código em <button className="link" onClick={() => ir("dados")}>Dados e código</button>.
        </Vazio>
      ) : (
        <div className="grade-cartoes grade-carteira">
          {ordenados.map((c) => {
            const st = statusPainel(c);
            const [cor, rotulo] = STATUS_ASSINATURA[st] || ["cinza", st];
            const alertas = [
              c.cadastros_pendentes && [`${c.cadastros_pendentes} cadastro(s) para aprovar`, "amarelo"],
              c.reservas_pendentes && [`${c.reservas_pendentes} reserva(s) para aprovar`, "amarelo"],
              c.ocorrencias_abertas && [`${c.ocorrencias_abertas} ocorrência(s) aberta(s)`, "amarelo"],
              c.tarefas_atrasadas && [`${c.tarefas_atrasadas} tarefa(s) da equipe sem registro`, "vermelho"],
              c.docs_vencidos && [`${c.docs_vencidos} documento(s) vencido(s)`, "vermelho"],
              c.docs_vencendo && [`${c.docs_vencendo} documento(s) vencendo`, "amarelo"],
            ].filter(Boolean);
            return (
              <div key={c.id} className="cartao condo-carteira">
                <div className="cartao-topo">
                  <div><strong>{c.nome}</strong><br /><small className="sub">{c.endereco || "—"}</small></div>
                  <Selo cor={cor}>{rotulo}</Selo>
                </div>
                <dl className="detalhes">
                  <dt>Síndico(a)</dt><dd>{c.sindico || <span className="sub">não cadastrado</span>}</dd>
                  <dt>Plano</dt><dd>{c.plano_nome || "—"} · {c.unidades} unidade(s)</dd>
                  <dt>Próximos 7 dias</dt><dd>{c.servicos_7d} serviço(s) agendado(s)</dd>
                  <dt>Convite</dt><dd><code>{c.codigo_convite}</code></dd>
                </dl>
                {alertas.length ? (
                  <ul className="alertas-condo">{alertas.map(([t, cr]) => <li key={t}><Selo cor={cr}>!</Selo> {t}</li>)}</ul>
                ) : <p className="sub">Tudo em dia.</p>}
                <div className="acoes-linha">
                  <span className="cresce" />
                  {c.liberado
                    ? <Botao icone={ExternalLink} onClick={() => abrirCondominio(c.id)}>Abrir condomínio</Botao>
                    : <small className="sub">Acesso pausado (assinatura)</small>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {novo && <NovoCondominio aoFechar={() => setNovo(false)} />}
    </div>
  );
}

const atencao = (c) => c.cadastros_pendentes + c.reservas_pendentes + c.ocorrencias_abertas + c.tarefas_atrasadas + 2 * c.docs_vencidos;

function NovoCondominio({ aoFechar }) {
  const { adm, recarregarPainel, recarregarConta } = usePortal();
  const [f, setF] = useState({ nome: "", endereco: "" });
  const [rodar, ocupado] = useAcao();
  async function salvar() {
    const ok = await rodar(async () => {
      await backend.rpc("criar_condominio_administradora", { p_adm: adm.id, p_nome: f.nome, p_endereco: f.endereco || null });
      await Promise.all([recarregarPainel(), recarregarConta()]);
      return true;
    }, "Condomínio cadastrado com 14 dias de teste grátis. Compartilhe o código de convite com o síndico e os moradores.");
    if (ok) aoFechar();
  }
  return (
    <Modal titulo="Cadastrar condomínio" aberto aoFechar={aoFechar} rodape={<>
      <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
      <Botao carregando={ocupado} onClick={salvar}>Cadastrar</Botao>
    </>}>
      <Campo rotulo="Nome do condomínio"><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} autoFocus /></Campo>
      <Campo rotulo="Endereço"><input value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} /></Campo>
      <p className="sub">Toda a equipe da administradora entra como gestão do condomínio. Depois, o síndico entra com o código de convite e você aprova o cadastro dele.</p>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Agenda consolidada: serviços e reservas para aprovar, em todos os condomínios
// ---------------------------------------------------------------------
function useDaCarteira(tabela, extra, opcoes = {}) {
  const { painel } = usePortal();
  const ids = painel.filter((c) => c.liberado).map((c) => c.id);
  const [dados, setDados] = useState(null);
  const chave = JSON.stringify([tabela, ids, extra, opcoes]);
  const recarregar = useCallback(async () => {
    if (!ids.length) return setDados([]);
    try { setDados(await backend.listar(tabela, { where: [["condominio_id", "in", ids], ...(extra || [])], ...opcoes })); }
    catch (e) { console.error(e); setDados([]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  useEffect(() => { recarregar(); }, [recarregar]);
  return [dados, recarregar];
}

function AgendaConsolidada() {
  const { painel, abrirCondominio } = usePortal();
  const [dias, setDias] = useState(14);
  const agoraIso = useMemo(() => new Date().toISOString(), []);
  const ate = useMemo(() => new Date(Date.now() + dias * 864e5).toISOString(), [dias]);
  const [servicos] = useDaCarteira("servicos", [["inicio", "gte", agoraIso], ["inicio", "lte", ate], ["status", "eq", "agendado"]], { order: ["inicio"] });
  const [reservas] = useDaCarteira("reservas", [["status", "eq", "pendente"], ["inicio", "gte", agoraIso]], { order: ["inicio"] });
  const nomeCondo = (id) => painel.find((c) => c.id === id)?.nome;
  const porDia = new Map();
  for (const s of servicos || []) {
    const d = dataISO(s.inicio);
    if (!porDia.has(d)) porDia.set(d, []);
    porDia.get(d).push(s);
  }
  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Agenda consolidada" sub="Manutenções e serviços de todos os condomínios, num só lugar">
        <div className="segmentado pequeno">
          {[7, 14, 30].map((d) => <button key={d} className={dias === d ? "ativo" : ""} onClick={() => setDias(d)}>{d} dias</button>)}
        </div>
      </Cabecalho>
      {!servicos || !reservas ? <Carregando /> : (
        <div className="grade-2">
          <div className="cartao">
            <h3><CalendarDays size={18} /> Serviços agendados</h3>
            {porDia.size === 0 ? <Vazio titulo="Nenhum serviço no período" /> : [...porDia.entries()].map(([d, lista]) => (
              <div key={d}>
                <div className="separador-dia">{fmtDataCurta(`${d}T12:00:00`)}</div>
                <ul className="lista-eventos">
                  {lista.map((s) => (
                    <li key={s.id} className="clicavel" onClick={() => abrirCondominio(s.condominio_id, "agenda")}>
                      <span className="ev-data">{fmtHora(s.inicio)}</span>
                      <div className="cresce"><strong>{s.titulo}</strong><br /><small className="sub">{nomeCondo(s.condominio_id)} · {TIPOS_SERVICO[s.tipo] || s.tipo}{s.responsavel ? ` · ${s.responsavel}` : ""}</small></div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="cartao">
            <h3><ClipboardList size={18} /> Reservas aguardando aprovação</h3>
            {reservas.length === 0 ? <Vazio titulo="Nenhuma reserva pendente" /> : (
              <ul className="lista-eventos">
                {reservas.map((r) => (
                  <li key={r.id} className="clicavel" onClick={() => abrirCondominio(r.condominio_id, "agenda")}>
                    <span className="ev-data">{fmtDataCurta(r.inicio)}</span>
                    <div className="cresce"><strong>{nomeCondo(r.condominio_id)}</strong><br /><small className="sub">{fmtDataHora(r.inicio)}{r.observacao ? ` · ${r.observacao}` : ""}</small></div>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt"><AlertTriangle size={18} /> Equipe com tarefas sem registro</h3>
            {painel.filter((c) => c.tarefas_atrasadas).length === 0 ? <p className="sub">Nenhuma pendência nos últimos 7 dias.</p> : (
              <ul className="lista-eventos">
                {painel.filter((c) => c.tarefas_atrasadas).map((c) => (
                  <li key={c.id} className={c.liberado ? "clicavel" : ""} onClick={() => c.liberado && abrirCondominio(c.id, "tarefas")}>
                    <Selo cor="vermelho">{c.tarefas_atrasadas}</Selo><div className="cresce">{c.nome}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Comunicado em massa
// ---------------------------------------------------------------------
function ComunicadoMassa() {
  const { adm, painel, usuario } = usePortal();
  const liberados = painel.filter((c) => c.liberado);
  const [sel, setSel] = useState(() => new Set(liberados.map((c) => c.id)));
  const [f, setF] = useState({ titulo: "", corpo: "", whatsapp: false });
  const [rodar, ocupado] = useAcao();
  const [enviados, recarregar] = useDaCarteira("comunicados", [["autor_id", "eq", usuario.id]], { order: ["criado_em", "desc"], limit: 30 });
  const alternar = (id) => { const s = new Set(sel); s.has(id) ? s.delete(id) : s.add(id); setSel(s); };
  async function enviar(e) {
    e.preventDefault();
    await rodar(async () => {
      if (!sel.size) throw new Error("Escolha pelo menos um condomínio.");
      const ids = await backend.rpc("comunicado_em_massa", { p_adm: adm.id, p_condominios: [...sel], p_titulo: f.titulo, p_corpo: f.corpo });
      if (f.whatsapp) for (const id of ids || []) await backend.notificarWhatsApp({ tipo: "comunicado", id }).catch(() => {});
      setF({ titulo: "", corpo: "", whatsapp: false });
      await recarregar();
    }, `Comunicado publicado em ${sel.size} condomínio(s).`);
  }
  const nomeCondo = (id) => painel.find((c) => c.id === id)?.nome;
  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Comunicado em massa" sub="Publique o mesmo aviso em vários condomínios de uma vez (ex.: feriado, mudança de horário da administradora)" />
      <div className="grade-2">
        <form className="cartao" onSubmit={enviar}>
          <Campo rotulo="Título"><input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} required /></Campo>
          <Campo rotulo="Texto"><textarea rows={6} value={f.corpo} onChange={(e) => setF({ ...f, corpo: e.target.value })} required /></Campo>
          <fieldset className="checklist">
            <legend>Condomínios <button type="button" className="link" onClick={() => setSel(sel.size === liberados.length ? new Set() : new Set(liberados.map((c) => c.id)))}>{sel.size === liberados.length ? "desmarcar todos" : "marcar todos"}</button></legend>
            {liberados.length === 0 && <p className="sub">Nenhum condomínio com acesso liberado.</p>}
            {liberados.map((c) => <label key={c.id} className="check"><input type="checkbox" checked={sel.has(c.id)} onChange={() => alternar(c.id)} /> {c.nome}</label>)}
          </fieldset>
          <label className="check"><input type="checkbox" checked={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.checked })} /> Avisar também no WhatsApp (moradores que autorizaram, nos planos com WhatsApp)</label>
          <Botao type="submit" icone={Send} carregando={ocupado}>Publicar em {sel.size} condomínio(s)</Botao>
        </form>
        <div className="cartao">
          <h3>Enviados por você</h3>
          {!enviados ? <Carregando /> : enviados.length === 0 ? <Vazio titulo="Nada enviado ainda" /> : (
            <ul className="lista-comunicados">
              {enviados.map((c) => <li key={c.id}><strong>{c.titulo}</strong><small>{nomeCondo(c.condominio_id)} · {fmtRelativo(c.criado_em)}</small></li>)}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Documentos e vencimentos de toda a carteira
// ---------------------------------------------------------------------
function DocumentosCarteira() {
  const { painel } = usePortal();
  const [docs, recarregar] = useDaCarteira("documentos", [], { order: ["validade"] });
  const [filtro, setFiltro] = useState("atencao");
  const [editar, setEditar] = useState(null);
  const [condoNovo, setCondoNovo] = useState("");
  const liberados = painel.filter((c) => c.liberado);
  const nomeCondo = (id) => painel.find((c) => c.id === id)?.nome;
  const lista = (docs || []).filter((d) => {
    const v = situacaoValidade(d.validade);
    return filtro === "todos" || (v && v[0] !== "verde");
  });
  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Documentos e vencimentos" sub="AVCB, seguro, contratos e laudos de todos os condomínios">
        <select value={condoNovo} onChange={(e) => setCondoNovo(e.target.value)} aria-label="Condomínio do novo documento">
          <option value="">Condomínio…</option>
          {liberados.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <Botao icone={Plus} disabled={!condoNovo} onClick={() => setEditar({})}>Novo documento</Botao>
      </Cabecalho>
      <div className="segmentado pequeno" style={{ maxWidth: 380, marginBottom: 14 }}>
        <button className={filtro === "atencao" ? "ativo" : ""} onClick={() => setFiltro("atencao")}>Vencidos e vencendo</button>
        <button className={filtro === "todos" ? "ativo" : ""} onClick={() => setFiltro("todos")}>Todos</button>
      </div>
      {!docs ? <Carregando /> : lista.length === 0 ? <Vazio icone={FileText} titulo={filtro === "atencao" ? "Nenhum documento vencido ou vencendo" : "Nenhum documento cadastrado"} /> : (
        <div className="cartao tabela-rolagem">
          <table className="tabela">
            <thead><tr><th>Condomínio</th><th>Documento</th><th>Categoria</th><th>Validade</th><th /></tr></thead>
            <tbody>
              {lista.map((d) => {
                const v = situacaoValidade(d.validade);
                return (
                  <tr key={d.id}>
                    <td>{nomeCondo(d.condominio_id)}</td>
                    <td><strong>{d.titulo}</strong></td>
                    <td>{CATEGORIAS_DOCUMENTO[d.categoria]}</td>
                    <td>{v ? <Selo cor={v[0]}>{v[1]}</Selo> : <span className="sub">sem validade</span>}</td>
                    <td className="acoes-celula">
                      {d.arquivo_url && <a className="btn btn-secundario" href={d.arquivo_url} target="_blank" rel="noreferrer">Abrir</a>}
                      <Botao variante="secundario" onClick={() => setEditar(d)}>Editar</Botao>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {editar && <EditarDocumento d={editar} condominioId={editar.condominio_id || condoNovo} aoFechar={() => setEditar(null)} aoSalvar={recarregar} />}
    </div>
  );
}

// ---------------------------------------------------------------------
// Equipe da administradora
// ---------------------------------------------------------------------
function EquipeAdm() {
  const { adm, papel, usuario, recarregarConta } = usePortal();
  const [membros, setMembros] = useState(null);
  const [pessoas, setPessoas] = useState({});
  const [f, setF] = useState({ email: "", papel: "assistente" });
  const [rodar, ocupado] = useAcao();
  const carregar = useCallback(async () => {
    const ms = await backend.listar("administradora_membros", { where: [["administradora_id", "eq", adm.id]] });
    const ps = await backend.listar("perfis", { where: [["id", "in", ms.map((m) => m.user_id)]] });
    setPessoas(Object.fromEntries(ps.map((p) => [p.id, p])));
    setMembros(ms);
  }, [adm.id]);
  useEffect(() => { carregar(); }, [carregar]);
  async function adicionar(e) {
    e.preventDefault();
    await rodar(async () => {
      await backend.rpc("administradora_adicionar", { p_adm: adm.id, p_email: f.email, p_papel: f.papel });
      setF({ email: "", papel: "assistente" });
      await carregar();
    }, "Pessoa adicionada. Ela já tem acesso de gestão a todos os condomínios da carteira.");
  }
  const mudarPapel = (m, p) => rodar(() => backend.atualizar("administradora_membros", m.id, { papel: p }).then(carregar), "Papel alterado.");
  const remover = (m) => confirmar(`Remover ${pessoas[m.user_id]?.nome} da equipe? Ela perde o acesso aos condomínios da carteira.`).then((ok) =>
    ok && rodar(() => backend.remover("administradora_membros", m.id).then(m.user_id === usuario.id ? recarregarConta : carregar), "Removido da equipe."));
  return (
    <div className="pagina">
      <Cabecalho titulo="Equipe da administradora" sub="Quem faz parte da equipe entra automaticamente como gestão em todos os condomínios da carteira" />
      <div className="cartao">
        {!membros ? <Carregando /> : (
          <table className="tabela">
            <thead><tr><th>Pessoa</th><th>Papel</th><th /></tr></thead>
            <tbody>
              {membros.map((m) => (
                <tr key={m.id}>
                  <td><div className="pessoa-celula"><Avatar nome={pessoas[m.user_id]?.nome} tamanho={30} /> {pessoas[m.user_id]?.nome || "—"}{m.user_id === usuario.id && <Selo>você</Selo>}</div></td>
                  <td>
                    {papel === "dono" && m.user_id !== usuario.id ? (
                      <select value={m.papel} onChange={(e) => mudarPapel(m, e.target.value)} aria-label="Papel">
                        {Object.entries(PAPEIS_ADM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    ) : PAPEIS_ADM[m.papel]}
                  </td>
                  <td className="acoes-celula">
                    {((papel === "dono" && m.user_id !== usuario.id) || (m.user_id === usuario.id && m.papel !== "dono")) && (
                      <button className="icone-btn perigo" title={m.user_id === usuario.id ? "Sair da equipe" : "Remover"} aria-label="Remover" onClick={() => remover(m)}><Trash2 size={16} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {papel !== "assistente" && (
        <form className="cartao mt" onSubmit={adicionar}>
          <h3>Adicionar pessoa</h3>
          <p className="sub">A pessoa precisa ter criado uma conta no app com este e-mail.</p>
          <div className="linha">
            <Campo rotulo="E-mail"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Campo>
            <Campo rotulo="Papel">
              <select value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })}>
                <option value="assistente">{PAPEIS_ADM.assistente}</option>
                {papel === "dono" && <><option value="gerente">{PAPEIS_ADM.gerente}</option><option value="dono">{PAPEIS_ADM.dono}</option></>}
              </select>
            </Campo>
          </div>
          <Botao type="submit" icone={Plus} carregando={ocupado}>Adicionar</Botao>
        </form>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Dados cadastrais e código de vínculo
// ---------------------------------------------------------------------
function DadosAdm() {
  const { adm, papel, recarregarConta } = usePortal();
  const [f, setF] = useState({ nome: adm.nome, cnpj: adm.cnpj || "", email: adm.email || "", telefone: adm.telefone || "" });
  const [rodar, ocupado] = useAcao();
  const pode = papel !== "assistente";
  async function salvar(e) {
    e.preventDefault();
    await rodar(async () => {
      if (!f.nome.trim()) throw new Error("Informe o nome.");
      await backend.atualizar("administradoras", adm.id, { nome: f.nome.trim(), cnpj: f.cnpj || null, email: f.email || null, telefone: f.telefone || null });
      await recarregarConta();
    }, "Dados salvos.");
  }
  return (
    <div className="pagina">
      <Cabecalho titulo="Dados e código de vínculo" />
      <div className="grade-2">
        <div className="cartao">
          <h3><KeyRound size={18} /> Código da administradora</h3>
          <p>Para trazer um condomínio que já usa o app para a sua carteira, o síndico vai em <strong>Gestão → Administradora</strong> e digita este código:</p>
          <div className="codigo-convite"><strong>{adm.codigo}</strong><BotaoCopiar texto={adm.codigo} rotulo="Copiar" aviso="Código copiado." /></div>
          <p className="sub">O síndico pode desfazer o vínculo a qualquer momento. Sem o vínculo, sua equipe perde o acesso àquele condomínio.</p>
        </div>
        <form className="cartao" onSubmit={salvar}>
          <h3><Building2 size={18} /> Dados cadastrais</h3>
          <fieldset disabled={!pode} className="sem-borda">
            <Campo rotulo="Nome"><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
            <div className="linha">
              <Campo rotulo="CNPJ"><input value={f.cnpj} onChange={(e) => setF({ ...f, cnpj: e.target.value })} /></Campo>
              <Campo rotulo="Telefone"><input value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Campo>
            </div>
            <Campo rotulo="E-mail"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Campo>
          </fieldset>
          {pode && <Botao type="submit" carregando={ocupado}>Salvar</Botao>}
        </form>
      </div>
    </div>
  );
}
