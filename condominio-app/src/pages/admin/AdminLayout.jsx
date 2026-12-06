import React, { useEffect, useState } from "react";
import { ArrowLeft, BarChart3, Building, Building2, CreditCard, LogOut, Menu, Package, Target, Users } from "lucide-react";
import { backend } from "../../lib/backend.js";
import { Avatar, Carregando } from "../../components/ui.jsx";
import { useDadosPlataforma } from "./dados.js";
import Painel from "./Painel.jsx";
import Clientes from "./Clientes.jsx";
import Financeiro from "./Financeiro.jsx";
import Vendas from "./Vendas.jsx";
import AdminPlanos from "./AdminPlanos.jsx";
import Equipe from "./Equipe.jsx";

const PAPEL = { dono: "Dono da plataforma", vendas: "Vendas", suporte: "Suporte" };

export default function AdminLayout({ usuario, perfil, papel, temCondominio }) {
  const rotaAtual = () => (window.location.hash.replace(/^#\/?/, "").split("/")[1] || "painel");
  const [rota, setRota] = useState(rotaAtual);
  const [menu, setMenu] = useState(false);
  const [dados, recarregar] = useDadosPlataforma();

  useEffect(() => {
    const f = () => setRota(rotaAtual());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const ir = (r) => { window.location.hash = `/admin/${r}`; setMenu(false); };

  const itens = [
    ["painel", "Painel", BarChart3],
    ["clientes", "Clientes", Building],
    ["financeiro", "Financeiro", CreditCard],
    ["vendas", "Vendas (funil)", Target, dados?.leads.filter((l) => !["fechado", "perdido"].includes(l.etapa)).length],
    ["planos", "Planos e preços", Package],
    ["equipe", "Equipe", Users],
  ];
  const paginas = { painel: Painel, clientes: Clientes, financeiro: Financeiro, vendas: Vendas, planos: AdminPlanos, equipe: Equipe };
  const Pagina = paginas[rota] || Painel;

  return (
    <div className="layout layout-admin">
      <aside className={`lateral lateral-admin ${menu ? "aberta" : ""}`}>
        <div className="marca">
          <Building2 size={22} />
          <div><strong>Condomínio Fácil</strong><small>Administração da plataforma</small></div>
        </div>
        <nav>
          {itens.map(([id, nome, Icone, n]) => (
            <button key={id} className={rota === id ? "ativo" : ""} onClick={() => ir(id)}>
              <Icone size={19} /> <span>{nome}</span>{n ? <span className="contador">{n}</span> : null}
            </button>
          ))}
          {temCondominio && (
            <button onClick={() => (window.location.hash = "/inicio")}><ArrowLeft size={19} /> <span>Voltar ao meu condomínio</span></button>
          )}
        </nav>
        <div className="lateral-rodape">
          <Avatar nome={perfil.nome} tamanho={34} />
          <div className="quem"><strong>{perfil.nome}</strong><small>{PAPEL[papel]}</small></div>
          <button className="icone-btn" title="Sair" aria-label="Sair" onClick={() => backend.auth.sair()}><LogOut size={18} /></button>
        </div>
      </aside>
      {menu && <div className="lateral-fundo" onClick={() => setMenu(false)} />}
      <main className="conteudo">
        <button className="icone-btn so-mobile botao-menu" onClick={() => setMenu(true)} aria-label="Menu"><Menu /></button>
        {!dados ? <Carregando /> : <Pagina dados={dados} recarregar={recarregar} ir={ir} papel={papel} usuario={usuario} />}
      </main>
    </div>
  );
}
