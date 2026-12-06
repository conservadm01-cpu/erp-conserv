import React, { useState } from "react";
import { Eye, EyeOff, FileText, Paperclip, Pencil, Plus, Trash2 } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { dataISO, diasAte, fmtData } from "../lib/util.js";
import { CATEGORIAS_DOCUMENTO } from "../lib/rotinas.js";
import { Botao, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, confirmar, useAcao } from "../components/ui.jsx";

// Situação de validade: vencido, vencendo (até 60 dias) ou em dia.
export function situacaoValidade(validade) {
  if (!validade) return null;
  const d = diasAte(`${validade}T23:59:59`);
  if (d < 0) return ["vermelho", `Vencido há ${-d} dia(s)`];
  if (d <= 60) return ["amarelo", d === 0 ? "Vence hoje" : `Vence em ${d} dia(s)`];
  return ["verde", `Válido até ${fmtData(`${validade}T12:00:00`)}`];
}

export default function Documentos() {
  const { condo, ehGestor } = useApp();
  const [docs, carregando, recarregar] = useLista("documentos", { where: [["condominio_id", "eq", condo.id]], order: ["titulo"] });
  const [editar, setEditar] = useState(null);
  const [filtro, setFiltro] = useState("");
  const [rodar] = useAcao();
  const lista = docs.filter((d) => !filtro || d.categoria === filtro);
  const vencidos = docs.filter((d) => d.validade && d.validade < dataISO(new Date())).length;

  return (
    <div className="pagina">
      <Cabecalho titulo="Documentos" sub={ehGestor ? "AVCB, seguro, contratos, laudos, atas e seus vencimentos" : "Convenção, regimento, atas e outros documentos do condomínio"}>
        {ehGestor && <Botao icone={Plus} onClick={() => setEditar({})}>Novo documento</Botao>}
      </Cabecalho>
      {ehGestor && vencidos > 0 && <div className="alerta alerta-erro"><FileText size={16} /><div>{vencidos} documento(s) vencido(s). Renove para manter o condomínio regular (seguro e AVCB são obrigatórios).</div></div>}
      <div className="filtros">
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por categoria">
          <option value="">Todas as categorias</option>
          {Object.entries(CATEGORIAS_DOCUMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {carregando ? <Carregando /> : lista.length === 0 ? <Vazio icone={FileText} titulo="Nenhum documento">{ehGestor ? "Guarde aqui os documentos do condomínio e receba alerta antes de vencerem." : "A gestão ainda não publicou documentos."}</Vazio> : (
        <div className="cartao tabela-rolagem">
          <table className="tabela">
            <thead><tr><th>Documento</th><th>Categoria</th><th>Validade</th>{ehGestor && <th>Moradores</th>}<th /></tr></thead>
            <tbody>
              {lista.map((d) => {
                const v = situacaoValidade(d.validade);
                return (
                  <tr key={d.id}>
                    <td><strong>{d.titulo}</strong>{d.observacoes && <><br /><small className="sub">{d.observacoes}</small></>}</td>
                    <td>{CATEGORIAS_DOCUMENTO[d.categoria]}</td>
                    <td>{v ? <Selo cor={v[0]}>{v[1]}</Selo> : <span className="sub">sem validade</span>}</td>
                    {ehGestor && <td>{d.publico ? <Selo cor="azul"><Eye size={12} /> visível</Selo> : <Selo><EyeOff size={12} /> só gestão</Selo>}</td>}
                    <td className="acoes-celula">
                      {d.arquivo_url && <a className="btn btn-secundario" href={d.arquivo_url} target="_blank" rel="noreferrer"><Paperclip size={15} /> Abrir</a>}
                      {ehGestor && <>
                        <button className="icone-btn" title="Editar" aria-label={`Editar ${d.titulo}`} onClick={() => setEditar(d)}><Pencil size={16} /></button>
                        <button className="icone-btn perigo" title="Apagar" aria-label={`Apagar ${d.titulo}`} onClick={() => confirmar(`Apagar "${d.titulo}"?`).then((ok) => ok && rodar(() => backend.remover("documentos", d.id).then(recarregar), "Documento apagado."))}><Trash2 size={16} /></button>
                      </>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {editar && <EditarDocumento d={editar} condominioId={condo.id} aoFechar={() => setEditar(null)} aoSalvar={recarregar} />}
    </div>
  );
}

export function EditarDocumento({ d, condominioId, aoFechar, aoSalvar }) {
  const { usuario } = useApp();
  const [f, setF] = useState({ titulo: "", categoria: "avcb", validade: "", publico: false, observacoes: "", arquivo_url: "", ...d, validade: d.validade || "" });
  const [arquivo, setArquivo] = useState(null);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function salvar() {
    const ok = await rodar(async () => {
      if (!f.titulo.trim()) throw new Error("Dê um nome ao documento.");
      const arquivo_url = arquivo ? await backend.enviarArquivo(arquivo, usuario.id) : f.arquivo_url || null;
      const linha = { titulo: f.titulo.trim(), categoria: f.categoria, validade: f.validade || null, publico: !!f.publico, observacoes: f.observacoes || null, arquivo_url };
      if (d.id) await backend.atualizar("documentos", d.id, linha);
      else await backend.inserir("documentos", { ...linha, condominio_id: condominioId });
      return true;
    }, "Documento salvo.");
    if (ok) { await aoSalvar?.(); aoFechar(); }
  }
  return (
    <Modal titulo={d.id ? "Editar documento" : "Novo documento"} aberto aoFechar={aoFechar} rodape={<>
      <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
      <Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>
    </>}>
      <Campo rotulo="Nome"><input value={f.titulo} onChange={set("titulo")} placeholder="Ex.: AVCB 2026, Apólice de seguro Porto" autoFocus /></Campo>
      <div className="linha">
        <Campo rotulo="Categoria">
          <select value={f.categoria} onChange={set("categoria")}>{Object.entries(CATEGORIAS_DOCUMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Campo>
        <Campo rotulo="Validade" dica="Avisamos 60 dias antes."><input type="date" value={f.validade} onChange={set("validade")} /></Campo>
      </div>
      <Campo rotulo="Arquivo (PDF ou foto)" dica={f.arquivo_url && !arquivo ? "Já há um arquivo. Escolha outro para substituir." : null}>
        <input type="file" accept="application/pdf,image/*" onChange={(e) => setArquivo(e.target.files[0] || null)} />
      </Campo>
      <Campo rotulo="Observações"><textarea rows={2} value={f.observacoes || ""} onChange={set("observacoes")} placeholder="Ex.: renovar com a corretora X; número da apólice." /></Campo>
      <label className="check"><input type="checkbox" checked={f.publico} onChange={set("publico")} /> Moradores podem ver este documento</label>
    </Modal>
  );
}
