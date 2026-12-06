import React, { useMemo, useState } from "react";
import {
  Camera, Check, ChevronLeft, ChevronRight, ClipboardList, Clock, MapPin, MessageCircle, Pencil, Plus, Sparkles,
  Trash2, Undo2, UserRound, X,
} from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { dataISO, fmtDataCurta, fmtHora, fmtWhatsapp, linkWhatsapp, normalizarWhatsapp, PAPEIS } from "../lib/util.js";
import {
  DIAS_SEMANA, descreverFrequencia, FREQUENCIAS, FUNCOES_COLABORADOR, MODELOS_ROTINA, SITUACOES, somarDias, tarefasDoDia,
} from "../lib/rotinas.js";
import { Abas, Avatar, Botao, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, confirmar, useAcao } from "../components/ui.jsx";

const JANELA_DIAS = 35;

// Carrega tudo do módulo de uma vez (colaboradores, rotinas, tarefas, execuções).
export function useDadosEquipe() {
  const { condo } = useApp();
  const desde = somarDias(new Date(), -JANELA_DIAS);
  const w = [["condominio_id", "eq", condo.id]];
  const [colaboradores, c1, r1] = useLista("colaboradores", { where: w, order: ["nome"] }, { ouvir: condo.id });
  const [rotinas, c2, r2] = useLista("rotinas", { where: w, order: ["horario"] }, { ouvir: condo.id });
  const [tarefas, c3, r3] = useLista("tarefas", { where: [...w, ["data", "gte", desde]] }, { ouvir: condo.id });
  const [execucoes, c4, r4] = useLista("tarefa_execucoes", { where: [...w, ["data", "gte", desde]] }, { ouvir: condo.id });
  const recarregar = () => Promise.all([r1(), r2(), r3(), r4()]);
  return { colaboradores, rotinas, tarefas, execucoes, carregando: c1 || c2 || c3 || c4, recarregar };
}

export default function EquipeTarefas() {
  const { ehGestor, usuario } = useApp();
  const dados = useDadosEquipe();
  const meu = dados.colaboradores.find((c) => c.user_id === usuario.id);
  const [aba, setAba] = useState(ehGestor ? "dia" : "minhas");
  const [dia, setDia] = useState(dataISO(new Date()));
  const [editarRotina, setEditarRotina] = useState(null);
  const [editarTarefa, setEditarTarefa] = useState(null);

  const hoje = dataISO(new Date());
  const atrasadasHoje = tarefasDoDia(hoje, dados).filter((i) => i.situacao === "atrasada").length;
  const abas = ehGestor
    ? [["dia", "Agenda do dia", atrasadasHoje], ["semana", "Semana"], ["rotinas", "Rotinas"], ["colaboradores", "Colaboradores"], ["desempenho", "Desempenho"]]
    : [["minhas", "Minhas tarefas"], ["dia", "Equipe hoje"]];

  return (
    <div className="pagina">
      <Cabecalho titulo={ehGestor ? "Equipe e tarefas" : "Minhas tarefas"}
        sub={ehGestor ? "Colaboradores do condomínio, rotinas e o que foi feito em cada dia" : "O que você tem para fazer hoje. Marque cada tarefa ao terminar."}>
        {ehGestor && <>
          <Botao variante="secundario" icone={Plus} onClick={() => setEditarTarefa({ data: dia })}>Tarefa avulsa</Botao>
          <Botao icone={Plus} onClick={() => setEditarRotina({})}>Nova rotina</Botao>
        </>}
      </Cabecalho>
      <Abas ativa={aba} aoMudar={setAba} abas={abas} />
      {dados.carregando ? <Carregando /> : <>
        {aba === "minhas" && <AgendaDia dados={dados} dia={dia} setDia={setDia} somente={meu ? meu.id : undefined} aviso={!meu} />}
        {aba === "dia" && <AgendaDia dados={dados} dia={dia} setDia={setDia} aoEditar={ehGestor ? setEditarTarefa : null} aoEditarRotina={ehGestor ? setEditarRotina : null} />}
        {aba === "semana" && <Semana dados={dados} aoAbrirDia={(d) => { setDia(d); setAba("dia"); }} />}
        {aba === "rotinas" && <Rotinas dados={dados} aoEditar={setEditarRotina} />}
        {aba === "colaboradores" && <Colaboradores dados={dados} />}
        {aba === "desempenho" && <Desempenho dados={dados} />}
      </>}
      {editarRotina && <EditarRotina r={editarRotina} colaboradores={dados.colaboradores} aoFechar={() => setEditarRotina(null)} aoSalvar={dados.recarregar} />}
      {editarTarefa && <EditarTarefa t={editarTarefa} colaboradores={dados.colaboradores} aoFechar={() => setEditarTarefa(null)} aoSalvar={dados.recarregar} />}
    </div>
  );
}

// ---------------------------------------------------------------------
// Agenda de um dia, agrupada por colaborador
// ---------------------------------------------------------------------
function AgendaDia({ dados, dia, setDia, somente, aviso, aoEditar, aoEditarRotina }) {
  const [filtro, setFiltro] = useState("");
  const [registrar, setRegistrar] = useState(null);
  const hoje = dataISO(new Date());
  let itens = tarefasDoDia(dia, dados);
  if (somente !== undefined) itens = itens.filter((i) => !i.origem.colaborador_id || i.origem.colaborador_id === somente);
  else if (filtro) itens = itens.filter((i) => (i.origem.colaborador_id || "nenhum") === filtro);

  const grupos = new Map();
  for (const i of itens) {
    const k = i.origem.colaborador_id || "nenhum";
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(i);
  }
  const colab = (id) => dados.colaboradores.find((c) => c.id === id);
  const conta = (s) => itens.filter((i) => i.situacao === s).length;

  return (
    <>
      {aviso && <div className="alerta alerta-info"><UserRound size={16} /><div>Seu login ainda não está ligado a um cadastro de colaborador. Mostrando todas as tarefas da equipe; peça à gestão para ligar o seu nome em <strong>Equipe e tarefas → Colaboradores</strong>.</div></div>}
      <div className="barra-dia">
        <div className="acoes-linha">
          <button className="icone-btn" aria-label="Dia anterior" onClick={() => setDia(somarDias(dia, -1))}><ChevronLeft size={18} /></button>
          <input type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} aria-label="Dia" />
          <button className="icone-btn" aria-label="Próximo dia" onClick={() => setDia(somarDias(dia, 1))}><ChevronRight size={18} /></button>
          {dia !== hoje && <Botao variante="fantasma" onClick={() => setDia(hoje)}>Hoje</Botao>}
          <strong className="dia-extenso">{fmtDataCurta(`${dia}T12:00:00`)}</strong>
        </div>
        {somente === undefined && dados.colaboradores.length > 0 && (
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por colaborador">
            <option value="">Todos os colaboradores</option>
            {dados.colaboradores.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            <option value="nenhum">Sem responsável</option>
          </select>
        )}
      </div>
      <div className="resumo-dia">
        <span><strong>{conta("feita")}</strong> de {itens.length} feitas</span>
        {conta("atrasada") > 0 && <Selo cor="vermelho">{conta("atrasada")} atrasada(s)</Selo>}
        {conta("nao_feita") > 0 && <Selo cor="amarelo">{conta("nao_feita")} não feita(s)</Selo>}
        <div className="progresso" aria-hidden="true"><span style={{ width: `${itens.length ? (conta("feita") / itens.length) * 100 : 0}%` }} /></div>
      </div>
      {itens.length === 0 ? (
        <Vazio icone={ClipboardList} titulo="Nenhuma tarefa neste dia">{aoEditarRotina ? "Crie rotinas (ex.: limpeza do hall todo dia às 7h) e elas aparecem aqui automaticamente." : null}</Vazio>
      ) : (
        <div className="pilha">
          {[...grupos.entries()].map(([k, lista]) => {
            const c = colab(k);
            return (
              <section key={k} className="cartao grupo-tarefas">
                <div className="cartao-topo">
                  <div className="pessoa-celula">
                    <Avatar nome={c?.nome || "?"} tamanho={30} />
                    <div><strong>{c?.nome || "Sem responsável"}</strong>{c && <><br /><small className="sub">{FUNCOES_COLABORADOR[c.funcao]}{c.turno ? ` · ${c.turno}` : ""}</small></>}</div>
                  </div>
                  <small className="sub">{lista.filter((i) => i.situacao === "feita").length}/{lista.length}</small>
                </div>
                <ul className="lista-tarefas">
                  {lista.map((i) => (
                    <ItemTarefa key={i.chave} i={i} dados={dados} aoRegistrar={() => setRegistrar(i)}
                      aoEditar={i.tipo === "tarefa" ? aoEditar && (() => aoEditar(i.origem)) : aoEditarRotina && (() => aoEditarRotina(i.origem))} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {registrar && <RegistrarExecucao i={registrar} meuColab={somente} aoFechar={() => setRegistrar(null)} aoSalvar={dados.recarregar} />}
    </>
  );
}

function ItemTarefa({ i, dados, aoRegistrar, aoEditar }) {
  const { usuario, ehGestor, nome } = useApp();
  const [rodar] = useAcao();
  const o = i.origem;
  const [cor, rotulo] = SITUACOES[i.situacao];
  const futuro = i.dia > dataISO(new Date());
  const podeDesfazer = i.exec && (ehGestor || i.exec.feito_por === usuario.id);
  const desfazer = () => confirmar("Desfazer este registro? A tarefa volta a ficar pendente.").then((ok) =>
    ok && rodar(() => backend.remover("tarefa_execucoes", i.exec.id).then(dados.recarregar), "Registro desfeito."));
  return (
    <li className={`tarefa tarefa-${i.situacao}`}>
      <div className="tarefa-hora">{o.horario ? o.horario.slice(0, 5) : "—"}</div>
      <div className="tarefa-corpo">
        <div className="tarefa-titulo">
          <strong>{o.titulo}</strong>
          {i.tipo === "tarefa" && <Selo cor={o.prioridade === "alta" ? "vermelho" : "azul"}>{o.prioridade === "alta" ? "Urgente" : "Avulsa"}</Selo>}
          <Selo cor={cor}>{rotulo}</Selo>
        </div>
        <small className="sub">
          {o.local && <><MapPin size={12} /> {o.local} · </>}
          {o.duracao_min ? <><Clock size={12} /> {o.duracao_min} min · </> : null}
          {o.checklist?.length ? `${o.checklist.length} itens no checklist` : "sem checklist"}
          {o.exige_foto && <> · <Camera size={12} /> exige foto</>}
        </small>
        {o.descricao && <p className="tarefa-desc">{o.descricao}</p>}
        {i.exec && (
          <div className="tarefa-exec">
            <span>{i.exec.status === "feita" ? <Check size={14} /> : <X size={14} />} {nome(i.exec.feito_por)} · {fmtHora(i.exec.feito_em)}</span>
            {i.exec.observacao && <em>“{i.exec.observacao}”</em>}
            {i.exec.foto_url && <a href={i.exec.foto_url} target="_blank" rel="noreferrer"><img src={i.exec.foto_url} alt="Foto do serviço" className="tarefa-foto" /></a>}
          </div>
        )}
      </div>
      <div className="acoes-celula">
        {!i.exec && !futuro && <Botao icone={Check} onClick={aoRegistrar}>Registrar</Botao>}
        {podeDesfazer && <button className="icone-btn" title="Desfazer registro" aria-label="Desfazer registro" onClick={desfazer}><Undo2 size={16} /></button>}
        {aoEditar && <button className="icone-btn" title="Editar" aria-label="Editar" onClick={aoEditar}><Pencil size={16} /></button>}
      </div>
    </li>
  );
}

function RegistrarExecucao({ i, meuColab, aoFechar, aoSalvar }) {
  const { condo, usuario } = useApp();
  const o = i.origem;
  const [marcados, setMarcados] = useState(() => (o.checklist || []).map(() => false));
  const [obs, setObs] = useState("");
  const [foto, setFoto] = useState(null);
  const [rodar, ocupado] = useAcao();
  async function salvar(status) {
    const ok = await rodar(async () => {
      if (status === "feita" && o.exige_foto && !foto) throw new Error("Esta tarefa exige uma foto para ser concluída.");
      if (status === "nao_feita" && !obs.trim()) throw new Error("Explique por que a tarefa não foi feita.");
      const foto_url = foto ? await backend.enviarArquivo(foto, usuario.id) : null;
      await backend.inserir("tarefa_execucoes", {
        condominio_id: condo.id, data: i.dia, status, observacao: obs.trim() || null, foto_url,
        ...(i.tipo === "rotina" ? { rotina_id: o.id } : { tarefa_id: o.id }),
        colaborador_id: o.colaborador_id || meuColab || null,
        checklist: (o.checklist || []).map((item, k) => ({ item, ok: marcados[k] })),
      });
      return true;
    }, status === "feita" ? "Tarefa concluída. Bom trabalho!" : "Registrado como não feita.");
    if (ok) { await aoSalvar(); aoFechar(); }
  }
  const faltando = marcados.filter((x) => !x).length;
  return (
    <Modal titulo={o.titulo} aberto aoFechar={aoFechar} rodape={<>
      <Botao variante="perigo-suave" carregando={ocupado} onClick={() => salvar("nao_feita")}>Não foi possível</Botao>
      <Botao icone={Check} carregando={ocupado} onClick={() => salvar("feita")}>Concluir tarefa</Botao>
    </>}>
      <p className="sub">{fmtDataCurta(`${i.dia}T12:00:00`)}{o.horario ? ` · ${o.horario.slice(0, 5)}` : ""}{o.local ? ` · ${o.local}` : ""}</p>
      {o.descricao && <p>{o.descricao}</p>}
      {o.checklist?.length > 0 && (
        <fieldset className="checklist">
          <legend>Checklist {faltando ? <small className="sub">({faltando} faltando)</small> : <Selo cor="verde">completo</Selo>}</legend>
          {o.checklist.map((item, k) => (
            <label key={k} className="check">
              <input type="checkbox" checked={marcados[k]} onChange={(e) => setMarcados(marcados.map((x, j) => (j === k ? e.target.checked : x)))} /> {item}
            </label>
          ))}
        </fieldset>
      )}
      <Campo rotulo={`Foto${o.exige_foto ? " (obrigatória)" : " (opcional)"}`} dica="Tire uma foto do serviço pronto, ou do problema encontrado.">
        <input type="file" accept="image/*" capture="environment" onChange={(e) => setFoto(e.target.files[0] || null)} />
      </Campo>
      <Campo rotulo="Observação" dica="Obrigatória se não deu para fazer.">
        <textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: faltou produto de limpeza; lâmpada do 3º andar trocada." />
      </Campo>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Semana: quantas tarefas cada colaborador fez por dia
// ---------------------------------------------------------------------
function Semana({ dados, aoAbrirDia }) {
  const [inicio, setInicio] = useState(() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return dataISO(d); });
  const dias = Array.from({ length: 7 }, (_, k) => somarDias(inicio, k));
  const porDia = Object.fromEntries(dias.map((d) => [d, tarefasDoDia(d, dados)]));
  const linhas = [...dados.colaboradores.filter((c) => c.ativo), { id: null, nome: "Sem responsável" }];
  const hoje = dataISO(new Date());
  return (
    <div className="cartao">
      <div className="cartao-topo">
        <div className="acoes-linha">
          <button className="icone-btn" aria-label="Semana anterior" onClick={() => setInicio(somarDias(inicio, -7))}><ChevronLeft size={18} /></button>
          <strong>{fmtDataCurta(`${dias[0]}T12:00:00`)} – {fmtDataCurta(`${dias[6]}T12:00:00`)}</strong>
          <button className="icone-btn" aria-label="Próxima semana" onClick={() => setInicio(somarDias(inicio, 7))}><ChevronRight size={18} /></button>
        </div>
        <small className="sub">Clique num dia para ver o detalhe</small>
      </div>
      <div className="tabela-rolagem">
        <table className="tabela tabela-semana">
          <thead><tr><th>Colaborador</th>{dias.map((d) => <th key={d} className={d === hoje ? "hoje" : ""}>{DIAS_SEMANA[new Date(`${d}T12:00:00`).getDay()]} {d.slice(8)}</th>)}</tr></thead>
          <tbody>
            {linhas.map((c) => {
              const celulas = dias.map((d) => porDia[d].filter((i) => (i.origem.colaborador_id || null) === c.id));
              if (c.id === null && celulas.every((x) => !x.length)) return null;
              return (
                <tr key={c.id || "nenhum"}>
                  <td><div className="pessoa-celula"><Avatar nome={c.nome} tamanho={26} /> {c.nome}</div></td>
                  {celulas.map((lista, k) => {
                    const feitas = lista.filter((i) => i.situacao === "feita").length;
                    const ruins = lista.filter((i) => ["atrasada", "nao_feita"].includes(i.situacao)).length;
                    const cor = !lista.length ? "" : ruins ? "ruim" : feitas === lista.length ? "bom" : "neutro";
                    return (
                      <td key={k}>
                        {lista.length ? <button className={`celula-semana ${cor}`} onClick={() => aoAbrirDia(dias[k])}>{feitas}/{lista.length}</button> : <span className="sub">—</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="legenda-semana"><span className="celula-semana bom">feitas</span> <span className="celula-semana neutro">em andamento</span> <span className="celula-semana ruim">com atraso ou não feita</span></p>
    </div>
  );
}

// ---------------------------------------------------------------------
// Rotinas
// ---------------------------------------------------------------------
function Rotinas({ dados, aoEditar }) {
  const [modelos, setModelos] = useState(false);
  const [rodar] = useAcao();
  const colab = (id) => dados.colaboradores.find((c) => c.id === id);
  return (
    <div className="cartao">
      <div className="cartao-topo">
        <strong>{dados.rotinas.length} rotina(s)</strong>
        <Botao variante="secundario" icone={Sparkles} onClick={() => setModelos(true)}>Usar rotinas prontas</Botao>
      </div>
      {dados.rotinas.length === 0 ? <Vazio icone={ClipboardList} titulo="Nenhuma rotina ainda">Comece pelas rotinas prontas: limpeza, lixo, ronda, bombas, extintores…</Vazio> : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead><tr><th>Rotina</th><th>Quando</th><th>Responsável</th><th>Checklist</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {dados.rotinas.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.titulo}</strong><br /><small className="sub">{r.local}</small></td>
                  <td>{descreverFrequencia(r)}{r.horario ? ` · ${r.horario.slice(0, 5)}` : ""}</td>
                  <td>{colab(r.colaborador_id)?.nome || <span className="sub">—</span>}</td>
                  <td>{r.checklist?.length || 0} itens{r.exige_foto && <> · <Camera size={13} /></>}</td>
                  <td><Selo cor={r.ativa ? "verde" : "cinza"}>{r.ativa ? "Ativa" : "Pausada"}</Selo></td>
                  <td className="acoes-celula">
                    <button className="icone-btn" title="Editar" aria-label="Editar rotina" onClick={() => aoEditar(r)}><Pencil size={16} /></button>
                    <button className="icone-btn perigo" title="Apagar" aria-label="Apagar rotina" onClick={() => confirmar(`Apagar a rotina "${r.titulo}" e todo o histórico dela?`).then((ok) => ok && rodar(() => backend.remover("rotinas", r.id).then(dados.recarregar), "Rotina apagada."))}><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modelos && <ModelosRotina dados={dados} aoFechar={() => setModelos(false)} />}
    </div>
  );
}

function ModelosRotina({ dados, aoFechar }) {
  const { condo } = useApp();
  const existentes = new Set(dados.rotinas.map((r) => r.titulo));
  const [sel, setSel] = useState(() => new Set());
  const [rodar, ocupado] = useAcao();
  const alternar = (t) => { const s = new Set(sel); s.has(t) ? s.delete(t) : s.add(t); setSel(s); };
  async function adicionar() {
    const ok = await rodar(async () => {
      const linhas = MODELOS_ROTINA.filter((m) => sel.has(m.titulo)).map(({ funcao, ...m }) => ({
        condominio_id: condo.id, dias_semana: [1, 2, 3, 4, 5], ativa: true, exige_foto: false, inicio: dataISO(new Date()), ...m,
        colaborador_id: dados.colaboradores.find((c) => c.ativo && c.funcao === funcao)?.id || null,
      }));
      if (!linhas.length) throw new Error("Escolha pelo menos uma rotina.");
      await backend.inserir("rotinas", linhas);
      return true;
    }, `${sel.size} rotina(s) criada(s). Responsáveis escolhidos pela função; ajuste se precisar.`);
    if (ok) { await dados.recarregar(); aoFechar(); }
  }
  return (
    <Modal titulo="Rotinas prontas" largo aberto aoFechar={aoFechar} rodape={<>
      <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
      <Botao carregando={ocupado} onClick={adicionar}>Adicionar {sel.size || ""}</Botao>
    </>}>
      <p className="sub">Marque as que fazem sentido no seu condomínio. O responsável é escolhido pela função do colaborador.</p>
      <div className="grade-modelos">
        {MODELOS_ROTINA.map((m) => {
          const ja = existentes.has(m.titulo);
          return (
            <label key={m.titulo} className={`modelo ${sel.has(m.titulo) ? "marcado" : ""} ${ja ? "desativado" : ""}`}>
              <input type="checkbox" disabled={ja} checked={sel.has(m.titulo)} onChange={() => alternar(m.titulo)} />
              <div>
                <strong>{m.titulo}</strong>
                <small className="sub">{descreverFrequencia({ dias_semana: [1, 2, 3, 4, 5], ...m })} · {m.horario} · {FUNCOES_COLABORADOR[m.funcao]}{ja ? " · já existe" : ""}</small>
              </div>
            </label>
          );
        })}
      </div>
    </Modal>
  );
}

function EditarChecklist({ itens, aoMudar }) {
  const [novo, setNovo] = useState("");
  const add = () => { if (novo.trim()) { aoMudar([...itens, novo.trim()]); setNovo(""); } };
  return (
    <div className="editar-checklist">
      {itens.map((x, k) => (
        <div key={k} className="acoes-linha">
          <span className="cresce">• {x}</span>
          <button type="button" className="icone-btn" aria-label={`Remover ${x}`} onClick={() => aoMudar(itens.filter((_, j) => j !== k))}><X size={14} /></button>
        </div>
      ))}
      <div className="acoes-linha">
        <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Novo item do checklist" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} />
        <Botao type="button" variante="secundario" icone={Plus} onClick={add} aria-label="Adicionar item" />
      </div>
    </div>
  );
}

function EditarRotina({ r, colaboradores, aoFechar, aoSalvar }) {
  const { condo } = useApp();
  const [f, setF] = useState({
    titulo: "", descricao: "", local: "", colaborador_id: "", frequencia: "diaria", dias_semana: [1, 2, 3, 4, 5], dia_mes: 1,
    horario: "08:00", duracao_min: 30, checklist: [], exige_foto: false, ativa: true, inicio: dataISO(new Date()),
    ...r, horario: r.horario ? r.horario.slice(0, 5) : r.id ? "" : "08:00", colaborador_id: r.colaborador_id || "",
  });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const alternarDia = (d) => setF({ ...f, dias_semana: f.dias_semana.includes(d) ? f.dias_semana.filter((x) => x !== d) : [...f.dias_semana, d].sort() });
  async function salvar() {
    const ok = await rodar(async () => {
      if (!f.titulo.trim()) throw new Error("Dê um nome para a rotina.");
      if (f.frequencia === "semanal" && !f.dias_semana.length) throw new Error("Escolha pelo menos um dia da semana.");
      const linha = {
        titulo: f.titulo.trim(), descricao: f.descricao || null, local: f.local || null, colaborador_id: f.colaborador_id || null,
        frequencia: f.frequencia, dias_semana: f.dias_semana, dia_mes: Number(f.dia_mes) || 1, horario: f.horario || null,
        duracao_min: Number(f.duracao_min) || null, checklist: f.checklist, exige_foto: !!f.exige_foto, ativa: !!f.ativa, inicio: f.inicio,
      };
      if (r.id) await backend.atualizar("rotinas", r.id, linha);
      else await backend.inserir("rotinas", { ...linha, condominio_id: condo.id });
      return true;
    }, r.id ? "Rotina atualizada." : "Rotina criada. Ela já aparece na agenda da equipe.");
    if (ok) { await aoSalvar(); aoFechar(); }
  }
  return (
    <Modal titulo={r.id ? "Editar rotina" : "Nova rotina"} largo aberto aoFechar={aoFechar} rodape={<>
      <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
      <Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>
    </>}>
      <Campo rotulo="Nome da rotina"><input value={f.titulo} onChange={set("titulo")} placeholder="Ex.: Limpeza do hall e elevadores" autoFocus /></Campo>
      <div className="linha">
        <Campo rotulo="Local"><input value={f.local || ""} onChange={set("local")} placeholder="Ex.: Bloco A, térreo" /></Campo>
        <Campo rotulo="Responsável">
          <select value={f.colaborador_id} onChange={set("colaborador_id")}>
            <option value="">Qualquer pessoa da equipe</option>
            {colaboradores.filter((c) => c.ativo || c.id === f.colaborador_id).map((c) => <option key={c.id} value={c.id}>{c.nome} — {FUNCOES_COLABORADOR[c.funcao]}</option>)}
          </select>
        </Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Repete">
          <select value={f.frequencia} onChange={set("frequencia")}>{Object.entries(FREQUENCIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Campo>
        {f.frequencia === "mensal" && <Campo rotulo="Dia do mês"><input type="number" min={1} max={31} value={f.dia_mes} onChange={set("dia_mes")} /></Campo>}
        <Campo rotulo="Horário"><input type="time" value={f.horario} onChange={set("horario")} /></Campo>
        <Campo rotulo="Duração (min)"><input type="number" min={0} value={f.duracao_min || ""} onChange={set("duracao_min")} /></Campo>
      </div>
      {f.frequencia === "semanal" && (
        <div className="dias-semana" role="group" aria-label="Dias da semana">
          {DIAS_SEMANA.map((d, k) => <button type="button" key={d} aria-pressed={f.dias_semana.includes(k)} className={f.dias_semana.includes(k) ? "ativo" : ""} onClick={() => alternarDia(k)}>{d}</button>)}
        </div>
      )}
      <Campo rotulo="Instruções"><textarea rows={2} value={f.descricao || ""} onChange={set("descricao")} placeholder="Como fazer, produtos, cuidados…" /></Campo>
      <Campo rotulo="Checklist"><EditarChecklist itens={f.checklist} aoMudar={(checklist) => setF({ ...f, checklist })} /></Campo>
      <div className="linha">
        <Campo rotulo="Começa em"><input type="date" value={f.inicio} onChange={set("inicio")} /></Campo>
      </div>
      <label className="check"><input type="checkbox" checked={f.exige_foto} onChange={set("exige_foto")} /> Exigir foto para concluir</label>
      <label className="check"><input type="checkbox" checked={f.ativa} onChange={set("ativa")} /> Rotina ativa (desmarque para pausar, ex.: férias)</label>
    </Modal>
  );
}

export function EditarTarefa({ t, colaboradores, aoFechar, aoSalvar }) {
  const { condo } = useApp();
  const [f, setF] = useState({
    titulo: "", descricao: "", local: "", colaborador_id: "", data: dataISO(new Date()), horario: "", prioridade: "normal",
    checklist: [], exige_foto: false, ...t, horario: t.horario ? t.horario.slice(0, 5) : "", colaborador_id: t.colaborador_id || "",
  });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function salvar() {
    const ok = await rodar(async () => {
      if (!f.titulo.trim()) throw new Error("Descreva a tarefa.");
      const linha = {
        titulo: f.titulo.trim(), descricao: f.descricao || null, local: f.local || null, colaborador_id: f.colaborador_id || null,
        data: f.data, horario: f.horario || null, prioridade: f.prioridade, checklist: f.checklist, exige_foto: !!f.exige_foto,
        ocorrencia_id: f.ocorrencia_id || null,
      };
      if (t.id) await backend.atualizar("tarefas", t.id, linha);
      else await backend.inserir("tarefas", { ...linha, condominio_id: condo.id });
      return true;
    }, t.id ? "Tarefa atualizada." : "Tarefa enviada para a equipe.");
    if (ok) { await aoSalvar?.(); aoFechar(); }
  }
  async function apagar() {
    if (!(await confirmar("Apagar esta tarefa?"))) return;
    const ok = await rodar(() => backend.remover("tarefas", t.id).then(() => true), "Tarefa apagada.");
    if (ok) { await aoSalvar?.(); aoFechar(); }
  }
  return (
    <Modal titulo={t.id ? "Editar tarefa" : "Tarefa avulsa"} aberto aoFechar={aoFechar} rodape={<>
      {t.id && <Botao variante="perigo-suave" icone={Trash2} onClick={apagar}>Apagar</Botao>}
      <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
      <Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>
    </>}>
      <Campo rotulo="O que precisa ser feito"><input value={f.titulo} onChange={set("titulo")} placeholder="Ex.: Trocar lâmpada do corredor do 2º andar" autoFocus /></Campo>
      <div className="linha">
        <Campo rotulo="Dia"><input type="date" value={f.data} onChange={set("data")} /></Campo>
        <Campo rotulo="Horário"><input type="time" value={f.horario} onChange={set("horario")} /></Campo>
        <Campo rotulo="Prioridade">
          <select value={f.prioridade} onChange={set("prioridade")}><option value="baixa">Baixa</option><option value="normal">Normal</option><option value="alta">Urgente</option></select>
        </Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Responsável">
          <select value={f.colaborador_id} onChange={set("colaborador_id")}>
            <option value="">Qualquer pessoa da equipe</option>
            {colaboradores.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome} — {FUNCOES_COLABORADOR[c.funcao]}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Local"><input value={f.local || ""} onChange={set("local")} /></Campo>
      </div>
      <Campo rotulo="Detalhes"><textarea rows={3} value={f.descricao || ""} onChange={set("descricao")} /></Campo>
      <Campo rotulo="Checklist (opcional)"><EditarChecklist itens={f.checklist} aoMudar={(checklist) => setF({ ...f, checklist })} /></Campo>
      <label className="check"><input type="checkbox" checked={f.exige_foto} onChange={set("exige_foto")} /> Exigir foto para concluir</label>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Colaboradores
// ---------------------------------------------------------------------
function Colaboradores({ dados }) {
  const [editar, setEditar] = useState(null);
  const [rodar] = useAcao();
  const { nome } = useApp();
  const ativos = dados.colaboradores.filter((c) => c.ativo);
  const inativos = dados.colaboradores.filter((c) => !c.ativo);
  const rotinasDe = (id) => dados.rotinas.filter((r) => r.colaborador_id === id && r.ativa).length;
  const cartao = (c) => (
    <div key={c.id} className={`cartao colaborador ${c.ativo ? "" : "inativo"}`}>
      <div className="cartao-topo">
        <div className="pessoa-celula">
          <Avatar nome={c.nome} tamanho={40} />
          <div><strong>{c.nome}</strong><br /><small className="sub">{FUNCOES_COLABORADOR[c.funcao]}</small></div>
        </div>
        <Selo cor={c.vinculo === "proprio" ? "verde" : "azul"}>{c.vinculo === "proprio" ? "Próprio" : `Terceirizado${c.empresa ? ` · ${c.empresa}` : ""}`}</Selo>
      </div>
      <dl className="detalhes">
        <dt>Jornada</dt><dd>{c.turno || "—"}{c.hora_inicio ? ` · ${c.hora_inicio.slice(0, 5)}–${(c.hora_fim || "").slice(0, 5)}` : ""}</dd>
        <dt>Dias</dt><dd>{(c.dias_semana || []).length === 7 ? "Todos" : (c.dias_semana || []).map((d) => DIAS_SEMANA[d]).join(", ") || "—"}</dd>
        <dt>Rotinas</dt><dd>{rotinasDe(c.id)} ativa(s)</dd>
        <dt>Login no app</dt><dd>{c.user_id ? nome(c.user_id) : <span className="sub">não ligado</span>}</dd>
      </dl>
      <div className="acoes-linha">
        {c.telefone && <a className="btn btn-whats" target="_blank" rel="noreferrer" href={linkWhatsapp(c.telefone)}><MessageCircle size={15} /> {fmtWhatsapp(c.telefone)}</a>}
        <span className="cresce" />
        <button className="icone-btn" title="Editar" aria-label={`Editar ${c.nome}`} onClick={() => setEditar(c)}><Pencil size={16} /></button>
        <button className="icone-btn perigo" title="Apagar" aria-label={`Apagar ${c.nome}`} onClick={() => confirmar(`Apagar ${c.nome}? As rotinas dele(a) ficam sem responsável. Para quem saiu, prefira desativar.`).then((ok) => ok && rodar(() => backend.remover("colaboradores", c.id).then(dados.recarregar), "Colaborador apagado."))}><Trash2 size={16} /></button>
      </div>
    </div>
  );
  return (
    <>
      <div className="acoes-linha" style={{ marginBottom: 12 }}>
        <strong className="cresce">{ativos.length} colaborador(es) ativo(s)</strong>
        <Botao icone={Plus} onClick={() => setEditar({})}>Novo colaborador</Botao>
      </div>
      {ativos.length === 0 ? <Vazio icone={UserRound} titulo="Cadastre a equipe do condomínio">Porteiros, zelador, limpeza, jardinagem — próprios ou terceirizados.</Vazio> : <div className="grade-cartoes">{ativos.map(cartao)}</div>}
      {inativos.length > 0 && <><h4>Desativados</h4><div className="grade-cartoes">{inativos.map(cartao)}</div></>}
      {editar && <EditarColaborador c={editar} aoFechar={() => setEditar(null)} aoSalvar={dados.recarregar} />}
    </>
  );
}

function EditarColaborador({ c, aoFechar, aoSalvar }) {
  const { condo, membros, nome } = useApp();
  const [f, setF] = useState({
    nome: "", funcao: "zelador", vinculo: "proprio", empresa: "", telefone: "", turno: "", dias_semana: [1, 2, 3, 4, 5],
    hora_inicio: "", hora_fim: "", user_id: "", ativo: true, observacoes: "",
    ...c, hora_inicio: c.hora_inicio?.slice(0, 5) || "", hora_fim: c.hora_fim?.slice(0, 5) || "", user_id: c.user_id || "",
    telefone: c.telefone ? fmtWhatsapp(c.telefone) : "",
  });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const alternarDia = (d) => setF({ ...f, dias_semana: f.dias_semana.includes(d) ? f.dias_semana.filter((x) => x !== d) : [...f.dias_semana, d].sort() });
  const contas = membros.filter((m) => m.status === "ativo" && ["porteiro", "funcionario"].includes(m.papel));
  async function salvar() {
    const ok = await rodar(async () => {
      if (!f.nome.trim()) throw new Error("Informe o nome.");
      const linha = {
        nome: f.nome.trim(), funcao: f.funcao, vinculo: f.vinculo, empresa: f.vinculo === "terceirizado" ? f.empresa || null : null,
        telefone: normalizarWhatsapp(f.telefone), turno: f.turno || null, dias_semana: f.dias_semana,
        hora_inicio: f.hora_inicio || null, hora_fim: f.hora_fim || null, user_id: f.user_id || null, ativo: !!f.ativo, observacoes: f.observacoes || null,
      };
      if (c.id) await backend.atualizar("colaboradores", c.id, linha);
      else await backend.inserir("colaboradores", { ...linha, condominio_id: condo.id });
      return true;
    }, c.id ? "Cadastro atualizado." : "Colaborador cadastrado.");
    if (ok) { await aoSalvar(); aoFechar(); }
  }
  return (
    <Modal titulo={c.id ? "Editar colaborador" : "Novo colaborador"} largo aberto aoFechar={aoFechar} rodape={<>
      <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
      <Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>
    </>}>
      <div className="linha">
        <Campo rotulo="Nome"><input value={f.nome} onChange={set("nome")} autoFocus /></Campo>
        <Campo rotulo="Função">
          <select value={f.funcao} onChange={set("funcao")}>{Object.entries(FUNCOES_COLABORADOR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Vínculo">
          <select value={f.vinculo} onChange={set("vinculo")}><option value="proprio">Próprio (CLT do condomínio)</option><option value="terceirizado">Terceirizado</option></select>
        </Campo>
        {f.vinculo === "terceirizado" && <Campo rotulo="Empresa"><input value={f.empresa || ""} onChange={set("empresa")} /></Campo>}
        <Campo rotulo="WhatsApp / telefone"><input value={f.telefone} onChange={set("telefone")} inputMode="tel" placeholder="(11) 99999-0000" /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Turno / escala"><input value={f.turno || ""} onChange={set("turno")} placeholder="Ex.: Manhã, 12x36 noturno" /></Campo>
        <Campo rotulo="Entrada"><input type="time" value={f.hora_inicio} onChange={set("hora_inicio")} /></Campo>
        <Campo rotulo="Saída"><input type="time" value={f.hora_fim} onChange={set("hora_fim")} /></Campo>
      </div>
      <div className="dias-semana" role="group" aria-label="Dias de trabalho">
        {DIAS_SEMANA.map((d, k) => <button type="button" key={d} aria-pressed={f.dias_semana.includes(k)} className={f.dias_semana.includes(k) ? "ativo" : ""} onClick={() => alternarDia(k)}>{d}</button>)}
      </div>
      <Campo rotulo="Login no app (opcional)" dica="Ligue a conta de quem já entrou no condomínio como Portaria ou Funcionário(a). Essa pessoa passa a ver as próprias tarefas no celular.">
        <select value={f.user_id} onChange={set("user_id")}>
          <option value="">Sem login</option>
          {contas.map((m) => <option key={m.user_id} value={m.user_id}>{nome(m.user_id)} — {PAPEIS[m.papel]}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Observações"><textarea rows={2} value={f.observacoes || ""} onChange={set("observacoes")} placeholder="Ex.: férias em janeiro; tem curso de NR-35." /></Campo>
      <label className="check"><input type="checkbox" checked={f.ativo} onChange={set("ativo")} /> Ativo</label>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Desempenho dos últimos 30 dias
// ---------------------------------------------------------------------
function Desempenho({ dados }) {
  const [periodo, setPeriodo] = useState(30);
  const ontem = somarDias(new Date(), -1);
  const itens = useMemo(() => {
    const r = [];
    for (let k = periodo; k >= 1; k--) r.push(...tarefasDoDia(somarDias(new Date(), -k), dados));
    return r;
  }, [dados, periodo]);
  const por = new Map();
  for (const i of itens) {
    const k = i.origem.colaborador_id || "nenhum";
    const x = por.get(k) || { total: 0, feita: 0, nao_feita: 0, atrasada: 0 };
    x.total++; x[i.situacao] = (x[i.situacao] || 0) + 1;
    por.set(k, x);
  }
  const nome = (id) => dados.colaboradores.find((c) => c.id === id)?.nome || "Sem responsável";
  const total = itens.length;
  const feitas = itens.filter((i) => i.situacao === "feita").length;
  const problemas = itens.filter((i) => i.situacao !== "feita").slice(-15).reverse();
  return (
    <>
      <div className="acoes-linha" style={{ marginBottom: 12 }}>
        <span className="cresce sub">Até {fmtDataCurta(`${ontem}T12:00:00`)} (o dia de hoje ainda está em andamento)</span>
        <div className="segmentado pequeno">
          {[7, 30].map((p) => <button key={p} className={periodo === p ? "ativo" : ""} onClick={() => setPeriodo(p)}>{p} dias</button>)}
        </div>
      </div>
      <div className="grade-kpi kpi-admin">
        <div className="kpi"><span>Tarefas previstas</span><strong>{total}</strong></div>
        <div className="kpi"><span>Cumprimento</span><strong>{total ? Math.round((feitas / total) * 100) : 0}%</strong><small>{feitas} feitas</small></div>
        <div className="kpi"><span>Sem registro</span><strong>{itens.filter((i) => i.situacao === "atrasada").length}</strong><small>ninguém marcou</small></div>
        <div className="kpi"><span>Não feitas</span><strong>{itens.filter((i) => i.situacao === "nao_feita").length}</strong><small>com justificativa</small></div>
      </div>
      <div className="grade-2">
        <div className="cartao">
          <h3>Por colaborador</h3>
          {por.size === 0 ? <Vazio titulo="Sem tarefas no período" /> : (
            <table className="tabela">
              <thead><tr><th>Colaborador</th><th>Previstas</th><th>Feitas</th><th>Sem registro</th><th>%</th></tr></thead>
              <tbody>
                {[...por.entries()].sort((a, b) => b[1].total - a[1].total).map(([k, x]) => {
                  const pct = Math.round((x.feita / x.total) * 100);
                  return (
                    <tr key={k}>
                      <td>{nome(k === "nenhum" ? null : k)}</td><td>{x.total}</td><td>{x.feita}</td><td>{x.atrasada}</td>
                      <td><Selo cor={pct >= 90 ? "verde" : pct >= 70 ? "amarelo" : "vermelho"}>{pct}%</Selo></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <div className="cartao">
          <h3>Pendências recentes</h3>
          {problemas.length === 0 ? <Vazio titulo="Tudo em dia" /> : (
            <ul className="lista-eventos">
              {problemas.map((i) => (
                <li key={i.chave}>
                  <Selo cor={SITUACOES[i.situacao][0]}>{SITUACOES[i.situacao][1]}</Selo>
                  <div className="cresce"><strong>{i.origem.titulo}</strong><br /><small className="sub">{fmtDataCurta(`${i.dia}T12:00:00`)} · {nome(i.origem.colaborador_id)}{i.exec?.observacao ? ` · “${i.exec.observacao}”` : ""}</small></div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
