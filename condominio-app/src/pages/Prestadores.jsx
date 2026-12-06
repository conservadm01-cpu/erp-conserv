import React, { useMemo, useState } from "react";
import { Briefcase, CalendarClock, MapPin, MessageCircle, Plus, Search, Star, Pencil, Trash2, UserCheck } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { CATEGORIAS_PRESTADOR, fmtData, fmtDataCurta, fmtHora, fmtWhatsapp, linkWhatsapp, normalizarWhatsapp } from "../lib/util.js";
import { Abas, Avatar, Botao, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, useAcao, useAviso, confirmar } from "../components/ui.jsx";

export function Estrelas({ nota, tamanho = 14, aoEscolher }) {
  return (
    <span className="estrelas" aria-label={`${nota?.toFixed?.(1) ?? nota} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={tamanho} className={n <= Math.round(nota) ? "cheia" : ""} onClick={aoEscolher ? () => aoEscolher(n) : undefined} style={aoEscolher ? { cursor: "pointer" } : undefined} />
      ))}
    </span>
  );
}

export default function Prestadores() {
  const { condo, usuario } = useApp();
  const [prestadores, carregando, recP] = useLista("prestadores", { order: ["nome", "asc"] });
  const [avaliacoes, , recA] = useLista("avaliacoes", {});
  const agoraIso = useMemo(() => new Date().toISOString(), []);
  const [horarios, , recH] = useLista("prestador_horarios", { where: [["inicio", "gte", agoraIso]], order: ["inicio", "asc"] });
  const [busca, setBusca] = useState("");
  const [cat, setCat] = useState("");
  const [aba, setAba] = useState("encontrar");
  const [aberto, setAberto] = useState(null);
  const [form, setForm] = useState(null);
  const recarregar = () => { recP(); recA(); recH(); };

  const stats = (pid) => {
    const av = avaliacoes.filter((a) => a.prestador_id === pid);
    return { n: av.length, media: av.length ? av.reduce((s, a) => s + a.nota, 0) / av.length : 0, vizinhos: av.filter((a) => a.condominio_id === condo.id).length };
  };
  const filtrados = prestadores
    .filter((p) => !cat || p.categoria === cat)
    .filter((p) => `${p.nome} ${p.categoria} ${p.descricao || ""} ${p.cidade || ""}`.toLowerCase().includes(busca.toLowerCase()))
    .map((p) => ({ ...p, ...stats(p.id), livres: horarios.filter((h) => h.prestador_id === p.id && h.status === "livre").length }))
    .sort((a, b) => b.vizinhos - a.vizinhos || b.media - a.media || b.n - a.n);
  const categorias = [...new Set(prestadores.map((p) => p.categoria))].sort();
  const minhas = horarios.filter((h) => h.solicitado_por === usuario.id);

  return (
    <div className="pagina">
      <Cabecalho titulo="Prestadores de serviço" sub="Profissionais indicados e avaliados pelos moradores">
        <Botao icone={Plus} onClick={() => setForm({})}>Indicar prestador</Botao>
      </Cabecalho>
      <Abas ativa={aba} aoMudar={setAba} abas={[["encontrar", "Encontrar"], ["minhas", "Meus agendamentos", minhas.length]]} />

      {aba === "encontrar" && (
        <>
          <div className="filtros">
            <div className="input-icone cresce"><Search size={16} /><input placeholder="Buscar: eletricista, faxina, pintura…" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria">
              <option value="">Todas as categorias</option>
              {categorias.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          {carregando ? <Carregando /> : filtrados.length === 0 ? (
            <Vazio icone={Briefcase} titulo="Nenhum prestador encontrado">Indique um profissional de confiança para os vizinhos.</Vazio>
          ) : (
            <div className="grade-cartoes">
              {filtrados.map((p) => (
                <button key={p.id} className="cartao prestador-cartao" onClick={() => setAberto(p.id)}>
                  <div className="pc-topo">
                    <Avatar nome={p.nome} url={p.foto_url} tamanho={46} />
                    <div>
                      <strong>{p.nome}</strong>
                      <Selo cor="azul">{p.categoria}</Selo>
                    </div>
                  </div>
                  <p>{p.descricao ? (p.descricao.length > 110 ? p.descricao.slice(0, 110) + "…" : p.descricao) : "Sem descrição."}</p>
                  <div className="pc-rodape">
                    {p.n ? <span><Estrelas nota={p.media} /> {p.media.toFixed(1)} ({p.n})</span> : <span className="sub">Sem avaliações</span>}
                    {p.vizinhos > 0 && <Selo cor="verde"><UserCheck size={11} /> {p.vizinhos} vizinho{p.vizinhos > 1 ? "s" : ""}</Selo>}
                    {p.livres > 0 && <Selo cor="roxo"><CalendarClock size={11} /> agenda aberta</Selo>}
                    {p.user_id && <Selo>perfil oficial</Selo>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {aba === "minhas" && (
        <div className="cartao">
          {minhas.length === 0 ? <Vazio icone={CalendarClock} titulo="Você não tem agendamentos">Abra o perfil de um prestador e escolha um horário livre.</Vazio> : (
            <ul className="lista-eventos">
              {minhas.map((h) => {
                const p = prestadores.find((x) => x.id === h.prestador_id);
                return (
                  <li key={h.id} className="clicavel" onClick={() => setAberto(h.prestador_id)}>
                    <div className="ev-data"><strong>{fmtDataCurta(h.inicio)}</strong><small>{fmtHora(h.inicio)}–{fmtHora(h.fim)}</small></div>
                    <div className="ev-texto"><span>{p?.nome}</span><small>{h.observacao}</small></div>
                    <Selo cor={h.status === "confirmado" ? "verde" : "amarelo"}>{h.status === "confirmado" ? "Confirmado" : "Aguardando prestador"}</Selo>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {aberto && (
        <DetalhePrestador
          prestador={prestadores.find((p) => p.id === aberto)}
          avaliacoes={avaliacoes.filter((a) => a.prestador_id === aberto)}
          horarios={horarios.filter((h) => h.prestador_id === aberto)}
          aoFechar={() => setAberto(null)} aoMudar={recarregar}
          aoEditar={(p) => { setAberto(null); setForm(p); }}
        />
      )}
      {form && <FormPrestador prestador={form} aoFechar={() => setForm(null)} aoSalvar={recarregar} />}
    </div>
  );
}

function DetalhePrestador({ prestador: p, avaliacoes, horarios, aoFechar, aoMudar, aoEditar }) {
  const { usuario, condo, pessoas } = useApp();
  const avisar = useAviso();
  const [trabalhos] = useLista("prestador_trabalhos", { where: [["prestador_id", "eq", p.id]], order: ["criado_em", "desc"] });
  const minha = avaliacoes.find((a) => a.user_id === usuario.id);
  const [nota, setNota] = useState(minha?.nota || 0);
  const [comentario, setComentario] = useState(minha?.comentario || "");
  const [pedido, setPedido] = useState(null);
  const [obs, setObs] = useState("");
  const [rodar, ocupado] = useAcao();
  const media = avaliacoes.length ? avaliacoes.reduce((s, a) => s + a.nota, 0) / avaliacoes.length : 0;
  const souDono = p.user_id === usuario.id || (!p.user_id && p.criado_por === usuario.id);

  async function avaliar() {
    if (!nota) return avisar("Escolha de 1 a 5 estrelas.", "erro");
    await rodar(async () => {
      if (minha) await backend.atualizar("avaliacoes", minha.id, { nota, comentario: comentario || null });
      else await backend.inserir("avaliacoes", { prestador_id: p.id, condominio_id: condo.id, nota, comentario: comentario || null });
      aoMudar();
    }, "Obrigado pela avaliação!");
  }
  const solicitar = () => rodar(async () => {
    await backend.rpc("solicitar_horario", { p_horario: pedido.id, p_condominio: condo.id, p_obs: obs || null });
    setPedido(null); setObs(""); aoMudar();
  }, "Pedido enviado! O prestador vai confirmar.");
  const cancelar = (h) => rodar(async () => { await backend.rpc("cancelar_solicitacao", { p_horario: h.id }); aoMudar(); }, "Pedido cancelado.");

  return (
    <Modal titulo={p.nome} aberto largo aoFechar={aoFechar}>
      <div className="perfil-prestador">
        <div className="pp-topo">
          <Avatar nome={p.nome} url={p.foto_url} tamanho={64} />
          <div className="cresce">
            <Selo cor="azul">{p.categoria}</Selo> {p.user_id ? <Selo>perfil oficial</Selo> : <Selo cor="amarelo">indicado por morador</Selo>}
            <div className="pp-nota">{avaliacoes.length ? <><Estrelas nota={media} /> <strong>{media.toFixed(1)}</strong> · {avaliacoes.length} avaliação(ões)</> : "Ainda sem avaliações"}</div>
            {p.cidade && <small className="sub"><MapPin size={12} /> {p.cidade}</small>}
          </div>
          <div className="pp-acoes">
            {p.whatsapp && <a className="btn btn-whats" href={linkWhatsapp(p.whatsapp, `Olá ${p.nome}! Vi seu perfil no app do ${condo.nome}.`)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> {fmtWhatsapp(p.whatsapp)}</a>}
            {souDono && !p.user_id && <>
              <Botao variante="fantasma" icone={Pencil} onClick={() => aoEditar(p)}>Editar</Botao>
              <Botao variante="fantasma" icone={Trash2} onClick={() => confirmar("Remover esta indicação?").then((ok) => ok && (rodar(async () => { await backend.remover("prestadores", p.id); aoMudar(); aoFechar(); }, "Indicação removida.")))}>Remover</Botao>
            </>}
          </div>
        </div>
        {p.descricao && <p className="texto-longo">{p.descricao}</p>}

        {trabalhos.length > 0 && (
          <>
            <h4>Trabalhos realizados</h4>
            <div className="galeria">
              {trabalhos.map((t) => (
                <figure key={t.id}>
                  {t.foto_url ? <img src={t.foto_url} alt={t.titulo} loading="lazy" /> : <div className="sem-foto"><Briefcase /></div>}
                  <figcaption><strong>{t.titulo}</strong>{t.descricao && <small>{t.descricao}</small>}</figcaption>
                </figure>
              ))}
            </div>
          </>
        )}

        <h4>Agenda disponível</h4>
        {horarios.length === 0 ? <p className="sub">{p.user_id ? "Nenhum horário livre publicado. Combine pelo WhatsApp." : "Este prestador ainda não tem agenda no app."}</p> : (
          <div className="horarios">
            {horarios.map((h) => {
              const meu = h.solicitado_por === usuario.id;
              return (
                <div key={h.id} className={`horario ${h.status}`}>
                  <strong>{fmtDataCurta(h.inicio)}</strong>
                  <span>{fmtHora(h.inicio)}–{fmtHora(h.fim)}</span>
                  {h.status === "livre" ? <Botao variante="secundario" onClick={() => setPedido(h)}>Solicitar</Botao>
                    : meu ? <><Selo cor={h.status === "confirmado" ? "verde" : "amarelo"}>{h.status === "confirmado" ? "Seu — confirmado" : "Seu pedido"}</Selo><button className="link" onClick={() => cancelar(h)}>cancelar</button></>
                    : <Selo>Ocupado</Selo>}
                </div>
              );
            })}
          </div>
        )}
        {pedido && (
          <div className="cartao pedido">
            <strong>Solicitar {fmtDataCurta(pedido.inicio)}, {fmtHora(pedido.inicio)}–{fmtHora(pedido.fim)}</strong>
            <Campo rotulo="O que você precisa?"><input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: trocar 3 tomadas e instalar luminária" /></Campo>
            <p className="sub">O prestador verá seu nome, WhatsApp e o endereço do condomínio para atender você.</p>
            <div className="acoes-linha"><Botao variante="fantasma" onClick={() => setPedido(null)}>Voltar</Botao><Botao carregando={ocupado} onClick={solicitar}>Enviar pedido</Botao></div>
          </div>
        )}

        <h4>Avaliações</h4>
        {!souDono && (
          <div className="cartao avaliar">
            <span>{minha ? "Sua avaliação:" : "Já contratou? Avalie:"}</span>
            <Estrelas nota={nota} tamanho={22} aoEscolher={setNota} />
            <input value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Conte como foi o serviço (opcional)" />
            <Botao carregando={ocupado} onClick={avaliar}>{minha ? "Atualizar" : "Avaliar"}</Botao>
          </div>
        )}
        <ul className="lista-avaliacoes">
          {avaliacoes.map((a) => (
            <li key={a.id}>
              <Estrelas nota={a.nota} /> <strong>{pessoas[a.user_id]?.nome || "Morador de outro condomínio"}</strong>
              {a.condominio_id === condo.id && <Selo cor="verde">vizinho</Selo>} <small className="sub">{fmtData(a.criado_em)}</small>
              {a.comentario && <p>{a.comentario}</p>}
            </li>
          ))}
          {avaliacoes.length === 0 && <li className="sub">Seja o primeiro a avaliar.</li>}
        </ul>
      </div>
    </Modal>
  );
}

// Usado por moradores (indicar) e pelo próprio prestador (editar perfil).
export function FormPrestador({ prestador, aoFechar, aoSalvar, titulo }) {
  const { usuario } = useApp();
  const [f, setF] = useState({ nome: "", categoria: "Eletricista", descricao: "", cidade: "", email: "", ...prestador, whatsapp: prestador.whatsapp ? fmtWhatsapp(prestador.whatsapp) : "" });
  const [foto, setFoto] = useState(null);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function salvar() {
    const ok = await rodar(async () => {
      if (!f.nome.trim()) throw new Error("Informe o nome.");
      const whatsapp = normalizarWhatsapp(f.whatsapp);
      if (!prestador.id && !whatsapp) throw new Error("Informe o WhatsApp do prestador para os vizinhos poderem contatar.");
      const dados = { nome: f.nome.trim(), categoria: f.categoria, descricao: f.descricao || null, whatsapp, cidade: f.cidade || null, email: f.email || null };
      if (foto) dados.foto_url = await backend.enviarArquivo(foto, usuario.id);
      if (prestador.id) await backend.atualizar("prestadores", prestador.id, dados);
      else await backend.inserir("prestadores", { ...dados, user_id: null, criado_por: usuario.id });
      return true;
    }, prestador.id ? "Perfil atualizado." : "Prestador indicado! Obrigado por ajudar os vizinhos.");
    if (ok) { aoSalvar(); aoFechar(); }
  }
  return (
    <Modal titulo={titulo || (prestador.id ? "Editar prestador" : "Indicar um prestador")} aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>}>
      <div className="linha">
        <Campo rotulo="Nome" className="cresce"><input value={f.nome} onChange={set("nome")} /></Campo>
        <Campo rotulo="Categoria"><select value={f.categoria} onChange={set("categoria")}>{CATEGORIAS_PRESTADOR.map((c) => <option key={c}>{c}</option>)}</select></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="WhatsApp" className="cresce"><input type="tel" value={f.whatsapp} onChange={set("whatsapp")} placeholder="(11) 99999-9999" /></Campo>
        <Campo rotulo="Cidade / região" className="cresce"><input value={f.cidade || ""} onChange={set("cidade")} /></Campo>
      </div>
      <Campo rotulo="Descrição dos serviços"><textarea rows={4} value={f.descricao || ""} onChange={set("descricao")} placeholder="O que faz, experiência, diferenciais, faixa de preço…" /></Campo>
      <Campo rotulo="Foto / logo (opcional)"><input type="file" accept="image/*" onChange={(e) => setFoto(e.target.files[0])} /></Campo>
    </Modal>
  );
}
