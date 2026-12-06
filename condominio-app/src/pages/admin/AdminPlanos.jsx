import React, { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { backend } from "../../lib/backend.js";
import { fmtMoeda, limiteTexto } from "../../lib/util.js";
import { Botao, Cabecalho, Campo, Modal, Selo, useAcao } from "../../components/ui.jsx";
import { CartoesPlanos } from "../Planos.jsx";

export default function AdminPlanos({ dados, recarregar, papel }) {
  const [editar, setEditar] = useState(null);
  const dono = papel === "dono";
  const clientesDo = (id) => dados.clientes.filter((c) => c.assinatura?.plano_id === id && ["ativa", "inadimplente", "teste"].includes(c.status)).length;
  return (
    <div className="pagina">
      <Cabecalho titulo="Planos e preços" sub="O que cada plano inclui e quanto custa. Mudanças valem para novas vendas; clientes atuais mantêm o valor negociado.">
        {dono && <Botao icone={Plus} onClick={() => setEditar({})}>Novo plano</Botao>}
      </Cabecalho>
      <div className="cartao">
        <table className="tabela">
          <thead><tr><th>Plano</th><th>Preço/mês</th><th>Unidades</th><th>WhatsApp/mês</th><th>Câmeras</th><th>Clientes</th><th /></tr></thead>
          <tbody>
            {dados.planos.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.nome}</strong> {p.destaque && <Selo cor="verde">destaque</Selo>} {!p.ativo && <Selo>oculto</Selo>}<small className="sub">{p.descricao}</small></td>
                <td>{fmtMoeda(p.preco_mensal)}</td>
                <td>{limiteTexto(p.limite_unidades, "")}</td>
                <td>{limiteTexto(p.limite_whatsapp_mes, "")}</td>
                <td>{limiteTexto(p.limite_cameras, "")}</td>
                <td>{clientesDo(p.id)}</td>
                <td>{dono && <button className="icone-btn" title="Editar" onClick={() => setEditar(p)}><Pencil size={16} /></button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!dono && <p className="sub">Só o dono da plataforma altera planos.</p>}
      </div>
      <h2 className="mt">Como o cliente vê (página pública <a href="#/planos" target="_blank" rel="noreferrer">/planos</a>)</h2>
      <CartoesPlanos planos={dados.planos.filter((p) => p.ativo)} />
      {editar && <EditarPlano p={editar} aoFechar={() => setEditar(null)} recarregar={recarregar} />}
    </div>
  );
}

function EditarPlano({ p, aoFechar, recarregar }) {
  const num = (v) => (v === null || v === undefined ? "" : String(v));
  const [f, setF] = useState({ id: "", nome: "", descricao: "", preco_mensal: "", limite_unidades: "", limite_cameras: "0", limite_whatsapp_mes: "0", destaque: false, ativo: true, ordem: 9, ...p,
    ...(p.id ? { limite_unidades: num(p.limite_unidades), limite_cameras: num(p.limite_cameras), limite_whatsapp_mes: num(p.limite_whatsapp_mes) } : {}) });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const lim = (v) => (v === "" ? null : Number(v));
  async function salvar() {
    const d = { nome: f.nome, descricao: f.descricao || null, preco_mensal: Number(f.preco_mensal) || 0, limite_unidades: lim(f.limite_unidades),
      limite_cameras: lim(f.limite_cameras), limite_whatsapp_mes: lim(f.limite_whatsapp_mes), destaque: f.destaque, ativo: f.ativo, ordem: Number(f.ordem) || 0 };
    const ok = await rodar(async () => {
      if (!f.nome.trim()) throw new Error("Informe o nome do plano.");
      if (p.id) await backend.atualizar("planos", p.id, d);
      else await backend.inserir("planos", { ...d, id: (f.id || f.nome).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-") });
      await recarregar();
      return true;
    }, "Plano salvo.");
    if (ok) aoFechar();
  }
  return (
    <Modal titulo={p.id ? `Editar ${p.nome}` : "Novo plano"} aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>}>
      <div className="linha">
        <Campo rotulo="Nome"><input value={f.nome} onChange={set("nome")} /></Campo>
        <Campo rotulo="Preço mensal (R$)"><input type="number" step="0.01" value={f.preco_mensal} onChange={set("preco_mensal")} /></Campo>
      </div>
      <Campo rotulo="Descrição (aparece na página de preços)"><textarea rows={2} value={f.descricao || ""} onChange={set("descricao")} /></Campo>
      <p className="sub">Limites: deixe em branco para ilimitado; use 0 para “não incluso”.</p>
      <div className="linha">
        <Campo rotulo="Unidades"><input type="number" value={f.limite_unidades} onChange={set("limite_unidades")} /></Campo>
        <Campo rotulo="WhatsApp/mês"><input type="number" value={f.limite_whatsapp_mes} onChange={set("limite_whatsapp_mes")} /></Campo>
        <Campo rotulo="Câmeras"><input type="number" value={f.limite_cameras} onChange={set("limite_cameras")} /></Campo>
        <Campo rotulo="Ordem"><input type="number" value={f.ordem} onChange={set("ordem")} /></Campo>
      </div>
      <label className="check"><input type="checkbox" checked={f.destaque} onChange={set("destaque")} /> Destacar como “mais escolhido”</label>
      <label className="check"><input type="checkbox" checked={f.ativo} onChange={set("ativo")} /> Visível para venda</label>
    </Modal>
  );
}
