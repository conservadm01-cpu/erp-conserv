import React, { useEffect, useState } from "react";
import { ArrowLeft, Building2, Check, MessageCircle, Minus, Send } from "lucide-react";
import { backend } from "../lib/backend.js";
import { fmtMoeda, limiteTexto, linkWhatsapp, WHATSAPP_VENDAS } from "../lib/util.js";
import { Botao, Campo, Carregando, Selo, useAcao } from "../components/ui.jsx";

// Recursos comuns a todos os planos (vendidos como "tudo isso incluso").
const BASE = [
  "Agenda e reservas das áreas comuns",
  "Agenda de manutenções com modelos do checklist",
  "Chat interno: geral, privado e grupos",
  "Comunicados oficiais",
  "Ocorrências com foto e resposta da gestão",
  "Prestadores indicados e avaliados",
  "Aprovação de moradores e controle de acesso",
  "App para celular (Android e iPhone) sem instalar loja",
];

export function usePlanos() {
  const [planos, setPlanos] = useState(null);
  useEffect(() => {
    backend.listar("planos", { where: [["ativo", "eq", true]], order: ["ordem", "asc"] }).then(setPlanos).catch(() => setPlanos([]));
  }, []);
  return planos;
}

export function CartoesPlanos({ planos, atual, aoEscolher, textoBotao = "Quero este" }) {
  const [anual, setAnual] = useState(false);
  return (
    <>
      <div className="ciclo-toggle">
        <div className="segmentado pequeno">
          <button className={!anual ? "ativo" : ""} onClick={() => setAnual(false)}>Mensal</button>
          <button className={anual ? "ativo" : ""} onClick={() => setAnual(true)}>Anual <Selo cor="verde">2 meses grátis</Selo></button>
        </div>
      </div>
      <div className="planos">
        {planos.map((p) => (
          <div key={p.id} className={`cartao plano ${p.destaque ? "destaque" : ""} ${atual === p.id ? "atual" : ""}`}>
            {p.destaque && <span className="plano-faixa">Mais escolhido</span>}
            <h3>{p.nome}</h3>
            <p className="sub">{p.descricao}</p>
            <div className="preco">
              <strong>{fmtMoeda(anual ? (p.preco_mensal * 10) / 12 : p.preco_mensal)}</strong><span>/mês</span>
            </div>
            <small className="sub">{anual ? `${fmtMoeda(p.preco_mensal * 10)} por ano` : "cobrança mensal, sem fidelidade"}</small>
            <ul className="plano-itens">
              <li><Check size={15} /> Até <strong>{limiteTexto(p.limite_unidades, "unidades")}</strong></li>
              <li className={p.limite_whatsapp_mes === 0 ? "nao" : ""}>{p.limite_whatsapp_mes === 0 ? <Minus size={15} /> : <Check size={15} />} WhatsApp integrado: {limiteTexto(p.limite_whatsapp_mes, "avisos/mês")}</li>
              <li className={p.limite_cameras === 0 ? "nao" : ""}>{p.limite_cameras === 0 ? <Minus size={15} /> : <Check size={15} />} Câmeras: {limiteTexto(p.limite_cameras, "câmeras")}</li>
              <li><Check size={15} /> Todos os módulos básicos</li>
            </ul>
            {aoEscolher && (
              atual === p.id ? <Botao variante="secundario" disabled className="largo">Plano atual</Botao>
                : <Botao variante={p.destaque ? "primario" : "secundario"} className="largo" onClick={() => aoEscolher(p, anual)}>{textoBotao}</Botao>
            )}
          </div>
        ))}
        <div className="cartao plano">
          <h3>Administradoras</h3>
          <p className="sub">Para quem cuida de vários condomínios: painel único, desconto por volume e marca própria.</p>
          <div className="preco"><strong>Sob consulta</strong></div>
          <ul className="plano-itens">
            <li><Check size={15} /> A partir de 5 condomínios</li>
            <li><Check size={15} /> Até 30% de desconto por volume</li>
            <li><Check size={15} /> Treinamento da equipe</li>
            <li><Check size={15} /> Comissão de parceiro</li>
          </ul>
          {aoEscolher && <Botao variante="secundario" className="largo" onClick={() => aoEscolher({ id: "", nome: "Administradoras" }, false)}>Falar com vendas</Botao>}
        </div>
      </div>
    </>
  );
}

// Página pública: preços + formulário que vira oportunidade no funil de vendas.
export default function PaginaPlanos() {
  const planos = usePlanos();
  const [f, setF] = useState({ nome: "", condominio: "", telefone: "", email: "", cidade: "", unidades: "", cargo: "síndico(a)", plano: "", mensagem: "" });
  const [enviado, setEnviado] = useState(false);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    const ok = await rodar(() => backend.rpc("solicitar_contato", {
      p_nome: f.nome, p_condominio: f.condominio, p_telefone: f.telefone, p_email: f.email, p_cidade: f.cidade,
      p_unidades: f.unidades ? Number(f.unidades) : null, p_cargo: f.cargo, p_plano: f.plano, p_mensagem: f.mensagem,
    }).then(() => true));
    if (ok) setEnviado(true);
  }
  const escolher = (p) => {
    setF((x) => ({ ...x, plano: p.id }));
    document.getElementById("contato")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="pagina-publica">
      <header className="pub-topo">
        <div className="marca"><Building2 size={22} /> <strong>Condomínio Fácil</strong></div>
        <a className="btn btn-secundario" href="#/"><ArrowLeft size={16} /> Entrar</a>
      </header>
      <section className="pub-hero">
        <h1>O app que organiza a vida do seu condomínio</h1>
        <p>Reservas sem conflito, avisos que chegam no WhatsApp, câmeras na palma da mão e os melhores prestadores indicados pelos vizinhos. <strong>Teste grátis por 14 dias, sem cartão.</strong></p>
        <div className="acoes-linha centro">
          <a className="btn btn-primario" href="#/">Começar teste grátis</a>
          {WHATSAPP_VENDAS && <a className="btn btn-whats" href={linkWhatsapp(WHATSAPP_VENDAS, "Olá! Quero conhecer o Condomínio Fácil.")} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Falar com vendas</a>}
        </div>
      </section>

      <section className="pub-secao">
        <h2 className="centro">Planos e preços</h2>
        {!planos ? <Carregando /> : <CartoesPlanos planos={planos} aoEscolher={escolher} />}
        <div className="cartao incluso">
          <strong>Incluso em todos os planos:</strong>
          <ul>{BASE.map((b) => <li key={b}><Check size={14} /> {b}</li>)}</ul>
        </div>
      </section>

      <section className="pub-secao" id="contato">
        <div className="cartao contato">
          {enviado ? (
            <div className="vazio"><Check size={36} /><strong>Recebemos seu contato!</strong><p>Nossa equipe vai falar com você em até 1 dia útil para agendar a demonstração.</p></div>
          ) : (
            <form onSubmit={enviar}>
              <h2>Quero uma demonstração</h2>
              <p className="sub">Mostramos o app funcionando com os dados do seu condomínio em 20 minutos.</p>
              <div className="linha">
                <Campo rotulo="Seu nome"><input value={f.nome} onChange={set("nome")} required /></Campo>
                <Campo rotulo="Você é">
                  <select value={f.cargo} onChange={set("cargo")}>{["síndico(a)", "síndico(a) profissional", "administradora", "conselheiro(a)", "morador(a)"].map((c) => <option key={c}>{c}</option>)}</select>
                </Campo>
              </div>
              <div className="linha">
                <Campo rotulo="Condomínio"><input value={f.condominio} onChange={set("condominio")} required /></Campo>
                <Campo rotulo="Nº de unidades"><input type="number" min={1} value={f.unidades} onChange={set("unidades")} /></Campo>
              </div>
              <div className="linha">
                <Campo rotulo="WhatsApp"><input type="tel" value={f.telefone} onChange={set("telefone")} placeholder="(11) 99999-9999" /></Campo>
                <Campo rotulo="E-mail"><input type="email" value={f.email} onChange={set("email")} /></Campo>
              </div>
              <div className="linha">
                <Campo rotulo="Cidade"><input value={f.cidade} onChange={set("cidade")} /></Campo>
                <Campo rotulo="Plano de interesse">
                  <select value={f.plano} onChange={set("plano")}>
                    <option value="">Ainda não sei</option>
                    {(planos || []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </Campo>
              </div>
              <Campo rotulo="Mensagem (opcional)"><textarea rows={3} value={f.mensagem} onChange={set("mensagem")} /></Campo>
              <Botao type="submit" icone={Send} carregando={ocupado} className="largo">Quero conhecer</Botao>
            </form>
          )}
        </div>
      </section>
      <footer className="pub-rodape">Condomínio Fácil · Dados protegidos conforme a LGPD</footer>
    </div>
  );
}
