import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Home, Megaphone, CalendarDays, MessageCircle, Video, Wrench, AlertTriangle, Settings, User,
  Menu, LogOut, Building2, Briefcase, FlaskConical, Shield, Lock, Hourglass, ClipboardList, FileText, BriefcaseBusiness, PlayCircle, Gamepad2, FolderLock, Contact,
} from "lucide-react";
import { backend } from "./lib/backend.js";
import { armazenamento } from "./lib/armazenamento.js";
import { AppCtx } from "./lib/contexto.js";
import { diasAte, EQUIPE, fmtData, GESTORES, linkWhatsapp, PAPEIS, WHATSAPP_VENDAS } from "./lib/util.js";
import { Avatar, Botao, Carregando, confirmar } from "./components/ui.jsx";
import Login, { NovaSenha } from "./pages/Login.jsx";
import Onboarding from "./pages/Onboarding.jsx";
import Inicio from "./pages/Inicio.jsx";
import Comunicados from "./pages/Comunicados.jsx";
import Agenda from "./pages/Agenda.jsx";
import Chat from "./pages/Chat.jsx";
import Cameras from "./pages/Cameras.jsx";
import Prestadores from "./pages/Prestadores.jsx";
import PainelPrestador from "./pages/PainelPrestador.jsx";
import Ocorrencias from "./pages/Ocorrencias.jsx";
import Gestao, { Assinatura as AssinaturaInline } from "./pages/Gestao.jsx";
import Perfil from "./pages/Perfil.jsx";
import PaginaPlanos from "./pages/Planos.jsx";
import AdminLayout from "./pages/admin/AdminLayout.jsx";
import EquipeTarefas from "./pages/EquipeTarefas.jsx";
import Documentos from "./pages/Documentos.jsx";
import Tutoriais from "./pages/Tutoriais.jsx";
import MinhaPasta from "./pages/MinhaPasta.jsx";
import Moradores from "./pages/Moradores.jsx";
import Jogos from "./pages/Jogos.jsx";
import PortalAdministradora from "./pages/adm/PortalAdministradora.jsx";

// Navegação simples por hash (#/agenda), para o botão "voltar" funcionar.
function useRota(padrao) {
  const ler = () => window.location.hash.replace(/^#\/?/, "") || padrao;
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const f = () => setRota(ler());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ir = useCallback((r) => {
    window.location.hash = `/${r}`;
  }, []);
  return [rota.split("?")[0], ir];
}

export default function App() {
  const [usuario, setUsuario] = useState(undefined); // undefined = verificando sessão
  const [recuperando, setRecuperando] = useState(false);

  useEffect(() => {
    backend.auth.usuario().then(setUsuario);
    return backend.auth.aoMudar((evento, u) => {
      if (evento === "PASSWORD_RECOVERY") setRecuperando(true);
      // Ao sair, limpa a tela atual: quem entrar depois começa no Início.
      if (!u) history.replaceState(null, "", window.location.pathname);
      setUsuario(u);
    });
  }, []);

  if (usuario === undefined) return <Carregando />;
  return (
    <>
      {backend.modo === "demo" && <FaixaDemo />}
      {usuario ? <AreaLogada key={usuario.id} usuario={usuario} /> : <Publico />}
      {recuperando && <NovaSenha aoConcluir={() => setRecuperando(false)} />}
    </>
  );
}

function Publico() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  if (hash.startsWith("#/tutoriais")) return <TutoriaisPublicos />;
  return hash.startsWith("#/planos") ? <PaginaPlanos /> : <Login />;
}

// Tutoriais abertos a qualquer pessoa (link na tela de entrada).
function TutoriaisPublicos() {
  return (
    <div className="tut-publico">
      <header>
        <strong><Building2 size={20} /> Condomínio Fácil</strong>
        <a href="#/">← Entrar no aplicativo</a>
      </header>
      <Tutoriais publica />
    </div>
  );
}

function FaixaDemo() {
  return (
    <div className="faixa-demo">
      <FlaskConical size={14} /> Modo demonstração — os dados ficam só neste navegador.
      <button onClick={() => confirmar("Apagar tudo e restaurar os dados de exemplo?").then((ok) => ok && (backend.reiniciarDemo()))}>
        Restaurar exemplo
      </button>
    </div>
  );
}

function AreaLogada({ usuario }) {
  const [perfil, setPerfil] = useState(null);
  const [privados, setPrivados] = useState(null);
  const [vinculos, setVinculos] = useState(null);
  const [condominios, setCondominios] = useState([]);
  const [condoId, setCondoId] = useState(() => armazenamento.getItem("condo-atual"));
  const [papelAdmin, setPapelAdmin] = useState(null);
  const [vinculosAdm, setVinculosAdm] = useState([]);
  const [administradoras, setAdministradoras] = useState([]);
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);

  const carregarConta = useCallback(async () => {
    const [p, pv, v, adm, va] = await Promise.all([
      backend.listar("perfis", { where: [["id", "eq", usuario.id]] }),
      backend.listar("perfis_privados", { where: [["id", "eq", usuario.id]] }),
      backend.listar("membros", { where: [["user_id", "eq", usuario.id]] }),
      backend.listar("admins_plataforma", { where: [["user_id", "eq", usuario.id]] }).catch(() => []),
      backend.listar("administradora_membros", { where: [["user_id", "eq", usuario.id]] }).catch(() => []),
    ]);
    setPapelAdmin(adm[0]?.papel || null);
    setVinculosAdm(va);
    setAdministradoras(va.length ? await backend.listar("administradoras", { where: [["id", "in", va.map((x) => x.administradora_id)]], order: ["nome"] }) : []);
    const cs = v.length ? await backend.listar("condominios", { where: [["id", "in", v.map((x) => x.condominio_id)]] }) : [];
    setPerfil(p[0] || { id: usuario.id, nome: usuario.email, tipo: "pessoa" });
    setPrivados(pv[0] || {});
    setVinculos(v);
    setCondominios(cs);
  }, [usuario.id, usuario.email]);

  useEffect(() => {
    carregarConta();
  }, [carregarConta]);

  if (!perfil || !vinculos) return <Carregando />;

  if (perfil.tipo === "prestador") {
    return (
      <AppCtx.Provider value={{ usuario, perfil, privados, recarregarConta: carregarConta }}>
        <LayoutPrestador />
      </AppCtx.Provider>
    );
  }

  const ativos = vinculos.filter((v) => v.status === "ativo");
  const vinculo = ativos.find((v) => v.condominio_id === condoId) || ativos[0];
  const trocarCondo = (id) => {
    armazenamento.setItem("condo-atual", id);
    setCondoId(id);
  };
  // Equipe da plataforma: painel de administração (clientes, vendas, financeiro).
  if (papelAdmin && hash.startsWith("#/admin")) {
    return <AdminLayout usuario={usuario} perfil={perfil} papel={papelAdmin} temCondominio={!!vinculo} />;
  }
  // Administradora de condomínios: portal da carteira.
  // Quem é de administradora começa no portal (hash vazio = acabou de entrar).
  const noPortal = hash === "#/adm" || hash.startsWith("#/adm/") || hash.replace(/^#\/?/, "") === "";
  if (vinculosAdm.length && administradoras.length && (noPortal || !vinculo)) {
    const abrirCondominio = (id, rota = "inicio") => {
      trocarCondo(id);
      window.location.hash = `/${rota}`;
    };
    return (
      <PortalAdministradora key={vinculosAdm.map((x) => x.id).join()} {...{ usuario, perfil, vinculosAdm, administradoras, abrirCondominio, papelAdmin }}
        temCondominio={!!vinculo} recarregarConta={carregarConta} />
    );
  }
  if (papelAdmin && !vinculo) {
    return <AdminLayout usuario={usuario} perfil={perfil} papel={papelAdmin} temCondominio={!!vinculo} />;
  }
  if (!vinculo) {
    return (
      <Onboarding usuario={usuario} perfil={perfil} vinculos={vinculos} condominios={condominios} aoConcluir={carregarConta} />
    );
  }
  const condo = condominios.find((c) => c.id === vinculo.condominio_id);

  return (
    <Condominio
      key={condo.id}
      {...{ usuario, perfil, privados, vinculo, condo, condominios, ativos, trocarCondo, carregarConta, papelAdmin }}
      temPortal={vinculosAdm.length > 0}
    />
  );
}

function Condominio({ usuario, perfil, privados, vinculo, condo, condominios, ativos, trocarCondo, carregarConta, papelAdmin, temPortal }) {
  const [membros, setMembros] = useState([]);
  const [plano, setPlano] = useState(null);
  const [pessoas, setPessoas] = useState({});
  const [naoLidas, setNaoLidas] = useState(0);
  const [rota, ir] = useRota("inicio");
  const [menuAberto, setMenuAberto] = useState(false);

  const ehGestor = GESTORES.includes(vinculo.papel);
  const ehEquipe = EQUIPE.includes(vinculo.papel);

  const carregarMembros = useCallback(async () => {
    const ms = await backend.listar("membros", { where: [["condominio_id", "eq", condo.id]] });
    const ps = await backend.listar("perfis", { where: [["id", "in", ms.map((m) => m.user_id)]] });
    setMembros(ms);
    setPessoas(Object.fromEntries(ps.map((p) => [p.id, p])));
  }, [condo.id]);

  useEffect(() => {
    carregarMembros();
  }, [carregarMembros]);

  const carregarPlano = useCallback(() => backend.rpc("situacao_condominio", { p_condominio: condo.id }).then(setPlano).catch(() => setPlano({ liberado: true })), [condo.id]);
  useEffect(() => {
    carregarPlano();
  }, [carregarPlano]);

  const ctx = useMemo(
    () => ({
      usuario, perfil, privados, vinculo, condo, membros, pessoas, ehGestor, ehEquipe, ir,
      nome: (id) => pessoas[id]?.nome || "Morador",
      membroDe: (id) => membros.find((m) => m.user_id === id),
      recarregarMembros: carregarMembros,
      recarregarConta: carregarConta,
      setNaoLidas,
      plano: plano || {},
      temWhatsapp: plano?.limite_whatsapp_mes !== 0,
      recarregarPlano: carregarPlano,
      papelAdmin, temPortal,
    }),
    [usuario, perfil, privados, vinculo, condo, membros, pessoas, ehGestor, ehEquipe, ir, carregarMembros, carregarConta, plano, carregarPlano, papelAdmin, temPortal]
  );

  const itens = [
    ["inicio", "Início", Home],
    ["comunicados", "Comunicados", Megaphone],
    ["agenda", "Agenda", CalendarDays],
    ["chat", "Chat", MessageCircle, naoLidas],
    ...(plano?.limite_cameras !== 0 ? [["cameras", "Câmeras", Video]] : []),
    ["prestadores", "Prestadores", Briefcase],
    ["ocorrencias", "Ocorrências", AlertTriangle],
    ...(ehEquipe ? [["moradores", "Consulta de moradores", Contact]] : []),
    ...(ehEquipe ? [["tarefas", ehGestor ? "Equipe e tarefas" : "Minhas tarefas", ClipboardList]] : []),
    ["documentos", "Documentos", FileText],
    ["pasta", "Minha pasta", FolderLock],
    ["jogos", "Jogos", Gamepad2],
    ...(ehGestor ? [["gestao", "Gestão", Settings, membros.filter((m) => m.status === "pendente").length]] : []),
    ["perfil", "Meu perfil", User],
    ["tutoriais", "Tutoriais em vídeo", PlayCircle],
    ...(temPortal ? [["adm", "Portal da administradora", BriefcaseBusiness]] : []),
    ...(papelAdmin ? [["admin", "Administração do app", Shield]] : []),
  ];
  const paginas = { inicio: Inicio, comunicados: Comunicados, agenda: Agenda, chat: Chat, cameras: Cameras, prestadores: Prestadores, ocorrencias: Ocorrencias, gestao: ehGestor ? Gestao : Inicio, perfil: Perfil, tarefas: ehEquipe ? EquipeTarefas : Inicio, documentos: Documentos, tutoriais: TutoriaisDoCondominio, jogos: Jogos, pasta: MinhaPasta, moradores: ehEquipe ? Moradores : Inicio };
  const Pagina = paginas[rota] || Inicio;
  const navegar = (r) => {
    ir(r);
    setMenuAberto(false);
  };

  if (!plano) return <Carregando />;
  if (!plano.liberado) {
    return (
      <AppCtx.Provider value={ctx}>
        <Bloqueado papelAdmin={papelAdmin} ativos={ativos} condominios={condominios} trocarCondo={trocarCondo} />
      </AppCtx.Provider>
    );
  }

  return (
    <AppCtx.Provider value={ctx}>
      <ResumoChat />
      <div className="layout">
        <aside className={`lateral ${menuAberto ? "aberta" : ""}`}>
          <div className="marca">
            <Building2 size={22} />
            <div>
              <strong>Condomínio Fácil</strong>
              {ativos.length > 1 ? (
                <select value={condo.id} onChange={(e) => trocarCondo(e.target.value)} aria-label="Trocar de condomínio">
                  {ativos.map((v) => (
                    <option key={v.condominio_id} value={v.condominio_id}>
                      {condominios.find((c) => c.id === v.condominio_id)?.nome}
                    </option>
                  ))}
                </select>
              ) : (
                <small>{condo.nome}</small>
              )}
            </div>
          </div>
          <nav>
            {itens.map(([id, nome, Icone, n]) => (
              <button key={id} className={rota === id ? "ativo" : ""} onClick={() => navegar(id)}>
                <Icone size={19} /> <span>{nome}</span>
                {n ? <span className="contador">{n}</span> : null}
              </button>
            ))}
          </nav>
          <div className="lateral-rodape">
            <Avatar nome={perfil.nome} url={perfil.avatar_url} tamanho={34} />
            <div className="quem">
              <strong>{perfil.nome}</strong>
              <small>{PAPEIS[vinculo.papel]}{vinculo.unidade ? ` · ${[vinculo.bloco, vinculo.unidade].filter(Boolean).join("-")}` : ""}</small>
            </div>
            <button className="icone-btn" title="Sair" aria-label="Sair" onClick={() => backend.auth.sair()}>
              <LogOut size={18} />
            </button>
          </div>
        </aside>
        {menuAberto && <div className="lateral-fundo" onClick={() => setMenuAberto(false)} />}

        <main className="conteudo">
          <AvisoPlano />
          <Pagina />
        </main>

        <nav className="barra-inferior">
          {[["inicio", "Início", Home], ["agenda", "Agenda", CalendarDays], ["chat", "Chat", MessageCircle, naoLidas], ["prestadores", "Prestadores", Briefcase]].map(
            ([id, nome, Icone, n]) => (
              <button key={id} className={rota === id ? "ativo" : ""} onClick={() => navegar(id)}>
                <span className="ic"><Icone size={21} />{n ? <span className="ponto">{n}</span> : null}</span>
                {nome}
              </button>
            )
          )}
          <button onClick={() => setMenuAberto(true)}>
            <span className="ic"><Menu size={21} /></span>Menu
          </button>
        </nav>
      </div>
    </AppCtx.Provider>
  );
}

// Calcula mensagens não lidas para o contador do menu.
function ResumoChat() {
  const { condo, usuario, setNaoLidas } = React.useContext(AppCtx);
  useEffect(() => {
    let vivo = true;
    async function contar() {
      try {
        const [convs, meus, msgs] = await Promise.all([
          backend.listar("conversas", { where: [["condominio_id", "eq", condo.id]] }),
          backend.listar("conversa_membros", { where: [["user_id", "eq", usuario.id]] }),
          backend.listar("mensagens", {
            where: [["condominio_id", "eq", condo.id], ["criado_em", "gte", new Date(Date.now() - 30 * 864e5).toISOString()]],
            order: ["criado_em", "desc"],
            limit: 500,
          }),
        ]);
        const lido = Object.fromEntries(meus.map((m) => [m.conversa_id, m.ultimo_lido_em]));
        const visiveis = new Set(convs.filter((c) => c.tipo === "geral" || c.id in lido).map((c) => c.id));
        const n = msgs.filter((m) => visiveis.has(m.conversa_id) && m.autor_id !== usuario.id && m.criado_em > (lido[m.conversa_id] || "")).length;
        if (vivo) setNaoLidas(n);
      } catch {}
    }
    contar();
    const off1 = backend.ouvir("mensagens", condo.id, contar);
    const off2 = backend.ouvir("conversa_membros", null, contar);
    return () => {
      vivo = false;
      off1();
      off2();
    };
  }, [condo.id, usuario.id, setNaoLidas]);
  return null;
}

// Os vídeos do papel da pessoa aparecem em "Para você".
function TutoriaisDoCondominio() {
  const { ehGestor, ehEquipe, papelAdmin, temPortal } = React.useContext(AppCtx);
  const papeis = ["todos", ...(ehGestor ? ["gestao"] : []), ...(ehEquipe && !ehGestor ? ["equipe"] : []), ...(temPortal ? ["administradora"] : []), ...(papelAdmin ? ["dono"] : [])];
  return <Tutoriais papeis={papeis} />;
}

function LayoutPrestador() {
  const [rota, ir] = useRota("painel");
  const { perfil } = React.useContext(AppCtx);
  return (
    <div className="layout layout-prestador">
      <header className="topo-prestador">
        <div className="marca"><Briefcase size={20} /> <strong>Condomínio Fácil · Prestadores</strong></div>
        <div className="topo-acoes">
          <Botao variante={rota === "painel" ? "primario" : "fantasma"} onClick={() => ir("painel")}>Meu negócio</Botao>
          <Botao variante={rota === "perfil" ? "primario" : "fantasma"} onClick={() => ir("perfil")}>Conta</Botao>
          <Botao variante={rota === "tutoriais" ? "primario" : "fantasma"} icone={PlayCircle} onClick={() => ir("tutoriais")}>Tutoriais</Botao>
          <Avatar nome={perfil.nome} tamanho={32} />
          <button className="icone-btn" aria-label="Sair" onClick={() => backend.auth.sair()}><LogOut size={18} /></button>
        </div>
      </header>
      <main className="conteudo conteudo-largo">{rota === "perfil" ? <Perfil /> : rota === "tutoriais" ? <Tutoriais papeis={["prestador"]} /> : <PainelPrestador />}</main>
    </div>
  );
}

// Faixa de aviso: teste terminando ou mensalidade em atraso (só para a gestão).
function AvisoPlano() {
  const { plano, ehGestor, ir } = React.useContext(AppCtx);
  if (!ehGestor) return null;
  if (plano.status === "teste" && plano.teste_ate) {
    const d = diasAte(plano.teste_ate);
    return (
      <div className="faixa-plano">
        <Hourglass size={16} /> Teste grátis do plano {plano.plano_nome}: {d <= 1 ? "termina hoje" : `${d} dias restantes`}.
        <button className="link" onClick={() => ir("gestao?assinatura")}>Contratar agora</button>
      </div>
    );
  }
  if (plano.status === "inadimplente") {
    return (
      <div className="faixa-plano erro">
        <Lock size={16} /> Há mensalidade em atraso. Regularize para evitar a suspensão do acesso dos moradores.
        <button className="link" onClick={() => ir("gestao?assinatura")}>Ver faturas</button>
      </div>
    );
  }
  return null;
}

// Assinatura vencida, suspensa ou cancelada.
function Bloqueado({ papelAdmin, ativos, condominios, trocarCondo }) {
  const { condo, plano, ehGestor } = React.useContext(AppCtx);
  const motivo = plano.status === "teste" ? `O período de teste terminou em ${fmtData(plano.teste_ate)}.`
    : plano.status === "suspensa" ? "O acesso foi suspenso por falta de pagamento."
    : plano.status === "cancelada" ? "A assinatura foi cancelada." : "Não há assinatura ativa.";
  return (
    <div className="tela-centro">
      <div className="cartao onboarding bloqueado">
        <Lock size={36} />
        <h2>{condo.nome}: acesso pausado</h2>
        <p>{motivo} {ehGestor ? "Seus dados estão guardados: assim que a assinatura for regularizada, tudo volta a funcionar." : "Fale com o síndico ou a administradora do condomínio."}</p>
        {ehGestor && WHATSAPP_VENDAS && (
          <div className="acoes-linha centro">
            <a className="btn btn-whats" target="_blank" rel="noreferrer" href={linkWhatsapp(WHATSAPP_VENDAS, `Olá! Quero contratar o Condomínio Fácil para o ${condo.nome}.`)}><MessageCircle size={16} /> Falar com vendas</a>
          </div>
        )}
        {ehGestor && <AssinaturaInline />}
        <div className="acoes-linha centro">
          {ativos.length > 1 && (
            <select value={condo.id} onChange={(e) => trocarCondo(e.target.value)} aria-label="Trocar de condomínio">
              {ativos.map((v) => <option key={v.condominio_id} value={v.condominio_id}>{condominios.find((c) => c.id === v.condominio_id)?.nome}</option>)}
            </select>
          )}
          {papelAdmin && <a className="btn btn-secundario" href="#/admin">Administração do app</a>}
          <button className="btn btn-fantasma" onClick={() => backend.auth.sair()}><LogOut size={16} /> Sair</button>
        </div>
      </div>
    </div>
  );
}
