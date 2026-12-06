import React, { useMemo, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus, Wrench, X, Trash2, Info } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import {
  dataISO, fmtDataCurta, fmtDataHora, fmtHora, fmtMes, juntarDataHora, mesmoDia, MODELOS_SERVICO,
  RECORRENCIAS, somarRecorrencia, TIPOS_SERVICO,
} from "../lib/util.js";
import { Abas, Botao, Cabecalho, Campo, Modal, Selo, Vazio, useAcao, useAviso, confirmar } from "../components/ui.jsx";

const STATUS_RESERVA = { pendente: ["amarelo", "Aguardando aprovação"], confirmada: ["verde", "Confirmada"], recusada: ["vermelho", "Recusada"], cancelada: ["cinza", "Cancelada"] };

export default function Agenda() {
  const { condo, usuario, ehGestor, ehEquipe, nome } = useApp();
  const [mes, setMes] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; });
  const [dia, setDia] = useState(() => new Date());
  const [filtroArea, setFiltroArea] = useState("");
  const [aba, setAba] = useState("calendario");
  const [modal, setModal] = useState(null); // {tipo:'reserva'|'servico'|'evento', ...}

  const ini = new Date(mes); ini.setDate(ini.getDate() - 7);
  const fim = new Date(mes); fim.setMonth(fim.getMonth() + 1); fim.setDate(fim.getDate() + 7);
  const [areas] = useLista("areas", { where: [["condominio_id", "eq", condo.id]], order: ["nome", "asc"] });
  const [reservas, , recR] = useLista("reservas", { where: [["condominio_id", "eq", condo.id], ["inicio", "lt", fim.toISOString()], ["fim", "gt", ini.toISOString()]] }, { ouvir: condo.id });
  const [servicos, , recS] = useLista("servicos", { where: [["condominio_id", "eq", condo.id], ["inicio", "lt", fim.toISOString()], ["fim", "gt", ini.toISOString()]] }, { ouvir: condo.id });
  const agoraIso = useMemo(() => new Date().toISOString(), []);
  const [proximas, , recP] = useLista("reservas", { where: [["condominio_id", "eq", condo.id], ["fim", "gte", agoraIso]], order: ["inicio", "asc"] }, { ouvir: condo.id });
  const [proxServicos, , recPS] = useLista("servicos", { where: [["condominio_id", "eq", condo.id], ["fim", "gte", agoraIso]], order: ["inicio", "asc"], limit: 200 }, { ouvir: condo.id });
  const recarregar = () => { recR(); recS(); recP(); recPS(); };

  const area = (id) => areas.find((a) => a.id === id);
  const eventos = useMemo(() => [
    ...reservas.filter((r) => r.status === "confirmada" || r.status === "pendente").map((r) => ({ ...r, _tipo: "reserva", titulo: area(r.area_id)?.nome || "Espaço", cor: area(r.area_id)?.cor })),
    ...servicos.filter((s) => s.status !== "cancelado").map((s) => ({ ...s, _tipo: "servico", cor: "#64748b" })),
  ].filter((e) => !filtroArea || e.area_id === filtroArea).sort((a, b) => a.inicio.localeCompare(b.inicio)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [reservas, servicos, areas, filtroArea]);

  // Monta a grade do mês começando no domingo.
  const dias = useMemo(() => {
    const d0 = new Date(mes); d0.setDate(1 - d0.getDay());
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(d0); d.setDate(d0.getDate() + i); return d; });
  }, [mes]);
  const doDia = (d) => eventos.filter((e) => mesmoDia(e.inicio, d) || (new Date(e.inicio) < d && new Date(e.fim) > d));

  const mudarMes = (n) => { const d = new Date(mes); d.setMonth(d.getMonth() + n); setMes(d); };
  const pendentes = proximas.filter((r) => r.status === "pendente");
  const minhas = proximas.filter((r) => r.user_id === usuario.id);

  return (
    <div className="pagina">
      <Cabecalho titulo="Agenda das áreas comuns" sub="Reservas dos moradores e serviços programados nos espaços do condomínio">
        <Botao icone={Plus} onClick={() => setModal({ tipo: "reserva", data: dataISO(dia) })}>Reservar</Botao>
        {ehGestor && <Botao variante="secundario" icone={Wrench} onClick={() => setModal({ tipo: "servico", data: dataISO(dia) })}>Agendar serviço</Botao>}
      </Cabecalho>

      <Abas ativa={aba} aoMudar={setAba} abas={[
        ["calendario", "Calendário"],
        ["minhas", "Minhas reservas", minhas.length],
        ["servicos", "Serviços programados"],
        ...(ehGestor ? [["aprovar", "Aprovar reservas", pendentes.length]] : []),
        ["espacos", "Espaços e regras"],
      ]} />

      {aba === "calendario" && (
        <div className="agenda">
          <div className="cartao calendario">
            <div className="cal-topo">
              <button className="icone-btn" onClick={() => mudarMes(-1)} aria-label="Mês anterior"><ChevronLeft /></button>
              <strong className="cal-mes">{fmtMes(mes)}</strong>
              <button className="icone-btn" onClick={() => mudarMes(1)} aria-label="Próximo mês"><ChevronRight /></button>
              <select value={filtroArea} onChange={(e) => setFiltroArea(e.target.value)} aria-label="Filtrar espaço">
                <option value="">Todos os espaços</option>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
            </div>
            <div className="cal-grade">
              {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <div key={d} className="cal-sem">{d}</div>)}
              {dias.map((d) => {
                const evs = doDia(d);
                return (
                  <button key={d.toISOString()} onClick={() => setDia(d)}
                    className={`cal-dia ${d.getMonth() !== mes.getMonth() ? "fora" : ""} ${mesmoDia(d, new Date()) ? "hoje" : ""} ${mesmoDia(d, dia) ? "sel" : ""}`}>
                    <span>{d.getDate()}</span>
                    <div className="cal-pontos">
                      {evs.slice(0, 4).map((e) => <i key={e.id} style={{ background: e.cor }} className={e._tipo === "servico" ? "q" : ""} />)}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="legenda">
              {areas.map((a) => <span key={a.id}><i style={{ background: a.cor }} />{a.nome}</span>)}
              <span><i className="q" style={{ background: "#64748b" }} />Serviço</span>
            </div>
          </div>

          <div className="cartao dia-lista">
            <div className="cartao-topo">
              <h2>{fmtDataCurta(dia)}</h2>
              <button className="link" onClick={() => setModal({ tipo: "reserva", data: dataISO(dia) })}>+ Reservar neste dia</button>
            </div>
            {doDia(dia).length === 0 ? <Vazio icone={CalendarDays} titulo="Dia livre">Nenhuma reserva ou serviço.</Vazio> : (
              <ul className="lista-eventos">
                {doDia(dia).map((e) => (
                  <li key={e.id} className="clicavel" onClick={() => setModal({ tipo: "evento", evento: e })}>
                    <div className="ev-barra" style={{ background: e.cor }} />
                    <div className="ev-data"><strong>{fmtHora(e.inicio)}</strong><small>{fmtHora(e.fim)}</small></div>
                    <div className="ev-texto">
                      <span>{e._tipo === "servico" && <Wrench size={13} />} {e.titulo}</span>
                      <small>
                        {e._tipo === "reserva" ? nome(e.user_id) : [TIPOS_SERVICO[e.tipo], area(e.area_id)?.nome, e.responsavel].filter(Boolean).join(" · ")}
                      </small>
                    </div>
                    {e._tipo === "reserva" && e.status === "pendente" && <Selo cor="amarelo">Aguardando</Selo>}
                    {e._tipo === "servico" && e.status === "concluido" && <Selo cor="verde">Concluído</Selo>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {aba === "minhas" && (
        <ListaReservas lista={minhas} area={area} vazio="Você não tem reservas futuras." onAbrir={(e) => setModal({ tipo: "evento", evento: { ...e, _tipo: "reserva", titulo: area(e.area_id)?.nome } })} />
      )}
      {aba === "aprovar" && (
        <ListaReservas lista={pendentes} area={area} vazio="Nenhuma reserva aguardando aprovação." mostrarQuem onAbrir={(e) => setModal({ tipo: "evento", evento: { ...e, _tipo: "reserva", titulo: area(e.area_id)?.nome } })} />
      )}
      {aba === "servicos" && (
        <div className="cartao">
          {proxServicos.filter((s) => s.status !== "cancelado").length === 0 ? <Vazio icone={Wrench} titulo="Nenhum serviço programado" /> : (
            <ul className="lista-eventos">
              {proxServicos.filter((s) => s.status !== "cancelado").map((s) => (
                <li key={s.id} className="clicavel" onClick={() => setModal({ tipo: "evento", evento: { ...s, _tipo: "servico" } })}>
                  <div className="ev-data"><strong>{fmtDataCurta(s.inicio)}</strong><small>{fmtHora(s.inicio)}–{fmtHora(s.fim)}</small></div>
                  <div className="ev-texto">
                    <span>{s.titulo}</span>
                    <small>{[TIPOS_SERVICO[s.tipo], area(s.area_id)?.nome || "Condomínio todo", s.responsavel, s.recorrencia !== "nenhuma" ? RECORRENCIAS[s.recorrencia].nome : null].filter(Boolean).join(" · ")}</small>
                  </div>
                  <Selo cor={s.status === "concluido" ? "verde" : "azul"}>{s.status === "concluido" ? "Concluído" : "Agendado"}</Selo>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {aba === "espacos" && <Espacos areas={areas} />}

      {modal?.tipo === "reserva" && <NovaReserva areas={areas.filter((a) => a.ativa)} dataInicial={modal.data} aoFechar={() => setModal(null)} aoSalvar={recarregar} />}
      {modal?.tipo === "servico" && <NovoServico areas={areas} dataInicial={modal.data} aoFechar={() => setModal(null)} aoSalvar={recarregar} />}
      {modal?.tipo === "evento" && <DetalheEvento evento={modal.evento} area={area} ehGestor={ehGestor} ehEquipe={ehEquipe} aoFechar={() => setModal(null)} aoSalvar={recarregar} />}
    </div>
  );
}

function ListaReservas({ lista, area, vazio, onAbrir, mostrarQuem }) {
  const { nome, membroDe } = useApp();
  if (!lista.length) return <div className="cartao"><Vazio icone={CalendarDays} titulo={vazio} /></div>;
  return (
    <div className="cartao">
      <ul className="lista-eventos">
        {lista.map((r) => {
          const m = membroDe(r.user_id);
          return (
            <li key={r.id} className="clicavel" onClick={() => onAbrir(r)}>
              <div className="ev-barra" style={{ background: area(r.area_id)?.cor }} />
              <div className="ev-data"><strong>{fmtDataCurta(r.inicio)}</strong><small>{fmtHora(r.inicio)}–{fmtHora(r.fim)}</small></div>
              <div className="ev-texto">
                <span>{area(r.area_id)?.nome}</span>
                <small>{mostrarQuem ? `${nome(r.user_id)}${m?.unidade ? ` · ${[m.bloco, m.unidade].filter(Boolean).join("-")}` : ""}` : r.observacao}</small>
              </div>
              <Selo cor={STATUS_RESERVA[r.status][0]}>{STATUS_RESERVA[r.status][1]}</Selo>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function NovaReserva({ areas, dataInicial, aoFechar, aoSalvar }) {
  const { condo } = useApp();
  const avisar = useAviso();
  const [f, setF] = useState({ area_id: areas[0]?.id || "", data: dataInicial, ini: "12:00", fim: "16:00", observacao: "", aceite: false });
  const [rodar, ocupado] = useAcao();
  const a = areas.find((x) => x.id === f.area_id);
  async function salvar() {
    if (!f.area_id) return avisar("Escolha o espaço.", "erro");
    if (!f.aceite) return avisar("Confirme que leu as regras do espaço.", "erro");
    const r = await rodar(() => backend.inserir("reservas", {
      condominio_id: condo.id, area_id: f.area_id, inicio: juntarDataHora(f.data, f.ini), fim: juntarDataHora(f.data, f.fim), observacao: f.observacao || null,
    }));
    if (r) {
      avisar(r.status === "pendente" ? "Reserva enviada! Aguarde a aprovação da gestão." : "Reserva confirmada!");
      aoSalvar();
      aoFechar();
    }
  }
  return (
    <Modal titulo="Reservar espaço" aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Confirmar reserva</Botao>}>
      {!areas.length ? <Vazio titulo="Nenhum espaço disponível">A gestão ainda não cadastrou os espaços.</Vazio> : (
        <>
          <Campo rotulo="Espaço">
            <select value={f.area_id} onChange={(e) => setF({ ...f, area_id: e.target.value })}>{areas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
          </Campo>
          {a && (
            <div className="alerta alerta-info">
              <Info size={16} />
              <div>
                {a.descricao && <div>{a.descricao}</div>}
                <div>Antecedência mínima: {a.antecedencia_min_horas} h · Duração máxima: {a.duracao_max_horas} h{a.capacidade ? ` · Até ${a.capacidade} pessoas` : ""}</div>
                {a.exige_aprovacao && <div><strong>Precisa de aprovação da gestão.</strong></div>}
                {a.regras && <div className="regras">Regras: {a.regras}</div>}
              </div>
            </div>
          )}
          <div className="linha">
            <Campo rotulo="Data"><input type="date" value={f.data} min={dataISO(new Date())} onChange={(e) => setF({ ...f, data: e.target.value })} /></Campo>
            <Campo rotulo="Início"><input type="time" value={f.ini} onChange={(e) => setF({ ...f, ini: e.target.value })} /></Campo>
            <Campo rotulo="Fim"><input type="time" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></Campo>
          </div>
          <Campo rotulo="Observação (opcional)"><input value={f.observacao} placeholder="Ex.: aniversário, 15 convidados" onChange={(e) => setF({ ...f, observacao: e.target.value })} /></Campo>
          <label className="check"><input type="checkbox" checked={f.aceite} onChange={(e) => setF({ ...f, aceite: e.target.checked })} /> Li e concordo com as regras de uso do espaço</label>
        </>
      )}
    </Modal>
  );
}

function NovoServico({ areas, dataInicial, aoFechar, aoSalvar }) {
  const { condo } = useApp();
  const avisar = useAviso();
  const [f, setF] = useState({ titulo: "", tipo: "manutencao", area_id: "", data: dataInicial, ini: "08:00", fim: "12:00", recorrencia: "nenhuma", vezes: 6, responsavel: "", bloqueia_area: true, observacao: "" });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  function usarModelo(i) {
    const m = MODELOS_SERVICO[i];
    if (!m) return;
    const [h] = f.ini.split(":").map(Number);
    setF({ ...f, titulo: m.titulo, tipo: m.tipo, recorrencia: m.recorrencia, observacao: m.obs, fim: `${String(Math.min(23, h + m.duracao)).padStart(2, "0")}:00`, vezes: m.recorrencia === "semanal" ? 8 : m.recorrencia === "anual" ? 2 : 4 });
  }

  async function salvar() {
    if (!f.titulo.trim()) return avisar("Informe o que será feito.", "erro");
    const inicio = new Date(juntarDataHora(f.data, f.ini));
    const fim = new Date(juntarDataHora(f.data, f.fim));
    if (fim <= inicio) return avisar("O horário final deve ser depois do inicial.", "erro");
    const n = f.recorrencia === "nenhuma" ? 1 : Math.max(1, Math.min(52, Number(f.vezes) || 1));
    const serie_id = n > 1 ? crypto.randomUUID() : null;
    const linhas = Array.from({ length: n }, (_, i) => ({
      condominio_id: condo.id, area_id: f.area_id || null, serie_id, titulo: f.titulo.trim(), tipo: f.tipo,
      inicio: somarRecorrencia(inicio, f.recorrencia, i).toISOString(), fim: somarRecorrencia(fim, f.recorrencia, i).toISOString(),
      recorrencia: f.recorrencia, responsavel: f.responsavel || null, bloqueia_area: !!f.area_id && f.bloqueia_area, observacao: f.observacao || null,
    }));
    const r = await rodar(() => backend.inserir("servicos", linhas));
    if (r) {
      avisar(n > 1 ? `${n} datas agendadas.` : "Serviço agendado.");
      aoSalvar();
      aoFechar();
    }
  }

  return (
    <Modal titulo="Agendar serviço em área comum" aberto aoFechar={aoFechar} largo rodape={<Botao carregando={ocupado} onClick={salvar}>Agendar</Botao>}>
      <Campo rotulo="Usar um modelo do checklist de manutenção (opcional)">
        <select defaultValue="" onChange={(e) => usarModelo(Number(e.target.value))}>
          <option value="" disabled>Escolha um modelo…</option>
          {MODELOS_SERVICO.map((m, i) => <option key={m.titulo} value={i}>{m.titulo} — {RECORRENCIAS[m.recorrencia].nome.toLowerCase()}</option>)}
        </select>
      </Campo>
      <div className="linha">
        <Campo rotulo="O que será feito" className="cresce"><input value={f.titulo} onChange={set("titulo")} /></Campo>
        <Campo rotulo="Tipo"><select value={f.tipo} onChange={set("tipo")}>{Object.entries(TIPOS_SERVICO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Espaço" className="cresce">
          <select value={f.area_id} onChange={set("area_id")}>
            <option value="">Condomínio todo / outro local</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Responsável / empresa" className="cresce"><input value={f.responsavel} onChange={set("responsavel")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Data"><input type="date" value={f.data} onChange={set("data")} /></Campo>
        <Campo rotulo="Início"><input type="time" value={f.ini} onChange={set("ini")} /></Campo>
        <Campo rotulo="Fim"><input type="time" value={f.fim} onChange={set("fim")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Repetição" className="cresce">
          <select value={f.recorrencia} onChange={set("recorrencia")}>{Object.entries(RECORRENCIAS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}</select>
        </Campo>
        {f.recorrencia !== "nenhuma" && <Campo rotulo="Quantas vezes"><input type="number" min={2} max={52} value={f.vezes} onChange={set("vezes")} /></Campo>}
      </div>
      {f.area_id && <label className="check"><input type="checkbox" checked={f.bloqueia_area} onChange={set("bloqueia_area")} /> Bloquear reservas do espaço durante o serviço</label>}
      <Campo rotulo="Observações"><textarea rows={2} value={f.observacao} onChange={set("observacao")} /></Campo>
    </Modal>
  );
}

function DetalheEvento({ evento: e, area, ehGestor, ehEquipe, aoFechar, aoSalvar }) {
  const { usuario, nome, membroDe } = useApp();
  const [rodar, ocupado] = useAcao();
  const acao = (fn, msg) => rodar(async () => { await fn(); aoSalvar(); aoFechar(); }, msg);
  const m = e.user_id ? membroDe(e.user_id) : null;
  const futuro = new Date(e.fim) > new Date();

  if (e._tipo === "reserva") {
    const dono = e.user_id === usuario.id;
    return (
      <Modal titulo={`Reserva — ${e.titulo || area(e.area_id)?.nome}`} aberto aoFechar={aoFechar}
        rodape={<>
          {ehGestor && e.status === "pendente" && <>
            <Botao variante="perigo-suave" icone={X} carregando={ocupado} onClick={() => acao(() => backend.atualizar("reservas", e.id, { status: "recusada" }), "Reserva recusada.")}>Recusar</Botao>
            <Botao icone={Check} carregando={ocupado} onClick={() => acao(() => backend.atualizar("reservas", e.id, { status: "confirmada" }), "Reserva aprovada.")}>Aprovar</Botao>
          </>}
          {(dono || ehGestor) && futuro && ["pendente", "confirmada"].includes(e.status) &&
            <Botao variante="secundario" carregando={ocupado} onClick={() => confirmar("Cancelar esta reserva?").then((ok) => ok && (acao(() => backend.atualizar("reservas", e.id, { status: "cancelada" }), "Reserva cancelada.")))}>Cancelar reserva</Botao>}
        </>}>
        <dl className="detalhes">
          <dt>Quando</dt><dd>{fmtDataHora(e.inicio)} até {fmtHora(e.fim)}</dd>
          <dt>Reservado por</dt><dd>{nome(e.user_id)}{m?.unidade ? ` · ${[m.bloco, m.unidade].filter(Boolean).join("-")}` : ""}</dd>
          <dt>Situação</dt><dd><Selo cor={STATUS_RESERVA[e.status][0]}>{STATUS_RESERVA[e.status][1]}</Selo></dd>
          {e.observacao && <><dt>Observação</dt><dd>{e.observacao}</dd></>}
        </dl>
      </Modal>
    );
  }
  return (
    <Modal titulo={e.titulo} aberto aoFechar={aoFechar}
      rodape={<>
        {ehGestor && <Botao variante="perigo-suave" icone={Trash2} carregando={ocupado} onClick={() => confirmar("Cancelar este serviço?").then((ok) => ok && (acao(() => backend.atualizar("servicos", e.id, { status: "cancelado" }), "Serviço cancelado.")))}>Cancelar</Botao>}
        {ehEquipe && e.status === "agendado" && <Botao icone={Check} carregando={ocupado} onClick={() => acao(() => backend.atualizar("servicos", e.id, { status: "concluido" }), "Marcado como concluído.")}>Marcar como concluído</Botao>}
        {ehEquipe && e.status === "concluido" && <Botao variante="secundario" carregando={ocupado} onClick={() => acao(() => backend.atualizar("servicos", e.id, { status: "agendado" }))}>Reabrir</Botao>}
      </>}>
      <dl className="detalhes">
        <dt>Quando</dt><dd>{fmtDataHora(e.inicio)} até {fmtHora(e.fim)}</dd>
        <dt>Tipo</dt><dd>{TIPOS_SERVICO[e.tipo]}</dd>
        <dt>Local</dt><dd>{area(e.area_id)?.nome || "Condomínio todo / outro local"}{e.bloqueia_area && e.area_id ? " (reservas bloqueadas)" : ""}</dd>
        {e.responsavel && <><dt>Responsável</dt><dd>{e.responsavel}</dd></>}
        <dt>Repetição</dt><dd>{RECORRENCIAS[e.recorrencia]?.nome}</dd>
        <dt>Situação</dt><dd><Selo cor={e.status === "concluido" ? "verde" : "azul"}>{e.status === "concluido" ? "Concluído" : "Agendado"}</Selo></dd>
        {e.observacao && <><dt>Observações</dt><dd>{e.observacao}</dd></>}
      </dl>
    </Modal>
  );
}

function Espacos({ areas }) {
  if (!areas.length) return <div className="cartao"><Vazio icone={CalendarDays} titulo="Nenhum espaço cadastrado">A gestão cadastra os espaços em Gestão → Espaços.</Vazio></div>;
  return (
    <div className="grade-cartoes">
      {areas.map((a) => (
        <div key={a.id} className="cartao espaco" style={{ borderTopColor: a.cor }}>
          <h3>{a.nome} {!a.ativa && <Selo cor="vermelho">Indisponível</Selo>}</h3>
          {a.descricao && <p>{a.descricao}</p>}
          <ul className="mini">
            {a.capacidade ? <li>Capacidade: {a.capacidade} pessoas</li> : null}
            <li>Antecedência mínima: {a.antecedencia_min_horas} h</li>
            <li>Duração máxima: {a.duracao_max_horas} h</li>
            <li>{a.exige_aprovacao ? "Precisa de aprovação da gestão" : "Confirmação automática"}</li>
          </ul>
          {a.regras && <p className="regras"><strong>Regras:</strong> {a.regras}</p>}
        </div>
      ))}
    </div>
  );
}
