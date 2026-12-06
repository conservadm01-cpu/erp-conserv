import React, { useMemo, useState } from "react";
import { ArrowLeft, Gamepad2, MessageCircle, RotateCcw, Trophy } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { Avatar, Botao, Cabecalho, Carregando, useAcao } from "../components/ui.jsx";
import { JOGOS, PASSATEMPOS, SELOS, jogoPorId, jogouHoje, montarRanking, sequenciaPalavra } from "./jogos/comum.js";
import Quiz from "./jogos/Quiz.jsx";
import Lixo from "./jogos/Lixo.jsx";
import Desperdicio from "./jogos/Desperdicio.jsx";
import Conflitos from "./jogos/Conflitos.jsx";
import Memoria from "./jogos/Memoria.jsx";
import Palavra from "./jogos/Palavra.jsx";
import CacaPalavras from "./jogos/CacaPalavras.jsx";
import ApagaLuz from "./jogos/ApagaLuz.jsx";
import Encanador from "./jogos/Encanador.jsx";
import Portaria from "./jogos/Portaria.jsx";

const COMPONENTES = { quiz: Quiz, lixo: Lixo, desperdicio: Desperdicio, conflitos: Conflitos, memoria: Memoria, palavra: Palavra, cacapalavras: CacaPalavras, apagaluz: ApagaLuz, encanador: Encanador, portaria: Portaria };
const inicioDoMes = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString(); };

export default function Jogos() {
  const { condo, usuario, nome, membroDe } = useApp();
  const [partidas, carregando, recarregar] = useLista("jogo_partidas", { where: [["condominio_id", "eq", condo.id]], order: ["criado_em", "desc"], limit: 3000 });
  // #/jogos?jogo=palavra abre o jogo direto (atalho da tela inicial)
  const [jogando, setJogando] = useState(() => {
    const id = new URLSearchParams(window.location.hash.split("?")[1] || "").get("jogo");
    return COMPONENTES[id] ? id : null;
  });
  const [rodada, setRodada] = useState(0);      // muda para reiniciar o jogo
  const [resultado, setResultado] = useState(null);
  const [periodo, setPeriodo] = useState("mes");

  const minhas = partidas.filter((p) => p.user_id === usuario.id);
  const recorde = (jogo, lista = minhas) => Math.max(0, ...lista.filter((p) => p.jogo === jogo).map((p) => p.pontos));
  const ranking = useMemo(() => {
    const desde = inicioDoMes();
    return montarRanking(periodo === "mes" ? partidas.filter((p) => p.criado_em >= desde) : partidas);
  }, [partidas, periodo]);

  async function terminar(r) {
    const antes = minhas;
    const selosAntes = SELOS.filter((s) => s.ok(antes)).map((s) => s.id);
    const nova = { condominio_id: condo.id, jogo: jogando, pontos: Math.round(r.pontos), acertos: r.acertos ?? null, total: r.total ?? null };
    let salvo = true;
    try { await backend.inserir("jogo_partidas", nova); } catch (e) { console.error(e); salvo = false; }
    const depois = [{ ...nova, user_id: usuario.id }, ...antes];
    setResultado({
      ...r, pontos: nova.pontos, jogo: jogando, salvo,
      recordeAntes: recorde(jogando, antes),
      selosNovos: SELOS.filter((s) => s.ok(depois) && !selosAntes.includes(s.id)),
    });
    recarregar();
  }
  const jogar = (id) => { setResultado(null); setJogando(id); setRodada((n) => n + 1); window.scrollTo(0, 0); };
  const sair = () => { setResultado(null); setJogando(null); };

  if (jogando) {
    const j = jogoPorId(jogando);
    const Componente = COMPONENTES[jogando];
    return (
      <div className="pagina jg-pagina" style={{ "--jg-cor": j.cor }}>
        <div className="jg-topo">
          <button className="icone-btn" onClick={sair} aria-label="Voltar aos jogos"><ArrowLeft /></button>
          <span className="jg-topo-emoji">{j.emoji}</span>
          <div><h1>{j.nome}</h1><small>{j.aprende}</small></div>
        </div>
        {resultado ? (
          <Resultado r={resultado} jogo={j} ranking={ranking} usuario={usuario} condo={condo} aoJogar={() => jogar(jogando)} aoSair={sair} />
        ) : carregando ? <Carregando /> : (
          <Componente key={rodada} aoTerminar={terminar} minhas={minhas} />
        )}
      </div>
    );
  }

  const meusSelos = SELOS.filter((s) => s.ok(minhas));
  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Jogos do condomínio" sub="Jogos rápidos para aprender, se divertir e resolver o dia a dia do prédio, e ainda disputar com os vizinhos" />
      <div className="jg-hub">
        <div className="jg-lista">
          <h2 className="jg-secao">🎲 Passatempos <small>para relaxar e voltar todo dia</small></h2>
          <div className="jg-passatempos">
            {PASSATEMPOS.map((j) => {
              const rec = recorde(j.id);
              const feito = j.diario && jogouHoje(minhas, j.id);
              const seq = j.diario ? sequenciaPalavra(minhas) : 0;
              return (
                <button key={j.id} className={`jg-mini ${j.diario ? "diario" : ""}`} style={{ "--jg-cor": j.cor }} onClick={() => jogar(j.id)}>
                  {j.diario && <span className="jg-fita">{feito ? "✅ Feito hoje" : "🆕 Novo hoje"}</span>}
                  <span className="jg-mini-emoji">{j.emoji}</span>
                  <strong>{j.nome}</strong>
                  <small>{j.resumo}</small>
                  <span className="jg-card-info">
                    <span>⏱️ {j.duracao}</span>
                    {seq > 0 && <span className="jg-recorde">🔥 {seq} dia(s) seguidos</span>}
                    {!j.diario && rec > 0 && <span className="jg-recorde">🏆 {rec}</span>}
                  </span>
                </button>
              );
            })}
          </div>
          <h2 className="jg-secao">🎓 Aprender jogando <small>soluções para o dia a dia do condomínio</small></h2>
          {JOGOS.map((j) => {
            const rec = recorde(j.id);
            return (
              <button key={j.id} className="jg-card" style={{ "--jg-cor": j.cor }} onClick={() => jogar(j.id)}>
                <span className="jg-card-emoji">{j.emoji}</span>
                <span className="jg-card-corpo">
                  <strong>{j.nome}</strong>
                  <small>{j.resumo}</small>
                  <span className="jg-card-info">
                    <span>⏱️ {j.duracao}</span>
                    <span>🎯 {j.aprende}</span>
                    {rec > 0 && <span className="jg-recorde">🏆 Seu recorde: {rec}/{j.maximo}</span>}
                  </span>
                </span>
                <span className="jg-card-jogar">Jogar</span>
              </button>
            );
          })}
        </div>
        <aside className="jg-lado">
          <section className="cartao jg-ranking">
            <div className="jg-lado-titulo">
              <h3><Trophy size={18} /> Ranking do condomínio</h3>
              <div className="segmentado pequeno">
                <button className={periodo === "mes" ? "ativo" : ""} onClick={() => setPeriodo("mes")}>Este mês</button>
                <button className={periodo === "sempre" ? "ativo" : ""} onClick={() => setPeriodo("sempre")}>Sempre</button>
              </div>
            </div>
            {carregando ? <Carregando /> : ranking.length === 0 ? (
              <p className="jg-vazio">Ninguém jogou ainda. Seja o primeiro! 🎮</p>
            ) : (
              <ol>
                {ranking.slice(0, 10).map((r, k) => {
                  const m = membroDe(r.user_id);
                  return (
                    <li key={r.user_id} className={r.user_id === usuario.id ? "eu" : ""}>
                      <span className="jg-pos">{["🥇", "🥈", "🥉"][k] || `${k + 1}º`}</span>
                      <Avatar nome={nome(r.user_id)} tamanho={28} />
                      <span className="jg-quem"><b>{nome(r.user_id)}{r.user_id === usuario.id ? " (você)" : ""}</b><small>{m?.unidade ? `${m.bloco ? m.bloco + " · " : ""}${m.unidade}` : ""} · {r.jogos} jogo(s)</small></span>
                      <span className="jg-pts">{r.pontos}</span>
                    </li>
                  );
                })}
              </ol>
            )}
            <p className="jg-nota">Vale o melhor resultado de cada pessoa em cada jogo.</p>
          </section>
          <section className="cartao jg-selos">
            <h3>Meus selos · {meusSelos.length}/{SELOS.length}</h3>
            <div className="jg-selos-grade">
              {SELOS.map((s) => {
                const tem = meusSelos.includes(s);
                return (
                  <div key={s.id} className={`jg-selo ${tem ? "tem" : ""}`} title={s.como}>
                    <span>{tem ? s.emoji : "🔒"}</span>
                    <b>{s.nome}</b>
                    <small>{s.como}</small>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Resultado({ r, jogo, ranking, usuario, condo, aoJogar, aoSair }) {
  const novoRecorde = r.pontos > r.recordeAntes;
  const pos = ranking.findIndex((x) => x.user_id === usuario.id);
  const pct = Math.round((r.pontos / jogo.maximo) * 100);
  const [rodar, enviando] = useAcao();
  const compartilhar = () => rodar(async () => {
    const conversas = await backend.listar("conversas", { where: [["condominio_id", "eq", condo.id], ["tipo", "eq", "geral"]] });
    if (!conversas[0]) throw new Error("O condomínio ainda não tem o chat geral.");
    await backend.inserir("mensagens", { conversa_id: conversas[0].id, condominio_id: condo.id, texto: `🎮 Fiz ${r.pontos} pontos no ${jogo.nome} ${jogo.emoji}! Quem me supera? (Menu → Jogos)`, notificar_whatsapp: false });
  }, "Desafio enviado no chat geral!");

  return (
    <div className="jg-resultado">
      <div className="jg-confete" aria-hidden>{pct >= 70 ? "🎉" : pct >= 40 ? "👏" : "💪"}</div>
      <div className="jg-pontos"><b>{r.pontos}</b><span>de {jogo.maximo} pontos</span></div>
      {novoRecorde && r.recordeAntes > 0 && <div className="jg-badge-recorde">🏆 Novo recorde! Antes: {r.recordeAntes}</div>}
      <p className="jg-frase">{r.frase}</p>
      {pos >= 0 && <p className="jg-posicao">Você está em <b>{pos + 1}º lugar</b> no ranking do mês do condomínio.</p>}
      {r.selosNovos.length > 0 && (
        <div className="jg-selos-novos">
          {r.selosNovos.map((s) => <div key={s.id} className="jg-selo tem"><span>{s.emoji}</span><b>Selo conquistado: {s.nome}</b></div>)}
        </div>
      )}
      {!r.salvo && <p className="alerta alerta-erro">Não foi possível salvar a pontuação agora.</p>}
      <div className="jg-acoes">
        <Botao icone={RotateCcw} onClick={aoJogar}>Jogar de novo</Botao>
        <Botao variante="secundario" icone={MessageCircle} onClick={compartilhar} carregando={enviando}>Desafiar os vizinhos no chat</Botao>
        <Botao variante="fantasma" icone={Gamepad2} onClick={aoSair}>Outros jogos</Botao>
      </div>
    </div>
  );
}
