import React, { useMemo } from "react";
import { AlertTriangle, CalendarDays, Megaphone, MessageCircle, Pin, UserPlus, Wrench, CalendarCheck } from "lucide-react";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { fmtDataCurta, fmtHora, fmtRelativo, TIPOS_SERVICO } from "../lib/util.js";
import { Selo, Vazio } from "../components/ui.jsx";
import { diasPara, fmtDia, TIPOS_CONTA } from "./MinhaPasta.jsx";
import { fmtMoeda } from "../lib/util.js";
import { jogouHoje, sequenciaPalavra } from "./jogos/comum.js";

export default function Inicio() {
  const { condo, usuario, perfil, ehGestor, membros, ir, nome } = useApp();
  const hoje = useMemo(() => new Date().toISOString(), []);
  const semana = useMemo(() => new Date(Date.now() + 7 * 864e5).toISOString(), []);

  const [comunicados] = useLista("comunicados", { where: [["condominio_id", "eq", condo.id]], order: ["criado_em", "desc"], limit: 5 }, { ouvir: condo.id });
  const [reservas] = useLista("reservas", { where: [["condominio_id", "eq", condo.id], ["fim", "gte", hoje], ["inicio", "lte", semana]], order: ["inicio", "asc"] }, { ouvir: condo.id });
  const [servicos] = useLista("servicos", { where: [["condominio_id", "eq", condo.id], ["status", "eq", "agendado"], ["fim", "gte", hoje], ["inicio", "lte", semana]], order: ["inicio", "asc"] }, { ouvir: condo.id });
  const [areas] = useLista("areas", { where: [["condominio_id", "eq", condo.id]] });
  const [ocorrencias] = useLista("ocorrencias", {
    where: [["condominio_id", "eq", condo.id], ["status", "neq", "resolvida"], ...(ehGestor ? [] : [["user_id", "eq", usuario.id]])],
  });

  const area = (id) => areas.find((a) => a.id === id);
  const minhas = reservas.filter((r) => r.user_id === usuario.id && r.status !== "cancelada" && r.status !== "recusada");
  const pendentesReserva = reservas.filter((r) => r.status === "pendente");
  const cadastrosPendentes = membros.filter((m) => m.status === "pendente");
  const fixados = [...comunicados].sort((a, b) => b.fixado - a.fixado);

  const eventos = [
    ...reservas.filter((r) => r.status === "confirmada").map((r) => ({ id: r.id, inicio: r.inicio, fim: r.fim, titulo: `${area(r.area_id)?.nome || "Espaço"} reservado`, sub: nome(r.user_id), tipo: "reserva" })),
    ...servicos.map((s) => ({ id: s.id, inicio: s.inicio, fim: s.fim, titulo: s.titulo, sub: [TIPOS_SERVICO[s.tipo], area(s.area_id)?.nome].filter(Boolean).join(" · "), tipo: "servico" })),
  ].sort((a, b) => a.inicio.localeCompare(b.inicio));

  const saudacao = new Date().getHours() < 12 ? "Bom dia" : new Date().getHours() < 18 ? "Boa tarde" : "Boa noite";

  return (
    <div className="pagina">
      <div className="boas-vindas">
        <h1>{saudacao}, {perfil.nome.split(" ")[0]}!</h1>
        <p className="sub">{condo.nome}</p>
      </div>

      {ehGestor && (cadastrosPendentes.length > 0 || pendentesReserva.length > 0 || ocorrencias.length > 0) && (
        <div className="grade-kpi">
          <button className="kpi" onClick={() => ir("gestao")}>
            <UserPlus size={20} /><strong>{cadastrosPendentes.length}</strong><span>cadastros para aprovar</span>
          </button>
          <button className="kpi" onClick={() => ir("agenda")}>
            <CalendarCheck size={20} /><strong>{pendentesReserva.length}</strong><span>reservas aguardando</span>
          </button>
          <button className="kpi" onClick={() => ir("ocorrencias")}>
            <AlertTriangle size={20} /><strong>{ocorrencias.length}</strong><span>ocorrências em aberto</span>
          </button>
        </div>
      )}

      <div className="grade-2">
        <section className="cartao">
          <div className="cartao-topo">
            <h2><CalendarDays size={18} /> Próximos 7 dias</h2>
            <button className="link" onClick={() => ir("agenda")}>Ver agenda</button>
          </div>
          {eventos.length === 0 ? (
            <Vazio titulo="Nada agendado nesta semana" />
          ) : (
            <ul className="lista-eventos">
              {eventos.slice(0, 8).map((e) => (
                <li key={e.id}>
                  <div className="ev-data"><strong>{fmtDataCurta(e.inicio)}</strong><small>{fmtHora(e.inicio)}–{fmtHora(e.fim)}</small></div>
                  <div className="ev-texto">
                    <span>{e.tipo === "servico" ? <Wrench size={13} /> : null} {e.titulo}</span>
                    <small>{e.sub}</small>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {minhas.length > 0 && (
            <div className="minhas-reservas">
              <strong>Suas reservas:</strong>{" "}
              {minhas.map((r) => (
                <Selo key={r.id} cor={r.status === "confirmada" ? "verde" : "amarelo"}>
                  {area(r.area_id)?.nome} · {fmtDataCurta(r.inicio)} {r.status === "pendente" ? "(aguardando)" : ""}
                </Selo>
              ))}
            </div>
          )}
        </section>

        <section className="cartao">
          <div className="cartao-topo">
            <h2><Megaphone size={18} /> Comunicados</h2>
            <button className="link" onClick={() => ir("comunicados")}>Ver todos</button>
          </div>
          {fixados.length === 0 ? (
            <Vazio titulo="Nenhum comunicado ainda" />
          ) : (
            <ul className="lista-comunicados">
              {fixados.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <strong>{c.fixado && <Pin size={13} />} {c.titulo}</strong>
                  <p>{c.corpo.length > 140 ? `${c.corpo.slice(0, 140)}…` : c.corpo}</p>
                  <small>{fmtRelativo(c.criado_em)}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <LembreteContas />
      <LembreteAgenda />
      <JogoDoDia />

      <div className="atalhos">
        <button onClick={() => ir("agenda")}><CalendarDays size={22} />Reservar espaço</button>
        <button onClick={() => ir("chat")}><MessageCircle size={22} />Falar com a gestão</button>
        <button onClick={() => ir("ocorrencias")}><AlertTriangle size={22} />Registrar ocorrência</button>
        <button onClick={() => ir("prestadores")}><Wrench size={22} />Achar prestador</button>
      </div>
    </div>
  );
}

// Chamada diária para a Palavra do Dia (traz o morador de volta todo dia).
// Lembrete das contas da Minha pasta que vencem em até 3 dias (ou já venceram).
function LembreteContas() {
  const { usuario, ir } = useApp();
  const [contas] = useLista("minhas_contas", { where: [["user_id", "eq", usuario.id], ["pago_em", "is", null]], order: ["vencimento", "asc"] });
  const urgentes = contas.filter((c) => !c.pago_em && diasPara(c.vencimento) <= 3);
  if (!urgentes.length) return null;
  const vencidas = urgentes.filter((c) => diasPara(c.vencimento) < 0).length;
  const total = urgentes.reduce((t, c) => t + (Number(c.valor) || 0), 0);
  const nomes = urgentes.slice(0, 3).map((c) => `${TIPOS_CONTA[c.tipo]?.[0] || "Conta"} (${fmtDia(c.vencimento).slice(0, 5)})`).join(", ");
  return (
    <button className={`lembrete-contas ${vencidas ? "atrasada" : ""}`} onClick={() => ir("pasta")}>
      <span className="jdd-emoji">{vencidas ? "⚠️" : "🧾"}</span>
      <span className="jdd-texto">
        <strong>{vencidas ? `${vencidas} conta${vencidas > 1 ? "s" : ""} vencida${vencidas > 1 ? "s" : ""}` : "Contas vencendo"}: {fmtMoeda(total)}</strong>
        <small>{nomes}{urgentes.length > 3 ? "…" : ""} · só você vê este aviso</small>
      </span>
      <span className="jdd-ir">Ver contas</span>
    </button>
  );
}

// Compromissos de hoje e amanhã da Minha agenda (inclusive os que vieram do Google).
function LembreteAgenda() {
  const { usuario, ir } = useApp();
  const [inicio, fim] = useMemo(() => { const a = new Date(); a.setHours(0, 0, 0, 0); return [new Date(Math.max(a.getTime(), Date.now() - 3600e3)).toISOString(), new Date(a.getTime() + 2 * 864e5).toISOString()]; }, []);
  const [comps] = useLista("meus_compromissos", { where: [["user_id", "eq", usuario.id], ["inicio", "gte", inicio], ["inicio", "lt", fim]], order: ["inicio", "asc"] });
  if (!comps.length) return null;
  const hoje = new Date().toDateString();
  const rot = (c) => `${new Date(c.inicio).toDateString() === hoje ? "Hoje" : "Amanhã"}${c.dia_todo ? "" : " " + fmtHora(c.inicio)}: ${c.titulo}`;
  return (
    <button className="lembrete-contas agenda" onClick={() => ir("pasta?aba=agenda")}>
      <span className="jdd-emoji">📅</span>
      <span className="jdd-texto">
        <strong>{comps.length === 1 ? "1 compromisso" : `${comps.length} compromissos`} até amanhã</strong>
        <small>{comps.slice(0, 2).map(rot).join(" · ")}{comps.length > 2 ? "…" : ""}</small>
      </span>
      <span className="jdd-ir">Ver agenda</span>
    </button>
  );
}

function JogoDoDia() {
  const { condo, usuario, ir } = useApp();
  const [minhas] = useLista("jogo_partidas", { where: [["condominio_id", "eq", condo.id], ["user_id", "eq", usuario.id]], order: ["criado_em", "desc"], limit: 60 });
  const feito = jogouHoje(minhas, "palavra");
  const seq = sequenciaPalavra(minhas);
  return (
    <button className={`jogo-do-dia ${feito ? "feito" : ""}`} onClick={() => ir(feito ? "jogos" : "jogos?jogo=palavra")}>
      <span className="jdd-emoji">{feito ? "✅" : "🔤"}</span>
      <span className="jdd-texto">
        <strong>{feito ? "Palavra do Dia concluída!" : "Palavra do Dia: novo desafio!"}</strong>
        <small>{feito ? "Volte amanhã para manter a sequência. Que tal um passatempo?" : "Descubra a palavra do condomínio em até 6 tentativas."}{seq > 0 ? ` 🔥 ${seq} dia(s) seguidos` : ""}</small>
      </span>
      <span className="jdd-ir">{feito ? "Ver jogos" : "Jogar"}</span>
    </button>
  );
}
