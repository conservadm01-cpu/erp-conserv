import React, { useState } from "react";
import { KeyRound, LogOut, Smartphone, User } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { fmtWhatsapp, normalizarWhatsapp, PAPEIS, validarSenha } from "../lib/util.js";
import { Avatar, Botao, Cabecalho, Campo, useAcao, useAviso } from "../components/ui.jsx";
import { CampoSenha } from "./Login.jsx";
import { MeusDependentes } from "../components/Dependentes.jsx";

export default function Perfil() {
  const { usuario, perfil, privados, vinculo, condo, recarregarConta } = useApp();
  const avisar = useAviso();
  const [f, setF] = useState({ nome: perfil.nome, whatsapp: fmtWhatsapp(privados?.whatsapp), optin: !!privados?.whatsapp_optin });
  const [s, setS] = useState({ nova: "", conf: "" });
  const [rodar, ocupado] = useAcao();
  const [rodarSenha, ocupadoSenha] = useAcao();

  async function salvar() {
    const whatsapp = normalizarWhatsapp(f.whatsapp);
    if (whatsapp && whatsapp.length < 12) return avisar("WhatsApp inválido. Use DDD + número.", "erro");
    if (!f.nome.trim()) return avisar("Informe seu nome.", "erro");
    await rodar(async () => {
      await backend.atualizar("perfis", usuario.id, { nome: f.nome.trim() });
      await backend.atualizar("perfis_privados", usuario.id, { whatsapp, whatsapp_optin: !!whatsapp && f.optin, atualizado_em: new Date().toISOString() });
      await recarregarConta();
    }, "Perfil salvo.");
  }
  async function trocarSenha() {
    const p = validarSenha(s.nova) || (s.nova !== s.conf ? "As senhas não conferem." : null);
    if (p) return avisar(p, "erro");
    await rodarSenha(async () => {
      await backend.auth.trocarSenha(s.nova);
      setS({ nova: "", conf: "" });
    }, "Senha alterada.");
  }

  return (
    <div className="pagina">
      <Cabecalho titulo="Meu perfil" />
      <div className="grade-2">
        <div className="cartao">
          <div className="perfil-topo">
            <Avatar nome={perfil.nome} url={perfil.avatar_url} tamanho={56} />
            <div>
              <strong>{perfil.nome}</strong>
              <small className="sub">{usuario.email}</small>
              {vinculo && <small className="sub">{PAPEIS[vinculo.papel]} · {condo?.nome}{vinculo.unidade ? ` · ${[vinculo.bloco, vinculo.unidade].filter(Boolean).join("-")}` : ""}</small>}
            </div>
          </div>
          <h2><User size={18} /> Dados</h2>
          <Campo rotulo="Nome"><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
          <Campo rotulo="WhatsApp (com DDD)" dica="Visível só para você e a gestão do condomínio.">
            <input type="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} placeholder="(11) 99999-9999" />
          </Campo>
          <label className="check"><input type="checkbox" checked={f.optin} onChange={(e) => setF({ ...f, optin: e.target.checked })} /> <Smartphone size={14} /> Receber avisos e mensagens do condomínio no WhatsApp</label>
          <p className="sub">Você pode responder às mensagens direto pelo WhatsApp: a resposta aparece no chat do app.</p>
          <Botao carregando={ocupado} onClick={salvar}>Salvar dados</Botao>
        </div>

        <div className="cartao">
          <h2><KeyRound size={18} /> Segurança</h2>
          <Campo rotulo="Nova senha" dica="Mínimo de 8 caracteres, com letras e números."><CampoSenha valor={s.nova} setValor={(v) => setS({ ...s, nova: v })} autoComplete="new-password" placeholder="Nova senha" /></Campo>
          <Campo rotulo="Confirme a nova senha"><CampoSenha valor={s.conf} setValor={(v) => setS({ ...s, conf: v })} autoComplete="new-password" placeholder="Repita a senha" /></Campo>
          <Botao carregando={ocupadoSenha} onClick={trocarSenha}>Trocar senha</Botao>
          <hr />
          <Botao variante="secundario" icone={LogOut} onClick={() => backend.auth.sair()}>Sair desta conta</Botao>
          <p className="sub">Seus dados são tratados conforme a LGPD. Para excluir sua conta, peça à gestão do condomínio.</p>
        </div>
      </div>
      {condo && vinculo?.status === "ativo" && <MeusDependentes />}
    </div>
  );
}
