import React, { useMemo, useState } from "react";
import {
  Lock, Plus, CheckCircle2, FileText, Paperclip, Pencil, Trash2, ChevronLeft, ChevronRight, Receipt, AlertTriangle, Undo2, ExternalLink,
} from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { dataISO, fmtMoeda } from "../lib/util.js";
import { Abas, Botao, BotaoCopiar, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, confirmar, useAcao, useAviso } from "../components/ui.jsx";

export const TIPOS_CONTA = {
  condominio: ["Condomínio", "🏢"], agua: ["Água", "💧"], luz: ["Luz", "💡"], gas: ["Gás", "🔥"], internet: ["Internet", "📶"],
  celular: ["Celular / TV", "📱"], iptu: ["IPTU", "🏛️"], aluguel: ["Aluguel", "🔑"], seguro: ["Seguro", "🛡️"], outro: ["Outra conta", "🧾"],
};
export const CATEGORIAS_DOC = {
  planta: ["Planta do imóvel", "📐"], escritura: ["Escritura / matrícula", "📜"], contrato: ["Contratos", "✍️"], pessoal: ["Documentos pessoais", "🪪"],
  veiculo: ["Veículo", "🚗"], garantia: ["Garantias e notas", "🧾"], manual: ["Manuais", "📘"], seguro: ["Seguros", "🛡️"], saude: ["Saúde", "🩺"],
  pet: ["Pet", "🐾"], outro: ["Outros", "📁"],
};

// Datas "AAAA-MM-DD" tratadas como dia local (sem o deslocamento de fuso do new Date("AAAA-MM-DD")).
const diaLocal = (iso) => { const [a, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(a, m - 1, d); };
export const fmtDia = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
export const diasPara = (iso) => Math.round((diaLocal(iso) - diaLocal(dataISO(new Date()))) / 864e5);
const somarMes = (iso, n) => {
  const d = diaLocal(iso); const dia = d.getDate();
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  x.setDate(Math.min(dia, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
  return dataISO(x);
};
const nomeMes = (ano, mes) => { const t = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(ano, mes, 1)); return t[0].toUpperCase() + t.slice(1); };

export function situacaoConta(c) {
  if (c.pago_em) return { cor: "verde", texto: `Paga em ${fmtDia(c.pago_em)}`, ordem: 3 };
  const n = diasPara(c.vencimento);
  if (n < 0) return { cor: "vermelho", texto: `Vencida há ${-n} dia${n === -1 ? "" : "s"}`, ordem: 0 };
  if (n === 0) return { cor: "vermelho", texto: "Vence hoje", ordem: 1 };
  if (n <= 5) return { cor: "amarelo", texto: `Vence em ${n} dia${n === 1 ? "" : "s"}`, ordem: 1 };
  return { cor: "azul", texto: `Vence em ${n} dias`, ordem: 2 };
}

async function abrirArquivo(ref, avisar) {
  // Abre a aba já no clique (senão o navegador bloqueia) e depois põe o endereço assinado.
  const aba = window.open("", "_blank");
  try {
    const url = await backend.urlArquivo(ref);
    if (aba) aba.location.href = url; else window.location.href = url;
  } catch (e) {
    aba?.close();
    avisar(e);
  }
}

export default function MinhaPasta() {
  const [aba, setAba] = useState(() => (window.location.hash.includes("aba=documentos") ? "documentos" : "contas"));
  const { usuario } = useApp();
  const [contas, carregandoC, recarregarC] = useLista("minhas_contas", { where: [["user_id", "eq", usuario.id]], order: ["vencimento", "asc"] });
  const [docs, carregandoD, recarregarD] = useLista("meus_documentos", { where: [["user_id", "eq", usuario.id]], order: ["criado_em", "desc"] });
  const pendentes = contas.filter((c) => !c.pago_em && diasPara(c.vencimento) <= 5).length;
  const docsVencendo = docs.filter((d) => d.validade && diasPara(d.validade) <= 30).length;

  return (
    <div className="pagina">
      <Cabecalho titulo="Minha pasta" sub="Suas contas da casa e documentos importantes, sempre à mão." />
      <div className="alerta alerta-info pasta-privada">
        <Lock size={16} />
        <span><strong>Só você vê esta pasta.</strong> Nem o síndico, nem a administradora, nem os vizinhos têm acesso às suas contas e aos seus documentos.</span>
      </div>
      <Abas abas={[["contas", "Contas da casa", pendentes], ["documentos", "Documentos", docsVencendo]]} ativa={aba} aoMudar={setAba} />
      {aba === "contas"
        ? (carregandoC ? <Carregando /> : <Contas contas={contas} recarregar={recarregarC} />)
        : (carregandoD ? <Carregando /> : <Documentos docs={docs} recarregar={recarregarD} />)}
    </div>
  );
}

// ------------------------------------------------------------------ Contas
function Contas({ contas, recarregar }) {
  const hoje = new Date();
  const [mes, setMes] = useState({ a: hoje.getFullYear(), m: hoje.getMonth() });
  const [editar, setEditar] = useState(null);
  const [pagar, setPagar] = useState(null);
  const [rodar] = useAcao();
  const avisar = useAviso();

  const prefixo = `${mes.a}-${String(mes.m + 1).padStart(2, "0")}`;
  const doMes = contas.filter((c) => c.vencimento.startsWith(prefixo));
  const atrasadas = contas.filter((c) => !c.pago_em && diasPara(c.vencimento) < 0);
  // No mês atual, as atrasadas de meses anteriores também aparecem (para não serem esquecidas).
  const ehMesAtual = mes.a === hoje.getFullYear() && mes.m === hoje.getMonth();
  const lista = useMemo(() => {
    const extras = ehMesAtual ? atrasadas.filter((c) => !c.vencimento.startsWith(prefixo)) : [];
    return [...extras, ...doMes].sort((x, y) => situacaoConta(x).ordem - situacaoConta(y).ordem || x.vencimento.localeCompare(y.vencimento));
  }, [contas, prefixo, ehMesAtual]); // eslint-disable-line react-hooks/exhaustive-deps

  const soma = (l) => l.reduce((t, c) => t + (Number(c.valor) || 0), 0);
  const aPagar = doMes.filter((c) => !c.pago_em);
  const pagas = doMes.filter((c) => c.pago_em);
  const mudarMes = (n) => setMes(({ a, m }) => { const d = new Date(a, m + n, 1); return { a: d.getFullYear(), m: d.getMonth() }; });

  const desfazer = (c) => rodar(async () => { await backend.atualizar("minhas_contas", c.id, { pago_em: null, comprovante_url: null }); recarregar(); }, "Conta voltou para “a pagar”.");
  const excluir = (c) => confirmar(`Excluir a conta “${c.descricao || TIPOS_CONTA[c.tipo][0]}” de ${fmtDia(c.vencimento)}?`).then((ok) => ok && rodar(async () => {
    await backend.remover("minhas_contas", c.id);
    for (const ref of [c.boleto_url, c.comprovante_url]) await backend.apagarArquivoPrivado?.(ref);
    recarregar();
  }, "Conta excluída."));

  return (
    <>
      <div className="pasta-mes">
        <button className="btn btn-fantasma" aria-label="Mês anterior" onClick={() => mudarMes(-1)}><ChevronLeft size={18} /></button>
        <strong>{nomeMes(mes.a, mes.m)}</strong>
        <button className="btn btn-fantasma" aria-label="Próximo mês" onClick={() => mudarMes(1)}><ChevronRight size={18} /></button>
        <Botao icone={Plus} onClick={() => setEditar({ tipo: "condominio", vencimento: `${prefixo}-10`, recorrente: true })}>Nova conta</Botao>
      </div>

      <div className="grade-kpi">
        <div className="kpi"><Receipt size={20} /><strong>{fmtMoeda(soma(aPagar))}</strong><span>a pagar neste mês ({aPagar.length})</span></div>
        <div className="kpi"><CheckCircle2 size={20} /><strong>{fmtMoeda(soma(pagas))}</strong><span>já pago ({pagas.length})</span></div>
        <div className={`kpi ${atrasadas.length ? "kpi-alerta" : ""}`}><AlertTriangle size={20} /><strong>{atrasadas.length}</strong><span>{atrasadas.length === 1 ? "conta vencida" : "contas vencidas"}</span></div>
      </div>

      {atrasadas.length > 0 && (
        <div className="alerta alerta-erro">
          <AlertTriangle size={16} />
          <span>Você tem {atrasadas.length === 1 ? "uma conta vencida" : `${atrasadas.length} contas vencidas`} ({fmtMoeda(soma(atrasadas))}). Pague o quanto antes para evitar multa e juros.</span>
        </div>
      )}

      {lista.length === 0 ? (
        <Vazio icone={Receipt} titulo="Nenhuma conta neste mês">
          Cadastre condomínio, água, luz, gás, internet… e marque quando pagar. As contas fixas se repetem sozinhas todo mês.
        </Vazio>
      ) : (
        <ul className="pasta-contas">
          {lista.map((c) => {
            const s = situacaoConta(c);
            const [nome, emoji] = TIPOS_CONTA[c.tipo] || TIPOS_CONTA.outro;
            return (
              <li key={c.id} className={`cartao pasta-conta conta-${s.cor}`}>
                <span className="pasta-emoji" aria-hidden>{emoji}</span>
                <div className="pasta-conta-info">
                  <strong>{nome}{c.descricao ? <small> · {c.descricao}</small> : null}</strong>
                  <span className="sub">Vencimento {fmtDia(c.vencimento)}{c.recorrente ? " · todo mês" : ""}</span>
                  <Selo cor={s.cor}>{s.texto}</Selo>
                </div>
                <strong className="pasta-valor">{c.valor != null ? fmtMoeda(c.valor) : "—"}</strong>
                <div className="pasta-acoes">
                  {!c.pago_em
                    ? <Botao icone={CheckCircle2} onClick={() => setPagar(c)}>Marcar como paga</Botao>
                    : <Botao variante="fantasma" icone={Undo2} onClick={() => desfazer(c)}>Desfazer</Botao>}
                  {c.codigo && !c.pago_em && <BotaoCopiar texto={c.codigo} rotulo="Copiar código" aviso="Código copiado! Cole no app do banco." />}
                  {c.boleto_url && <Botao variante="secundario" icone={Paperclip} onClick={() => abrirArquivo(c.boleto_url, avisar)}>Boleto</Botao>}
                  {c.comprovante_url && <Botao variante="secundario" icone={FileText} onClick={() => abrirArquivo(c.comprovante_url, avisar)}>Comprovante</Botao>}
                  <button className="btn btn-fantasma" aria-label="Editar conta" title="Editar" onClick={() => setEditar(c)}><Pencil size={16} /></button>
                  <button className="btn btn-fantasma" aria-label="Excluir conta" title="Excluir" onClick={() => excluir(c)}><Trash2 size={16} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editar && <EditarConta conta={editar} aoFechar={() => setEditar(null)} aoSalvar={() => { setEditar(null); recarregar(); }} />}
      {pagar && <PagarConta conta={pagar} contas={contas} aoFechar={() => setPagar(null)} aoSalvar={() => { setPagar(null); recarregar(); }} />}
    </>
  );
}

function EditarConta({ conta, aoFechar, aoSalvar }) {
  const { usuario } = useApp();
  const [f, setF] = useState({ descricao: "", valor: "", codigo: "", ...conta, valor: conta.valor ?? "" });
  const [boleto, setBoleto] = useState(null);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const salvar = () => rodar(async () => {
    if (!f.vencimento) throw new Error("Informe o vencimento.");
    if (f.valor !== "" && !(Number(String(f.valor).replace(",", ".")) >= 0)) throw new Error("Valor inválido.");
    const boleto_url = boleto ? await backend.enviarArquivoPrivado(boleto, usuario.id) : conta.boleto_url || null;
    const linha = {
      tipo: f.tipo, descricao: f.descricao.trim() || null, valor: f.valor === "" ? null : Number(String(f.valor).replace(",", ".")),
      vencimento: f.vencimento, codigo: (f.codigo || "").trim() || null, recorrente: !!f.recorrente, boleto_url,
    };
    if (conta.id) await backend.atualizar("minhas_contas", conta.id, linha);
    else await backend.inserir("minhas_contas", linha);
    aoSalvar();
  }, conta.id ? "Conta atualizada." : "Conta cadastrada.");

  return (
    <Modal titulo={conta.id ? "Editar conta" : "Nova conta"} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao carregando={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <Campo rotulo="Tipo de conta">
        <div className="pasta-tipos">
          {Object.entries(TIPOS_CONTA).map(([id, [nome, emoji]]) => (
            <button type="button" key={id} className={f.tipo === id ? "sel" : ""} onClick={() => setF({ ...f, tipo: id })}>
              <span aria-hidden>{emoji}</span>{nome}
            </button>
          ))}
        </div>
      </Campo>
      <Campo rotulo="Descrição (opcional)"><input value={f.descricao || ""} onChange={set("descricao")} placeholder="Ex.: Sabesp, Enel, Vivo Fibra…" /></Campo>
      <div className="linha">
        <Campo rotulo="Valor (R$)"><input inputMode="decimal" value={f.valor} onChange={set("valor")} placeholder="0,00" /></Campo>
        <Campo rotulo="Vencimento"><input type="date" value={f.vencimento} onChange={set("vencimento")} /></Campo>
      </div>
      <Campo rotulo="Código de barras ou PIX copia e cola (opcional)" dica="Assim você copia com um toque na hora de pagar.">
        <input value={f.codigo || ""} onChange={set("codigo")} placeholder="Linha digitável do boleto" />
      </Campo>
      <Campo rotulo="Boleto ou fatura (PDF ou foto, opcional)" dica={conta.boleto_url && !boleto ? "Já há um arquivo. Escolha outro para substituir." : null}>
        <input type="file" accept="application/pdf,image/*" onChange={(e) => setBoleto(e.target.files[0] || null)} />
      </Campo>
      <label className="check"><input type="checkbox" checked={!!f.recorrente} onChange={set("recorrente")} /> Conta fixa: criar a do mês seguinte quando eu pagar esta</label>
    </Modal>
  );
}

function PagarConta({ conta, contas, aoFechar, aoSalvar }) {
  const { usuario } = useApp();
  const [data, setData] = useState(dataISO(new Date()));
  const [comprovante, setComprovante] = useState(null);
  const [rodar, ocupado] = useAcao();
  const proxVenc = somarMes(conta.vencimento, 1);
  const jaExisteProxima = contas.some((c) => c.id !== conta.id && c.tipo === conta.tipo && (c.descricao || "") === (conta.descricao || "") && c.vencimento.slice(0, 7) === proxVenc.slice(0, 7));
  const criarProxima = conta.recorrente && !jaExisteProxima;

  const salvar = () => rodar(async () => {
    const comprovante_url = comprovante ? await backend.enviarArquivoPrivado(comprovante, usuario.id) : null;
    await backend.atualizar("minhas_contas", conta.id, { pago_em: data, comprovante_url });
    if (criarProxima) {
      await backend.inserir("minhas_contas", { tipo: conta.tipo, descricao: conta.descricao, valor: conta.valor, vencimento: proxVenc, recorrente: true });
    }
    aoSalvar();
  }, criarProxima ? `Paga! A conta de ${fmtDia(proxVenc).slice(3)} já foi criada.` : "Conta marcada como paga.");

  return (
    <Modal titulo={`Pagar ${TIPOS_CONTA[conta.tipo]?.[0] || "conta"}`} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao icone={CheckCircle2} carregando={ocupado} onClick={salvar}>Confirmar pagamento</Botao></>}>
      <p>{conta.descricao || TIPOS_CONTA[conta.tipo]?.[0]} · vencimento {fmtDia(conta.vencimento)}{conta.valor != null ? ` · ${fmtMoeda(conta.valor)}` : ""}</p>
      {conta.codigo && <Campo rotulo="Código para pagar"><div className="pasta-codigo"><code>{conta.codigo}</code><BotaoCopiar texto={conta.codigo} aviso="Código copiado! Cole no app do banco." /></div></Campo>}
      <Campo rotulo="Data do pagamento"><input type="date" value={data} max={dataISO(new Date())} onChange={(e) => setData(e.target.value)} /></Campo>
      <Campo rotulo="Comprovante (opcional)" dica="Foto ou PDF do comprovante. Fica guardado só para você.">
        <input type="file" accept="application/pdf,image/*" onChange={(e) => setComprovante(e.target.files[0] || null)} />
      </Campo>
      {criarProxima && <p className="sub">🔁 Conta fixa: a de {fmtDia(proxVenc)} será criada automaticamente.</p>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Documentos
function Documentos({ docs, recarregar }) {
  const [editar, setEditar] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [rodar] = useAcao();
  const avisar = useAviso();
  const vencendo = docs.filter((d) => d.validade && diasPara(d.validade) <= 30);
  const usadas = Object.keys(CATEGORIAS_DOC).filter((k) => docs.some((d) => d.categoria === k));
  const visiveis = filtro === "todos" ? docs : docs.filter((d) => d.categoria === filtro);
  const grupos = Object.keys(CATEGORIAS_DOC).map((k) => [k, visiveis.filter((d) => d.categoria === k)]).filter(([, l]) => l.length);

  const excluir = (d) => confirmar(`Excluir “${d.titulo}”?`).then((ok) => ok && rodar(async () => {
    await backend.remover("meus_documentos", d.id);
    await backend.apagarArquivoPrivado?.(d.arquivo_url);
    recarregar();
  }, "Documento excluído."));

  return (
    <>
      <div className="pasta-mes">
        {usadas.length > 1 ? (
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por categoria">
            <option value="todos">Todas as categorias</option>
            {usadas.map((k) => <option key={k} value={k}>{CATEGORIAS_DOC[k][0]}</option>)}
          </select>
        ) : <span />}
        <Botao icone={Plus} onClick={() => setEditar({ categoria: "pessoal" })}>Novo documento</Botao>
      </div>

      {vencendo.length > 0 && (
        <div className="alerta alerta-aviso">
          <AlertTriangle size={16} />
          <span>{vencendo.map((d) => `${d.titulo} (${diasPara(d.validade) < 0 ? "venceu" : "vence"} em ${fmtDia(d.validade)})`).join(" · ")}</span>
        </div>
      )}

      {docs.length === 0 ? (
        <Vazio icone={FileText} titulo="Sua pasta está vazia">
          Guarde aqui a planta do imóvel, contratos, RG, CNH, garantias e manuais dos aparelhos. Fica tudo no celular, protegido.
        </Vazio>
      ) : grupos.map(([cat, lista]) => (
        <section key={cat} className="pasta-grupo">
          <h2>{CATEGORIAS_DOC[cat][1]} {CATEGORIAS_DOC[cat][0]}</h2>
          <div className="pasta-docs">
            {lista.map((d) => {
              const n = d.validade ? diasPara(d.validade) : null;
              return (
                <div key={d.id} className="cartao pasta-doc">
                  <strong>{d.titulo}</strong>
                  {d.observacoes && <span className="sub">{d.observacoes}</span>}
                  {d.validade && <Selo cor={n < 0 ? "vermelho" : n <= 30 ? "amarelo" : "verde"}>{n < 0 ? "Venceu" : "Válido até"} {fmtDia(d.validade)}</Selo>}
                  <div className="pasta-acoes">
                    {d.arquivo_url
                      ? <Botao variante="secundario" icone={ExternalLink} onClick={() => abrirArquivo(d.arquivo_url, avisar)}>Abrir</Botao>
                      : <span className="sub">Sem arquivo anexado</span>}
                    <button className="btn btn-fantasma" aria-label="Editar documento" title="Editar" onClick={() => setEditar(d)}><Pencil size={16} /></button>
                    <button className="btn btn-fantasma" aria-label="Excluir documento" title="Excluir" onClick={() => excluir(d)}><Trash2 size={16} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {editar && <EditarDoc doc={editar} aoFechar={() => setEditar(null)} aoSalvar={() => { setEditar(null); recarregar(); }} />}
    </>
  );
}

function EditarDoc({ doc, aoFechar, aoSalvar }) {
  const { usuario } = useApp();
  const [f, setF] = useState({ titulo: "", observacoes: "", validade: "", ...doc });
  const [arquivo, setArquivo] = useState(null);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const salvar = () => rodar(async () => {
    if (!f.titulo.trim()) throw new Error("Dê um nome ao documento.");
    const arquivo_url = arquivo ? await backend.enviarArquivoPrivado(arquivo, usuario.id) : doc.arquivo_url || null;
    const linha = { titulo: f.titulo.trim(), categoria: f.categoria, validade: f.validade || null, observacoes: (f.observacoes || "").trim() || null, arquivo_url };
    if (doc.id) await backend.atualizar("meus_documentos", doc.id, linha);
    else await backend.inserir("meus_documentos", linha);
    aoSalvar();
  }, doc.id ? "Documento atualizado." : "Documento guardado na sua pasta.");

  return (
    <Modal titulo={doc.id ? "Editar documento" : "Novo documento"} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao carregando={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <Campo rotulo="Nome"><input value={f.titulo} onChange={set("titulo")} placeholder="Ex.: RG do Bruno, Planta do apê, Garantia da TV" autoFocus /></Campo>
      <Campo rotulo="Categoria">
        <select value={f.categoria} onChange={set("categoria")}>
          {Object.entries(CATEGORIAS_DOC).map(([k, [nome, emoji]]) => <option key={k} value={k}>{emoji} {nome}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Arquivo (PDF ou foto)" dica={doc.arquivo_url && !arquivo ? "Já há um arquivo. Escolha outro para substituir." : "Dica: no celular, dá para tirar a foto na hora."}>
        <input type="file" accept="application/pdf,image/*" onChange={(e) => setArquivo(e.target.files[0] || null)} />
      </Campo>
      <Campo rotulo="Validade (opcional)" dica="Avisamos 30 dias antes de vencer (CNH, garantia, seguro…)."><input type="date" value={f.validade || ""} onChange={set("validade")} /></Campo>
      <Campo rotulo="Observações"><textarea rows={2} value={f.observacoes || ""} onChange={set("observacoes")} placeholder="Ex.: original na gaveta do escritório; número da apólice." /></Campo>
    </Modal>
  );
}
