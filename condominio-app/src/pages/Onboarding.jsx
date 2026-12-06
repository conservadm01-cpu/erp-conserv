import React, { useState } from "react";
import { Building2, Clock, KeyRound, LogOut, Plus } from "lucide-react";
import { backend } from "../lib/backend.js";
import { armazenamento } from "../lib/armazenamento.js";
import { PAPEIS } from "../lib/util.js";
import { Botao, Campo, useAcao } from "../components/ui.jsx";

// Usuário logado sem condomínio ativo: entra com código de convite ou cria um.
export default function Onboarding({ perfil, vinculos, condominios, aoConcluir }) {
  const [modo, setModo] = useState("entrar");
  const [f, setF] = useState({ codigo: "", papel: "morador", bloco: "", unidade: "", nome: "", endereco: "" });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pendentes = vinculos.filter((v) => v.status === "pendente");
  const bloqueados = vinculos.filter((v) => v.status === "bloqueado");
  const nomeCondo = (id) => condominios.find((c) => c.id === id)?.nome || "Condomínio";

  async function enviar(e) {
    e.preventDefault();
    await rodar(async () => {
      if (modo === "entrar") {
        await backend.rpc("entrar_condominio", { p_codigo: f.codigo, p_papel: f.papel, p_bloco: f.bloco || null, p_unidade: f.unidade || null });
      } else {
        const id = await backend.rpc("criar_condominio", { p_nome: f.nome, p_endereco: f.endereco || null, p_bloco: f.bloco || null, p_unidade: f.unidade || null });
        armazenamento.setItem("condo-atual", id);
      }
      await aoConcluir();
    }, modo === "entrar" ? "Pedido enviado! Aguarde a aprovação da gestão." : "Condomínio criado. Você é o(a) síndico(a).");
  }

  return (
    <div className="tela-centro">
      <div className="cartao onboarding">
        <div className="onb-topo">
          <Building2 size={28} />
          <div>
            <h2>Olá, {perfil.nome.split(" ")[0]}!</h2>
            <p className="sub">Vincule-se ao seu condomínio para começar.</p>
          </div>
          <button className="icone-btn" title="Sair" aria-label="Sair" onClick={() => backend.auth.sair()}><LogOut size={18} /></button>
        </div>

        {pendentes.map((v) => (
          <div key={v.id} className="alerta alerta-info">
            <Clock size={16} /> Seu pedido para <strong>{nomeCondo(v.condominio_id)}</strong> ({PAPEIS[v.papel]}) está aguardando aprovação do síndico.
            <button className="link" onClick={aoConcluir}>Verificar de novo</button>
          </div>
        ))}
        {bloqueados.map((v) => (
          <div key={v.id} className="alerta alerta-erro">Seu acesso a <strong>{nomeCondo(v.condominio_id)}</strong> está bloqueado. Fale com a gestão.</div>
        ))}

        <div className="segmentado">
          <button className={modo === "entrar" ? "ativo" : ""} onClick={() => setModo("entrar")}><KeyRound size={15} /> Tenho um código de convite</button>
          <button className={modo === "criar" ? "ativo" : ""} onClick={() => setModo("criar")}><Plus size={15} /> Cadastrar meu condomínio</button>
        </div>

        <form onSubmit={enviar}>
          {modo === "entrar" ? (
            <>
              <Campo rotulo="Código de convite" dica="Peça ao síndico ou à administradora. Ex.: FLORES24">
                <input value={f.codigo} onChange={set("codigo")} required style={{ textTransform: "uppercase" }} />
              </Campo>
              <Campo rotulo="Eu sou">
                <select value={f.papel} onChange={set("papel")}>
                  {["morador", "inquilino", "conselheiro", "porteiro", "funcionario", "administradora", "subsindico", "sindico"].map((p) => (
                    <option key={p} value={p}>{PAPEIS[p]}</option>
                  ))}
                </select>
              </Campo>
            </>
          ) : (
            <>
              <Campo rotulo="Nome do condomínio"><input value={f.nome} onChange={set("nome")} required /></Campo>
              <Campo rotulo="Endereço"><input value={f.endereco} onChange={set("endereco")} /></Campo>
              <p className="sub">Você será cadastrado como síndico(a) e poderá convidar os moradores com um código.</p>
            </>
          )}
          <div className="linha">
            <Campo rotulo="Bloco / torre"><input value={f.bloco} onChange={set("bloco")} /></Campo>
            <Campo rotulo="Unidade / apto"><input value={f.unidade} onChange={set("unidade")} /></Campo>
          </div>
          <Botao type="submit" carregando={ocupado} className="largo">{modo === "entrar" ? "Pedir acesso" : "Criar condomínio"}</Botao>
        </form>
      </div>
    </div>
  );
}
