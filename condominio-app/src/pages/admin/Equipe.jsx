import React, { useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { backend } from "../../lib/backend.js";
import { useLista } from "../../lib/hooks.js";
import { fmtData } from "../../lib/util.js";
import { Avatar, Botao, Cabecalho, Campo, Selo, useAcao, confirmar } from "../../components/ui.jsx";

const PAPEIS = {
  dono: "Dono — acesso total, planos e equipe",
  vendas: "Vendas — clientes, funil e financeiro",
  suporte: "Suporte — clientes e usuários",
};

export default function Equipe({ papel, usuario }) {
  const [admins, , recarregar] = useLista("admins_plataforma", {});
  const ids = admins.map((a) => a.user_id);
  const [perfis] = useLista("perfis", { where: [["id", "in", ids]] }, { desligado: !ids.length });
  const [contatos] = useLista("perfis_privados", { where: [["id", "in", ids]] }, { desligado: !ids.length });
  const [f, setF] = useState({ email: "", papel: "vendas" });
  const [rodar, ocupado] = useAcao();
  const dono = papel === "dono";
  const adicionar = () => rodar(async () => { await backend.rpc("admin_adicionar", { p_email: f.email, p_papel: f.papel }); setF({ ...f, email: "" }); await recarregar(); }, "Pessoa adicionada à equipe.");

  return (
    <div className="pagina">
      <Cabecalho titulo="Equipe da plataforma" sub="Quem pode acessar esta área de administração" />
      <div className="grade-2">
        <div className="cartao">
          <table className="tabela">
            <thead><tr><th>Pessoa</th><th>Papel</th><th>Desde</th><th /></tr></thead>
            <tbody>
              {admins.map((a) => {
                const p = perfis.find((x) => x.id === a.user_id);
                const c = contatos.find((x) => x.id === a.user_id);
                return (
                  <tr key={a.user_id}>
                    <td><div className="pessoa-celula"><Avatar nome={p?.nome} tamanho={30} /><div><strong>{p?.nome || "—"}</strong><small className="sub">{c?.email}</small></div></div></td>
                    <td>{dono && a.user_id !== usuario.id ? (
                      <select value={a.papel} onChange={(e) => rodar(async () => { await backend.atualizar("admins_plataforma", a.user_id, { papel: e.target.value }, "user_id"); await recarregar(); }, "Papel alterado.")}>
                        {Object.keys(PAPEIS).map((k) => <option key={k} value={k}>{k}</option>)}
                      </select>
                    ) : <Selo cor={a.papel === "dono" ? "verde" : "azul"}>{a.papel}</Selo>}</td>
                    <td>{a.criado_em ? fmtData(a.criado_em) : "—"}</td>
                    <td>{dono && a.user_id !== usuario.id && <button className="icone-btn perigo" title="Remover" onClick={() => confirmar("Remover o acesso de administração desta pessoa?").then((ok) => ok && (rodar(async () => { await backend.remover("admins_plataforma", a.user_id, "user_id"); await recarregar(); }, "Acesso removido.")))}><Trash2 size={16} /></button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="cartao">
          <h2><UserPlus size={18} /> Adicionar pessoa</h2>
          {dono ? (
            <>
              <p className="sub">A pessoa precisa ter criado uma conta no app antes.</p>
              <Campo rotulo="E-mail da conta"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Campo>
              <Campo rotulo="Papel"><select value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })}>{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
              <Botao carregando={ocupado} onClick={adicionar}>Adicionar</Botao>
            </>
          ) : <p className="sub">Só o dono da plataforma gerencia a equipe.</p>}
          <hr />
          <ul className="mini">{Object.values(PAPEIS).map((v) => <li key={v}>{v}</li>)}</ul>
          <p className="sub">Por privacidade, ninguém da plataforma lê mensagens, reservas ou câmeras dos condomínios — apenas números de uso.</p>
        </div>
      </div>
    </div>
  );
}
