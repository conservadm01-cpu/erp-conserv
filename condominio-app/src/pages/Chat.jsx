import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Hash, MessageCircle, Plus, Send, Smartphone, Users, Trash2 } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { fmtDataCurta, fmtHora, fmtRelativo, mesmoDia, PAPEIS } from "../lib/util.js";
import { Avatar, Botao, Campo, Modal, Vazio, useAcao, useAviso, confirmar } from "../components/ui.jsx";

export default function Chat() {
  const { condo, usuario, nome, ehGestor } = useApp();
  const [convs, , recConvs] = useLista("conversas", { where: [["condominio_id", "eq", condo.id]], order: ["criado_em", "asc"] }, { ouvir: null });
  const [participantes, , recPart] = useLista("conversa_membros", { where: [["conversa_id", "in", convs.map((c) => c.id)]] }, { desligado: !convs.length, ouvir: null });
  const desde = useMemo(() => new Date(Date.now() - 60 * 864e5).toISOString(), []);
  const [ultimas] = useLista("mensagens", { where: [["condominio_id", "eq", condo.id], ["criado_em", "gte", desde]], order: ["criado_em", "desc"], limit: 500 }, { ouvir: condo.id });
  const [aberta, setAberta] = useState(null);
  const [nova, setNova] = useState(false);

  // No demo o banco não filtra por permissão; aqui garantimos o mesmo que o RLS faz.
  const visiveis = convs.filter((c) => c.tipo === "geral" || participantes.some((p) => p.conversa_id === c.id && p.user_id === usuario.id));
  const meuLido = (cid) => participantes.find((p) => p.conversa_id === cid && p.user_id === usuario.id)?.ultimo_lido_em || "";
  const tituloDe = (c) => {
    if (c.tipo !== "direta") return c.titulo || "Grupo";
    const outro = participantes.find((p) => p.conversa_id === c.id && p.user_id !== usuario.id);
    return outro ? nome(outro.user_id) : "Conversa";
  };
  const resumo = visiveis.map((c) => {
    const msgs = ultimas.filter((m) => m.conversa_id === c.id);
    return { ...c, titulo2: tituloDe(c), ultima: msgs[0], naoLidas: msgs.filter((m) => m.autor_id !== usuario.id && m.criado_em > meuLido(c.id)).length };
  }).sort((a, b) => (a.tipo === "geral" ? -1 : b.tipo === "geral" ? 1 : (b.ultima?.criado_em || b.criado_em).localeCompare(a.ultima?.criado_em || a.criado_em)));

  const atual = resumo.find((c) => c.id === aberta);

  return (
    <div className={`pagina chat ${atual ? "com-conversa" : ""}`}>
      <div className="chat-lista cartao">
        <div className="cartao-topo">
          <h2><MessageCircle size={18} /> Conversas</h2>
          <Botao variante="secundario" icone={Plus} onClick={() => setNova(true)}>Nova</Botao>
        </div>
        {resumo.length === 0 ? <Vazio titulo="Nenhuma conversa" /> : (
          <ul>
            {resumo.map((c) => (
              <li key={c.id} className={c.id === aberta ? "ativa" : ""} onClick={() => setAberta(c.id)}>
                {c.tipo === "direta" ? <Avatar nome={c.titulo2} /> : <span className="avatar avatar-grupo">{c.tipo === "geral" ? <Hash size={18} /> : <Users size={18} />}</span>}
                <div className="conv-texto">
                  <strong>{c.titulo2}</strong>
                  <small>{c.ultima ? `${c.ultima.autor_id === usuario.id ? "Você" : nome(c.ultima.autor_id).split(" ")[0]}: ${c.ultima.texto}` : "Sem mensagens"}</small>
                </div>
                <div className="conv-meta">
                  {c.ultima && <small>{fmtRelativo(c.ultima.criado_em)}</small>}
                  {c.naoLidas > 0 && <span className="contador">{c.naoLidas}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="dica-whats"><Smartphone size={14} /> Quem autorizou recebe as mensagens também no WhatsApp cadastrado e pode responder por lá.</p>
      </div>

      <div className="chat-conversa cartao">
        {atual ? (
          <Conversa key={atual.id} conversa={atual} participantes={participantes.filter((p) => p.conversa_id === atual.id)} aoVoltar={() => setAberta(null)} aoMudar={() => { recConvs(); recPart(); }} />
        ) : (
          <Vazio icone={MessageCircle} titulo="Escolha uma conversa">Ou comece uma nova com o síndico, a portaria ou um vizinho.</Vazio>
        )}
      </div>

      {nova && <NovaConversa aoFechar={() => setNova(false)} ehGestor={ehGestor} aoCriar={async (id) => { await recConvs(); await recPart(); setAberta(id); setNova(false); }} />}
    </div>
  );
}

function Conversa({ conversa, participantes, aoVoltar, aoMudar }) {
  const { usuario, nome, ehGestor, membroDe, temWhatsapp } = useApp();
  const avisar = useAviso();
  const [msgs, , recarregar] = useLista("mensagens", { where: [["conversa_id", "eq", conversa.id]], order: ["criado_em", "asc"] }, { ouvir: conversa.condominio_id });
  const [texto, setTexto] = useState("");
  const [whats, setWhats] = useState(conversa.tipo === "direta");
  const [enviando, setEnviando] = useState(false);
  const [rodar] = useAcao();
  const fim = useRef(null);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
    backend.rpc("marcar_lida", { p_conversa: conversa.id }).catch(() => {});
  }, [msgs.length, conversa.id]);

  // Em grupos, só a gestão dispara WhatsApp (evita spam para o prédio todo).
  const podeWhats = temWhatsapp && (conversa.tipo === "direta" || ehGestor);

  async function enviar(e) {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    setEnviando(true);
    try {
      const m = await backend.inserir("mensagens", { conversa_id: conversa.id, condominio_id: conversa.condominio_id, texto: t, notificar_whatsapp: podeWhats && whats });
      setTexto("");
      recarregar();
      if (podeWhats && whats) {
        backend.notificarWhatsApp({ tipo: "mensagem", id: m.id }).catch((er) => avisar("Mensagem enviada no app, mas o aviso no WhatsApp falhou: " + (er.message || er), "erro"));
      }
    } catch (er) {
      avisar(er);
    } finally {
      setEnviando(false);
    }
  }

  const outro = conversa.tipo === "direta" ? participantes.find((p) => p.user_id !== usuario.id) : null;
  const mOutro = outro ? membroDe(outro.user_id) : null;

  return (
    <>
      <div className="conv-topo">
        <button className="icone-btn so-mobile" onClick={aoVoltar} aria-label="Voltar"><ArrowLeft size={20} /></button>
        <div>
          <strong>{conversa.titulo2}</strong>
          <small>
            {conversa.tipo === "geral" ? "Todos os moradores ativos" : conversa.tipo === "grupo" ? `${participantes.length} participantes` : mOutro ? `${PAPEIS[mOutro.papel]}${mOutro.unidade ? ` · ${[mOutro.bloco, mOutro.unidade].filter(Boolean).join("-")}` : ""}` : ""}
          </small>
        </div>
        {conversa.tipo === "grupo" && ehGestor && (
          <button className="icone-btn perigo" title="Apagar grupo" onClick={() => confirmar("Apagar este grupo e suas mensagens?").then((ok) => ok && (rodar(async () => { await backend.remover("conversas", conversa.id); aoMudar(); aoVoltar(); }, "Grupo apagado.")))}><Trash2 size={18} /></button>
        )}
      </div>
      <div className="mensagens">
        {msgs.length === 0 && <Vazio titulo="Nenhuma mensagem ainda">Diga olá 👋</Vazio>}
        {msgs.map((m, i) => {
          const minha = m.autor_id === usuario.id;
          const novoDia = i === 0 || !mesmoDia(msgs[i - 1].criado_em, m.criado_em);
          const mostraAutor = !minha && conversa.tipo !== "direta" && (i === 0 || msgs[i - 1].autor_id !== m.autor_id || novoDia);
          return (
            <React.Fragment key={m.id}>
              {novoDia && <div className="separador-dia">{fmtDataCurta(m.criado_em)}</div>}
              <div className={`bolha ${minha ? "minha" : ""}`}>
                {mostraAutor && <span className="autor">{nome(m.autor_id)}</span>}
                <span className="texto">{m.texto}</span>
                <span className="hora">
                  {m.origem === "whatsapp" && <span title="Enviada pelo WhatsApp"><Smartphone size={11} /></span>}
                  {m.notificar_whatsapp && minha && <span title="Avisado no WhatsApp">✓WA</span>}
                  {fmtHora(m.criado_em)}
                  {(minha || ehGestor) && <button className="apagar" title="Apagar" onClick={() => confirmar("Apagar mensagem?").then((ok) => ok && (rodar(() => backend.remover("mensagens", m.id).then(recarregar))))}>×</button>}
                </span>
              </div>
            </React.Fragment>
          );
        })}
        <div ref={fim} />
      </div>
      <form className="compor" onSubmit={enviar}>
        <textarea rows={1} value={texto} placeholder="Escreva uma mensagem…" maxLength={4000}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(e); } }} />
        <Botao type="submit" icone={Send} carregando={enviando} aria-label="Enviar" />
      </form>
      {podeWhats && (
        <label className="check check-whats">
          <input type="checkbox" checked={whats} onChange={(e) => setWhats(e.target.checked)} />
          {conversa.tipo === "direta" ? "Avisar também no WhatsApp" : "Enviar também para o WhatsApp de todos que autorizaram"}
        </label>
      )}
    </>
  );
}

function NovaConversa({ aoFechar, aoCriar, ehGestor }) {
  const { condo, usuario, membros, nome } = useApp();
  const [modo, setModo] = useState("direta");
  const [busca, setBusca] = useState("");
  const [titulo, setTitulo] = useState("");
  const [sel, setSel] = useState([]);
  const [rodar, ocupado] = useAcao();
  const pessoas = membros
    .filter((m) => m.status === "ativo" && m.user_id !== usuario.id)
    .filter((m) => `${nome(m.user_id)} ${m.bloco || ""} ${m.unidade || ""} ${PAPEIS[m.papel]}`.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => (["sindico", "subsindico", "administradora", "porteiro"].includes(b.papel) ? 1 : 0) - (["sindico", "subsindico", "administradora", "porteiro"].includes(a.papel) ? 1 : 0));

  const abrir = (uid) => rodar(async () => aoCriar(await backend.rpc("abrir_conversa_direta", { p_condominio: condo.id, p_outro: uid })));
  const criarGrupo = () => rodar(async () => {
    if (!titulo.trim()) throw new Error("Dê um nome ao grupo.");
    aoCriar(await backend.rpc("criar_grupo", { p_condominio: condo.id, p_titulo: titulo.trim(), p_membros: sel }));
  });

  return (
    <Modal titulo="Nova conversa" aberto aoFechar={aoFechar} rodape={modo === "grupo" && <Botao carregando={ocupado} onClick={criarGrupo}>Criar grupo ({sel.length})</Botao>}>
      {ehGestor && (
        <div className="segmentado">
          <button className={modo === "direta" ? "ativo" : ""} onClick={() => setModo("direta")}>Conversa direta</button>
          <button className={modo === "grupo" ? "ativo" : ""} onClick={() => setModo("grupo")}>Grupo (ex.: Conselho, Bloco A)</button>
        </div>
      )}
      {modo === "grupo" && <Campo rotulo="Nome do grupo"><input value={titulo} onChange={(e) => setTitulo(e.target.value)} /></Campo>}
      <Campo><input placeholder="Buscar por nome, bloco, unidade…" value={busca} onChange={(e) => setBusca(e.target.value)} /></Campo>
      <ul className="lista-pessoas">
        {pessoas.map((m) => (
          <li key={m.user_id} onClick={() => (modo === "direta" ? abrir(m.user_id) : setSel((s) => (s.includes(m.user_id) ? s.filter((x) => x !== m.user_id) : [...s, m.user_id])))}>
            {modo === "grupo" && <input type="checkbox" readOnly checked={sel.includes(m.user_id)} />}
            <Avatar nome={nome(m.user_id)} tamanho={32} />
            <div><strong>{nome(m.user_id)}</strong><small>{PAPEIS[m.papel]}{m.unidade ? ` · ${[m.bloco, m.unidade].filter(Boolean).join("-")}` : ""}</small></div>
          </li>
        ))}
        {pessoas.length === 0 && <Vazio titulo="Ninguém encontrado" />}
      </ul>
    </Modal>
  );
}
