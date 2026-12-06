import React, { useState } from "react";
import { AlertTriangle, ClipboardList, Plus } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { CATEGORIAS_OCORRENCIA, fmtDataHora, fmtRelativo, STATUS_OCORRENCIA } from "../lib/util.js";
import { EditarTarefa } from "./EquipeTarefas.jsx";
import { dataISO } from "../lib/util.js";
import { Abas, Botao, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, useAcao } from "../components/ui.jsx";

const COR = { aberta: "vermelho", em_andamento: "amarelo", resolvida: "verde" };

export default function Ocorrencias() {
  const { condo, usuario, ehGestor, nome, membroDe } = useApp();
  const [lista, carregando, recarregar] = useLista("ocorrencias", {
    where: [["condominio_id", "eq", condo.id], ...(ehGestor ? [] : [["user_id", "eq", usuario.id]])],
    order: ["criado_em", "desc"],
  });
  const [filtro, setFiltro] = useState("abertas");
  const [nova, setNova] = useState(false);
  const [aberta, setAberta] = useState(null);
  const filtradas = lista.filter((o) => (filtro === "abertas" ? o.status !== "resolvida" : filtro === "resolvidas" ? o.status === "resolvida" : true));

  return (
    <div className="pagina">
      <Cabecalho titulo="Ocorrências" sub={ehGestor ? "Reclamações, problemas e sugestões dos moradores" : "Registre problemas e acompanhe a resposta da gestão"}>
        <Botao icone={Plus} onClick={() => setNova(true)}>Nova ocorrência</Botao>
      </Cabecalho>
      <Abas ativa={filtro} aoMudar={setFiltro} abas={[["abertas", "Em aberto", lista.filter((o) => o.status !== "resolvida").length], ["resolvidas", "Resolvidas"], ["todas", "Todas"]]} />
      {carregando ? <Carregando /> : filtradas.length === 0 ? <Vazio icone={AlertTriangle} titulo="Nenhuma ocorrência aqui" /> : (
        <div className="pilha">
          {filtradas.map((o) => {
            const m = membroDe(o.user_id);
            return (
              <button key={o.id} className="cartao ocorrencia" onClick={() => setAberta(o)}>
                <div className="cartao-topo">
                  <strong>{o.titulo}</strong>
                  <Selo cor={COR[o.status]}>{STATUS_OCORRENCIA[o.status]}</Selo>
                </div>
                <small className="sub">
                  {CATEGORIAS_OCORRENCIA[o.categoria] || o.categoria} · {ehGestor ? `${nome(o.user_id)}${m?.unidade ? ` (${[m.bloco, m.unidade].filter(Boolean).join("-")})` : ""} · ` : ""}{fmtRelativo(o.criado_em)}
                </small>
                {o.resposta && <p className="resposta"><strong>Gestão:</strong> {o.resposta}</p>}
              </button>
            );
          })}
        </div>
      )}
      {nova && <NovaOcorrencia aoFechar={() => setNova(false)} aoSalvar={recarregar} />}
      {aberta && <DetalheOcorrencia o={aberta} aoFechar={() => setAberta(null)} aoSalvar={recarregar} />}
    </div>
  );
}

function NovaOcorrencia({ aoFechar, aoSalvar }) {
  const { condo, usuario } = useApp();
  const [f, setF] = useState({ categoria: "manutencao", titulo: "", descricao: "" });
  const [foto, setFoto] = useState(null);
  const [rodar, ocupado] = useAcao();
  async function salvar() {
    const ok = await rodar(async () => {
      if (!f.titulo.trim()) throw new Error("Descreva resumidamente o problema.");
      const foto_url = foto ? await backend.enviarArquivo(foto, usuario.id) : null;
      await backend.inserir("ocorrencias", { condominio_id: condo.id, categoria: f.categoria, titulo: f.titulo.trim(), descricao: f.descricao || null, foto_url });
      return true;
    }, "Ocorrência registrada. A gestão foi avisada.");
    if (ok) { aoSalvar(); aoFechar(); }
  }
  return (
    <Modal titulo="Nova ocorrência" aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Registrar</Botao>}>
      <Campo rotulo="Categoria"><select value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>{Object.entries(CATEGORIAS_OCORRENCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
      <Campo rotulo="Resumo"><input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: Vazamento na garagem, vaga 32" /></Campo>
      <Campo rotulo="Detalhes"><textarea rows={4} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Onde, quando, desde quando acontece…" /></Campo>
      <Campo rotulo="Foto (opcional)"><input type="file" accept="image/*" capture="environment" onChange={(e) => setFoto(e.target.files[0])} /></Campo>
    </Modal>
  );
}

function DetalheOcorrencia({ o, aoFechar, aoSalvar }) {
  const { ehGestor, nome, condo } = useApp();
  const [colaboradores] = useLista("colaboradores", { where: [["condominio_id", "eq", condo.id]] }, { desligado: !ehGestor });
  const [tarefa, setTarefa] = useState(false);
  const [status, setStatus] = useState(o.status);
  const [resposta, setResposta] = useState(o.resposta || "");
  const [rodar, ocupado] = useAcao();
  const salvar = async () => {
    const ok = await rodar(() => backend.atualizar("ocorrencias", o.id, { status, resposta: resposta || null }).then(() => true), "Ocorrência atualizada.");
    if (ok) { aoSalvar(); aoFechar(); }
  };
  return (
    <Modal titulo={o.titulo} aberto aoFechar={aoFechar} rodape={ehGestor && <>
      <Botao variante="secundario" icone={ClipboardList} onClick={() => setTarefa(true)}>Criar tarefa para a equipe</Botao>
      <Botao carregando={ocupado} onClick={salvar}>Salvar resposta</Botao>
    </>}>
      <dl className="detalhes">
        <dt>Categoria</dt><dd>{CATEGORIAS_OCORRENCIA[o.categoria] || o.categoria}</dd>
        <dt>Aberta por</dt><dd>{nome(o.user_id)} em {fmtDataHora(o.criado_em)}</dd>
        <dt>Situação</dt><dd><Selo cor={COR[o.status]}>{STATUS_OCORRENCIA[o.status]}</Selo></dd>
      </dl>
      {o.descricao && <p className="texto-longo">{o.descricao}</p>}
      {o.foto_url && <img className="foto-ocorrencia" src={o.foto_url} alt="Foto da ocorrência" />}
      {ehGestor ? (
        <>
          <Campo rotulo="Andamento"><select value={status} onChange={(e) => setStatus(e.target.value)}>{Object.entries(STATUS_OCORRENCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
          <Campo rotulo="Resposta ao morador"><textarea rows={3} value={resposta} onChange={(e) => setResposta(e.target.value)} /></Campo>
        </>
      ) : o.resposta ? <p className="resposta"><strong>Resposta da gestão:</strong> {o.resposta}</p> : <p className="sub">Aguardando resposta da gestão.</p>}
      {tarefa && (
        <EditarTarefa colaboradores={colaboradores} aoFechar={() => setTarefa(false)}
          aoSalvar={() => { if (status === "aberta") setStatus("em_andamento"); }}
          t={{ titulo: o.titulo, descricao: o.descricao || "", data: dataISO(new Date()), prioridade: "alta", ocorrencia_id: o.id }} />
      )}
    </Modal>
  );
}
