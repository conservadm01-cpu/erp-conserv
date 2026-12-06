import React, { useMemo, useState } from "react";
import { Briefcase, CalendarClock, Check, ImagePlus, MapPin, MessageCircle, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { dataISO, fmtData, fmtDataCurta, fmtHora, fmtWhatsapp, juntarDataHora, linkWhatsapp } from "../lib/util.js";
import { Abas, Avatar, Botao, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, useAcao, useAviso, confirmar } from "../components/ui.jsx";
import { Estrelas, FormPrestador } from "./Prestadores.jsx";

// Área do prestador: perfil público, portfólio, agenda e pedidos dos moradores.
export default function PainelPrestador() {
  const { usuario } = useApp();
  const [lista, carregando, recP] = useLista("prestadores", { where: [["user_id", "eq", usuario.id]] });
  const p = lista[0];
  if (carregando) return <Carregando />;
  if (!p) return <Vazio icone={Briefcase} titulo="Perfil de prestador não encontrado">Saia e entre de novo; se persistir, fale com o suporte.</Vazio>;
  return <Painel p={p} recarregarPerfil={recP} />;
}

function Painel({ p, recarregarPerfil }) {
  const [aba, setAba] = useState("pedidos");
  const [editar, setEditar] = useState(false);
  const agoraIso = useMemo(() => new Date(Date.now() - 864e5).toISOString(), []);
  const [horarios, , recH] = useLista("prestador_horarios", { where: [["prestador_id", "eq", p.id], ["fim", "gte", agoraIso]], order: ["inicio", "asc"] });
  const [trabalhos, , recT] = useLista("prestador_trabalhos", { where: [["prestador_id", "eq", p.id]], order: ["criado_em", "desc"] });
  const [avaliacoes] = useLista("avaliacoes", { where: [["prestador_id", "eq", p.id]], order: ["criado_em", "desc"] });
  const pedidos = horarios.filter((h) => h.status !== "livre");
  const media = avaliacoes.length ? avaliacoes.reduce((s, a) => s + a.nota, 0) / avaliacoes.length : 0;

  return (
    <div className="pagina">
      <div className="cartao pp-cabecalho">
        <Avatar nome={p.nome} url={p.foto_url} tamanho={72} />
        <div className="cresce">
          <h1>{p.nome}</h1>
          <div><Selo cor="azul">{p.categoria}</Selo> {p.cidade && <span className="sub"><MapPin size={12} /> {p.cidade}</span>}</div>
          <div className="pp-nota">{avaliacoes.length ? <><Estrelas nota={media} /> <strong>{media.toFixed(1)}</strong> · {avaliacoes.length} avaliação(ões)</> : <span className="sub">Ainda sem avaliações</span>}</div>
          {!p.descricao && <div className="alerta alerta-info">Complete seu perfil com uma descrição e fotos dos seus trabalhos para aparecer melhor para os moradores.</div>}
        </div>
        <Botao variante="secundario" icone={Pencil} onClick={() => setEditar(true)}>Editar perfil</Botao>
      </div>

      <Abas ativa={aba} aoMudar={setAba} abas={[
        ["pedidos", "Pedidos", pedidos.filter((h) => h.status === "solicitado").length],
        ["agenda", "Minha agenda"],
        ["trabalhos", "Trabalhos publicados", trabalhos.length],
        ["avaliacoes", "Avaliações", avaliacoes.length],
      ]} />

      {aba === "pedidos" && <Pedidos pedidos={pedidos} aoMudar={recH} />}
      {aba === "agenda" && <Agenda p={p} horarios={horarios} aoMudar={recH} />}
      {aba === "trabalhos" && <Trabalhos p={p} trabalhos={trabalhos} aoMudar={recT} />}
      {aba === "avaliacoes" && (
        <div className="cartao">
          {avaliacoes.length === 0 ? <Vazio icone={Star} titulo="Nenhuma avaliação ainda">Peça aos clientes para avaliarem você no app.</Vazio> : (
            <ul className="lista-avaliacoes">
              {avaliacoes.map((a) => <li key={a.id}><Estrelas nota={a.nota} /> <small className="sub">{fmtData(a.criado_em)}</small>{a.comentario && <p>{a.comentario}</p>}</li>)}
            </ul>
          )}
        </div>
      )}
      {editar && <FormPrestador titulo="Meu perfil de prestador" prestador={p} aoFechar={() => setEditar(false)} aoSalvar={recarregarPerfil} />}
    </div>
  );
}

function Pedidos({ pedidos, aoMudar }) {
  const ids = [...new Set(pedidos.map((h) => h.solicitado_por).filter(Boolean))];
  const cids = [...new Set(pedidos.map((h) => h.condominio_id).filter(Boolean))];
  const [pessoas] = useLista("perfis", { where: [["id", "in", ids]] }, { desligado: !ids.length });
  const [contatos] = useLista("perfis_privados", { where: [["id", "in", ids]] }, { desligado: !ids.length });
  const [condos] = useLista("condominios", { where: [["id", "in", cids]] }, { desligado: !cids.length });
  const [rodar, ocupado] = useAcao();
  if (!pedidos.length) return <div className="cartao"><Vazio icone={CalendarClock} titulo="Nenhum pedido no momento">Publique horários livres na aba "Minha agenda" para receber pedidos.</Vazio></div>;
  return (
    <div className="pilha">
      {pedidos.map((h) => {
        const pessoa = pessoas.find((x) => x.id === h.solicitado_por);
        const contato = contatos.find((x) => x.id === h.solicitado_por);
        const c = condos.find((x) => x.id === h.condominio_id);
        return (
          <div key={h.id} className="cartao pedido-item">
            <div className="ev-data"><strong>{fmtDataCurta(h.inicio)}</strong><small>{fmtHora(h.inicio)}–{fmtHora(h.fim)}</small></div>
            <div className="cresce">
              <strong>{pessoa?.nome || "Morador"}</strong>
              {c && <small className="sub"><MapPin size={12} /> {c.nome}{c.endereco ? ` — ${c.endereco}` : ""}</small>}
              {h.observacao && <p>{h.observacao}</p>}
            </div>
            <div className="acoes-linha">
              {contato?.whatsapp && <a className="btn btn-whats" href={linkWhatsapp(contato.whatsapp, `Olá ${pessoa?.nome?.split(" ")[0] || ""}! Recebi seu pedido pelo app do condomínio.`)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> {fmtWhatsapp(contato.whatsapp)}</a>}
              {h.status === "solicitado" ? <>
                <Botao variante="perigo-suave" icone={X} carregando={ocupado} onClick={() => rodar(() => backend.atualizar("prestador_horarios", h.id, { status: "livre", solicitado_por: null, condominio_id: null, observacao: null }).then(aoMudar), "Pedido recusado; horário liberado.")}>Recusar</Botao>
                <Botao icone={Check} carregando={ocupado} onClick={() => rodar(() => backend.atualizar("prestador_horarios", h.id, { status: "confirmado" }).then(aoMudar), "Atendimento confirmado.")}>Confirmar</Botao>
              </> : <Selo cor="verde">Confirmado</Selo>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Agenda({ p, horarios, aoMudar }) {
  const avisar = useAviso();
  const [f, setF] = useState({ data: dataISO(new Date(Date.now() + 864e5)), ini: "08:00", fim: "12:00", semanas: 1 });
  const [rodar, ocupado] = useAcao();
  async function adicionar() {
    const ini = new Date(juntarDataHora(f.data, f.ini));
    const fim = new Date(juntarDataHora(f.data, f.fim));
    if (fim <= ini) return avisar("O horário final deve ser depois do inicial.", "erro");
    if (ini < new Date()) return avisar("Escolha um horário no futuro.", "erro");
    const n = Math.max(1, Math.min(12, Number(f.semanas) || 1));
    const linhas = Array.from({ length: n }, (_, i) => ({
      prestador_id: p.id, inicio: new Date(ini.getTime() + i * 7 * 864e5).toISOString(), fim: new Date(fim.getTime() + i * 7 * 864e5).toISOString(),
    }));
    await rodar(() => backend.inserir("prestador_horarios", linhas).then(aoMudar), n > 1 ? `${n} horários publicados.` : "Horário publicado.");
  }
  return (
    <div className="grade-2">
      <div className="cartao">
        <h2><Plus size={18} /> Publicar horário livre</h2>
        <div className="linha">
          <Campo rotulo="Data"><input type="date" value={f.data} min={dataISO(new Date())} onChange={(e) => setF({ ...f, data: e.target.value })} /></Campo>
          <Campo rotulo="Das"><input type="time" value={f.ini} onChange={(e) => setF({ ...f, ini: e.target.value })} /></Campo>
          <Campo rotulo="Até"><input type="time" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></Campo>
        </div>
        <Campo rotulo="Repetir por quantas semanas"><input type="number" min={1} max={12} value={f.semanas} onChange={(e) => setF({ ...f, semanas: e.target.value })} /></Campo>
        <Botao carregando={ocupado} onClick={adicionar}>Publicar</Botao>
        <p className="sub">Os moradores de todos os condomínios do app veem seus horários livres e podem pedir um atendimento.</p>
      </div>
      <div className="cartao">
        <h2><CalendarClock size={18} /> Próximos horários</h2>
        {horarios.length === 0 ? <Vazio titulo="Nenhum horário publicado" /> : (
          <ul className="lista-eventos">
            {horarios.map((h) => (
              <li key={h.id}>
                <div className="ev-data"><strong>{fmtDataCurta(h.inicio)}</strong><small>{fmtHora(h.inicio)}–{fmtHora(h.fim)}</small></div>
                <div className="ev-texto"><span>{h.status === "livre" ? "Livre" : h.status === "solicitado" ? "Pedido recebido" : "Confirmado"}</span></div>
                <Selo cor={h.status === "livre" ? "azul" : h.status === "solicitado" ? "amarelo" : "verde"}>{h.status}</Selo>
                {h.status === "livre" && <button className="icone-btn perigo" title="Remover" onClick={() => rodar(() => backend.remover("prestador_horarios", h.id).then(aoMudar))}><Trash2 size={16} /></button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Trabalhos({ p, trabalhos, aoMudar }) {
  const { usuario } = useApp();
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ titulo: "", descricao: "" });
  const [foto, setFoto] = useState(null);
  const [rodar, ocupado] = useAcao();
  async function salvar() {
    const ok = await rodar(async () => {
      if (!f.titulo.trim()) throw new Error("Dê um título ao trabalho.");
      const foto_url = foto ? await backend.enviarArquivo(foto, usuario.id) : null;
      await backend.inserir("prestador_trabalhos", { prestador_id: p.id, titulo: f.titulo.trim(), descricao: f.descricao || null, foto_url });
      return true;
    }, "Trabalho publicado.");
    if (ok) { setF({ titulo: "", descricao: "" }); setFoto(null); setNovo(false); aoMudar(); }
  }
  return (
    <>
      <div className="acoes-topo"><Botao icone={ImagePlus} onClick={() => setNovo(true)}>Publicar trabalho</Botao></div>
      {trabalhos.length === 0 ? <div className="cartao"><Vazio icone={ImagePlus} titulo="Nenhum trabalho publicado">Mostre fotos de serviços que você já fez. Isso aumenta a confiança dos moradores.</Vazio></div> : (
        <div className="galeria galeria-grande">
          {trabalhos.map((t) => (
            <figure key={t.id}>
              {t.foto_url ? <img src={t.foto_url} alt={t.titulo} /> : <div className="sem-foto"><Briefcase /></div>}
              <figcaption>
                <strong>{t.titulo}</strong>{t.descricao && <small>{t.descricao}</small>}
                <button className="icone-btn perigo" title="Apagar" onClick={() => confirmar("Apagar este trabalho?").then((ok) => ok && (rodar(() => backend.remover("prestador_trabalhos", t.id).then(aoMudar))))}><Trash2 size={15} /></button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <Modal titulo="Publicar trabalho" aberto={novo} aoFechar={() => setNovo(false)} rodape={<Botao carregando={ocupado} onClick={salvar}>Publicar</Botao>}>
        <Campo rotulo="Título"><input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: Pintura de apartamento 70 m²" /></Campo>
        <Campo rotulo="Descrição"><textarea rows={3} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></Campo>
        <Campo rotulo="Foto"><input type="file" accept="image/*" onChange={(e) => setFoto(e.target.files[0])} /></Campo>
      </Modal>
    </>
  );
}
