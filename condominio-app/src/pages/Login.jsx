import React, { useState } from "react";
import { Building2, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { backend } from "../lib/backend.js";
import { CATEGORIAS_PRESTADOR, normalizarWhatsapp, traduzirErro, validarSenha } from "../lib/util.js";
import { Botao, Campo, Modal, useAviso } from "../components/ui.jsx";

function CampoSenha({ valor, setValor, autoComplete = "current-password", placeholder = "Sua senha" }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="input-icone">
      <Lock size={16} />
      <input type={ver ? "text" : "password"} value={valor} onChange={(e) => setValor(e.target.value)} autoComplete={autoComplete} placeholder={placeholder} required />
      <button type="button" className="icone-btn" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder senha" : "Mostrar senha"}>
        {ver ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

export default function Login() {
  const [modo, setModo] = useState("entrar"); // entrar | cadastrar | recuperar
  const [erro, setErro] = useState("");
  const [info, setInfo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [f, setF] = useState({ email: "", senha: "", senha2: "", nome: "", whatsapp: "", optin: true, tipo: "pessoa", categoria: "Eletricista", cidade: "", aceite: false });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e });

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setInfo("");
    try {
      setOcupado(true);
      if (modo === "entrar") {
        await backend.auth.entrar(f.email, f.senha);
      } else if (modo === "recuperar") {
        await backend.auth.recuperarSenha(f.email);
        setInfo("Se este e-mail estiver cadastrado, enviamos um link para criar uma nova senha.");
      } else {
        const problema = validarSenha(f.senha);
        if (problema) throw new Error(problema);
        if (f.senha !== f.senha2) throw new Error("As senhas não conferem.");
        if (!f.nome.trim()) throw new Error("Informe seu nome.");
        const whatsapp = normalizarWhatsapp(f.whatsapp);
        if (whatsapp && whatsapp.length < 12) throw new Error("WhatsApp inválido. Use DDD + número.");
        if (!f.aceite) throw new Error("É preciso aceitar os termos de uso e a política de privacidade.");
        const r = await backend.auth.cadastrar({
          email: f.email, senha: f.senha, nome: f.nome.trim(), whatsapp, whatsapp_optin: !!whatsapp && f.optin,
          tipo: f.tipo, categoria: f.tipo === "prestador" ? f.categoria : undefined, cidade: f.cidade || undefined,
        });
        if (r.precisaConfirmar) {
          setModo("entrar");
          setInfo("Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre.");
        }
      }
    } catch (e2) {
      setErro(traduzirErro(e2));
    } finally {
      setOcupado(false);
    }
  }

  const demo = backend.modo === "demo";
  const entrarDemo = async (email) => {
    setErro("");
    try {
      await backend.auth.entrar(email, "demo1234");
    } catch (e) {
      setErro(traduzirErro(e));
    }
  };

  return (
    <div className="tela-login">
      <div className="login-lado">
        <Building2 size={42} />
        <h1>Condomínio Fácil</h1>
        <p>Agenda das áreas comuns, chat com aviso no WhatsApp, câmeras, ocorrências e os melhores prestadores indicados pelos seus vizinhos.</p>
        <ul>
          <li><ShieldCheck size={16} /> Login protegido e senhas criptografadas</li>
          <li><ShieldCheck size={16} /> Cada pessoa só vê o que o seu papel permite</li>
          <li><ShieldCheck size={16} /> Seus dados pessoais tratados conforme a LGPD</li>
        </ul>
      </div>

      <form className="login-cartao" onSubmit={enviar}>
        <h2>{modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Criar conta" : "Recuperar senha"}</h2>

        {modo === "cadastrar" && (
          <>
            <div className="segmentado">
              <button type="button" className={f.tipo === "pessoa" ? "ativo" : ""} onClick={() => set("tipo")("pessoa")}>Moro / trabalho no condomínio</button>
              <button type="button" className={f.tipo === "prestador" ? "ativo" : ""} onClick={() => set("tipo")("prestador")}>Sou prestador de serviço</button>
            </div>
            <Campo rotulo={f.tipo === "prestador" ? "Nome ou nome do seu negócio" : "Nome completo"}>
              <input value={f.nome} onChange={set("nome")} autoComplete="name" required />
            </Campo>
            {f.tipo === "prestador" && (
              <div className="linha">
                <Campo rotulo="Categoria">
                  <select value={f.categoria} onChange={set("categoria")}>{CATEGORIAS_PRESTADOR.map((c) => <option key={c}>{c}</option>)}</select>
                </Campo>
                <Campo rotulo="Cidade"><input value={f.cidade} onChange={set("cidade")} /></Campo>
              </div>
            )}
          </>
        )}

        <Campo rotulo="E-mail">
          <div className="input-icone">
            <Mail size={16} />
            <input type="email" value={f.email} onChange={set("email")} autoComplete="email" placeholder="voce@email.com" required />
          </div>
        </Campo>

        {modo !== "recuperar" && (
          <Campo rotulo="Senha" dica={modo === "cadastrar" ? "Mínimo de 8 caracteres, com letras e números." : null}>
            <CampoSenha valor={f.senha} setValor={set("senha")} autoComplete={modo === "cadastrar" ? "new-password" : "current-password"} />
          </Campo>
        )}

        {modo === "cadastrar" && (
          <>
            <Campo rotulo="Confirme a senha">
              <CampoSenha valor={f.senha2} setValor={set("senha2")} autoComplete="new-password" placeholder="Repita a senha" />
            </Campo>
            <Campo rotulo="WhatsApp (com DDD)" dica="Usado para avisar você das mensagens do condomínio.">
              <input type="tel" value={f.whatsapp} onChange={set("whatsapp")} placeholder="(11) 99999-9999" autoComplete="tel" />
            </Campo>
            <label className="check">
              <input type="checkbox" checked={f.optin} onChange={set("optin")} /> Quero receber avisos do condomínio no WhatsApp
            </label>
            <label className="check">
              <input type="checkbox" checked={f.aceite} onChange={set("aceite")} /> Li e aceito os termos de uso e a política de privacidade
            </label>
          </>
        )}

        {erro && <div className="alerta alerta-erro">{erro}</div>}
        {info && <div className="alerta alerta-info">{info}</div>}

        <Botao type="submit" carregando={ocupado} className="largo">
          {modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Criar minha conta" : "Enviar link"}
        </Botao>

        <div className="login-links">
          {modo === "entrar" ? (
            <>
              <button type="button" onClick={() => setModo("recuperar")}>Esqueci minha senha</button>
              <button type="button" onClick={() => setModo("cadastrar")}>Criar conta</button>
            </>
          ) : (
            <button type="button" onClick={() => setModo("entrar")}>Já tenho conta — entrar</button>
          )}
        </div>

        <a className="link-planos" href="#/planos">Conheça os planos e preços →</a>
        <a className="link-planos link-tutoriais" href="#/tutoriais">▶ Tutoriais em vídeo: veja como usar</a>

        {demo && modo === "entrar" && (
          <div className="demo-contas">
            <small>Contas de teste (senha <code>demo1234</code>):</small>
            <div>
              {[["sindico@demo.com", "Síndica"], ["morador@demo.com", "Morador"], ["porteiro@demo.com", "Portaria"], ["zelador@demo.com", "Zelador"], ["administradora@demo.com", "Administradora"], ["prestador@demo.com", "Prestador"], ["novo@demo.com", "Sem condomínio"], ["admin@demo.com", "Dono do app"]].map(([e, n]) => (
                <button type="button" key={e} onClick={() => entrarDemo(e)}>{n}</button>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

// Aberto quando a pessoa chega pelo link de "esqueci minha senha".
export function NovaSenha({ aoConcluir }) {
  const [s1, setS1] = useState("");
  const [s2, setS2] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const avisar = useAviso();
  async function salvar() {
    const p = validarSenha(s1) || (s1 !== s2 ? "As senhas não conferem." : null);
    if (p) return avisar(p, "erro");
    setOcupado(true);
    try {
      await backend.auth.trocarSenha(s1);
      avisar("Senha alterada com sucesso.");
      aoConcluir();
    } catch (e) {
      avisar(e);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Modal titulo="Criar nova senha" aberto aoFechar={aoConcluir} rodape={<Botao carregando={ocupado} onClick={salvar}>Salvar senha</Botao>}>
      <Campo rotulo="Nova senha"><CampoSenha valor={s1} setValor={setS1} autoComplete="new-password" placeholder="Nova senha" /></Campo>
      <Campo rotulo="Confirme"><CampoSenha valor={s2} setValor={setS2} autoComplete="new-password" placeholder="Repita a senha" /></Campo>
    </Modal>
  );
}

export { CampoSenha };
