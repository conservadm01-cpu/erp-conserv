import React, { useEffect, useState } from "react";
import { Users, Plus, Pencil, Trash2, ShieldCheck, Home, Phone, HeartPulse, Camera, ScanFace } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { fmtWhatsapp, normalizarWhatsapp } from "../lib/util.js";
import { Avatar, Botao, Campo, Modal, Selo, Vazio, confirmar, useAcao } from "./ui.jsx";

export const PARENTESCOS = {
  conjuge: "Cônjuge / companheiro(a)", filho: "Filho(a)", enteado: "Enteado(a)", pai_mae: "Pai / mãe", irmao: "Irmão / irmã",
  avo: "Avô / avó", neto: "Neto(a)", outro_parente: "Outro parente", empregado: "Funcionário(a) da casa", outro: "Outro",
};
const CURTO = { conjuge: "cônjuge", filho: "filho(a)", enteado: "enteado(a)", pai_mae: "pai/mãe", irmao: "irmão(ã)", avo: "avô/avó", neto: "neto(a)", outro_parente: "parente", empregado: "funcionário(a)", outro: "outro" };

export function idade(nasc) {
  if (!nasc) return null;
  const [a, m, d] = nasc.split("-").map(Number); const h = new Date();
  let i = h.getFullYear() - a; if (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) i--;
  return i >= 0 ? i : null;
}
// "Pedro (filho(a), 8 anos)"
export const resumoDependente = (d) => {
  const i = idade(d.nascimento);
  return `${d.nome} (${[CURTO[d.parentesco] || "outro", i != null ? `${i} ano${i === 1 ? "" : "s"}` : null].filter(Boolean).join(", ")})`;
};

// ---------------------------------------------------------------- foto e facial
const cacheUrl = new Map();
// Foto de identificação (bucket privado): resolve o link assinado; sem foto, mostra as iniciais.
export function FotoPessoa({ arquivo, nome, tamanho = 40 }) {
  const [url, setUrl] = useState(() => (arquivo && cacheUrl.get(arquivo)) || null);
  useEffect(() => {
    let vivo = true;
    if (!arquivo) { setUrl(null); return; }
    if (cacheUrl.has(arquivo)) { setUrl(cacheUrl.get(arquivo)); return; }
    backend.urlArquivo(arquivo).then((u) => { cacheUrl.set(arquivo, u); if (vivo) setUrl(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [arquivo]);
  if (!url) return <Avatar nome={nome} tamanho={tamanho} />;
  return <img className="foto-pessoa" src={url} alt={`Foto de ${nome}`} width={tamanho} height={tamanho} style={{ width: tamanho, height: tamanho }} />;
}

// Reduz a foto para no máximo 800 px (rápida de enviar e boa para reconhecimento facial).
export function reduzirFoto(arquivo, max = 800) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      cv.toBlob((b) => (b ? ok(new File([b], "foto.jpg", { type: "image/jpeg" })) : falha(new Error("Não foi possível ler a foto."))), "image/jpeg", 0.85);
    };
    img.onerror = () => falha(new Error("Arquivo de imagem inválido."));
    img.src = URL.createObjectURL(arquivo);
  });
}

export const FACIAL = {
  nao: null,
  pendente: ["amarelo", "Facial: aguardando cadastro na portaria"],
  cadastrado: ["verde", "Reconhecimento facial ativo"],
  remover: ["vermelho", "Facial: será removido do equipamento"],
};
export const SeloFacial = ({ status }) => (FACIAL[status] ? <Selo cor={FACIAL[status][0]}><ScanFace size={11} /> {FACIAL[status][1]}</Selo> : null);

// Foto (com prévia) + autorização do reconhecimento facial.
function CamposFoto({ fotoAtual, novaFoto, setNovaFoto, nome, autorizado, setAutorizado, menor }) {
  const [previa, setPrevia] = useState(null);
  useEffect(() => {
    if (!novaFoto) { setPrevia(null); return; }
    const u = URL.createObjectURL(novaFoto); setPrevia(u);
    return () => URL.revokeObjectURL(u);
  }, [novaFoto]);
  const temFoto = !!(novaFoto || fotoAtual);
  return (
    <div className="campo-foto">
      <div className="campo-foto-linha">
        {previa ? <img className="foto-pessoa" src={previa} alt="Prévia" style={{ width: 72, height: 72 }} /> : <FotoPessoa arquivo={fotoAtual} nome={nome || "?"} tamanho={72} />}
        <div>
          <label className="btn btn-secundario">
            <Camera size={16} /><span>{temFoto ? "Trocar foto" : "Tirar ou escolher foto"}</span>
            <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) setNovaFoto(await reduzirFoto(f)); }} />
          </label>
          <small className="sub">De frente, rosto inteiro, sem óculos escuros ou boné, em lugar claro.</small>
        </div>
      </div>
      <label className={`check facial-opcao ${temFoto ? "" : "desligado"}`}>
        <input type="checkbox" checked={autorizado && temFoto} disabled={!temFoto} onChange={(e) => setAutorizado(e.target.checked)} />
        <span>
          <span className="facial-titulo"><ScanFace size={14} /> <strong>Usar no reconhecimento facial da portaria</strong> <span className="sub">(opcional)</span></span>
          <small className="sub">
            {temFoto ? "" : "Adicione uma foto para ativar. "}
            Autorizo{menor ? ", como responsável legal," : ""} o uso desta foto para cadastro no equipamento de reconhecimento facial do condomínio, só para controlar a entrada. Rosto é dado biométrico (LGPD): posso retirar a autorização quando quiser e o cadastro será removido.
          </small>
        </span>
      </label>
    </div>
  );
}

// ---------------------------------------------------------------- titular
function MinhaIdentificacao() {
  const { condo, usuario, perfil } = useApp();
  const [itens, , recarregar] = useLista("identificacao_titular", { where: [["condominio_id", "eq", condo.id], ["user_id", "eq", usuario.id]] });
  const atual = itens[0];
  const [aberto, setAberto] = useState(false);
  return (
    <div className="dep-titular">
      <FotoPessoa arquivo={atual?.foto_url} nome={perfil.nome} tamanho={48} />
      <div className="dep-info">
        <strong>Você na portaria</strong>
        <span className="sub">{atual?.foto_url ? "Sua foto de identificação está cadastrada." : "Cadastre sua foto para a portaria te reconhecer."}</span>
        <div className="dep-selos"><SeloFacial status={atual?.facial_status} /></div>
      </div>
      <Botao variante="secundario" icone={Camera} onClick={() => setAberto(true)}>{atual?.foto_url ? "Alterar" : "Adicionar foto"}</Botao>
      {aberto && <EditarIdentificacao atual={atual} aoFechar={() => setAberto(false)} aoSalvar={() => { setAberto(false); recarregar(); }} />}
    </div>
  );
}

function EditarIdentificacao({ atual, aoFechar, aoSalvar }) {
  const { condo, usuario, perfil } = useApp();
  const [foto, setFoto] = useState(null);
  const [autorizado, setAutorizado] = useState(!!atual?.facial_autorizado);
  const [rodar, ocupado] = useAcao();
  const salvar = () => rodar(async () => {
    const foto_url = foto ? await backend.enviarArquivoPrivado(foto, usuario.id, "rostos") : atual?.foto_url || null;
    const linha = { foto_url, facial_autorizado: autorizado && !!foto_url };
    if (atual) await backend.atualizar("identificacao_titular", atual.id, linha);
    else await backend.inserir("identificacao_titular", { ...linha, condominio_id: condo.id });
    if (foto && atual?.foto_url) await backend.apagarArquivoPrivado?.(atual.foto_url);
    aoSalvar();
  }, "Identificação salva.");
  const remover = () => confirmar("Apagar sua foto de identificação? Se estiver no reconhecimento facial, a portaria será avisada para remover.").then((ok) => ok && rodar(async () => {
    await backend.atualizar("identificacao_titular", atual.id, { foto_url: null, facial_autorizado: false });
    await backend.apagarArquivoPrivado?.(atual.foto_url);
    aoSalvar();
  }, "Foto apagada."));
  return (
    <Modal titulo="Sua foto de identificação" aberto aoFechar={aoFechar}
      rodape={<>{atual?.foto_url && <Botao variante="fantasma" icone={Trash2} onClick={remover}>Apagar foto</Botao>}<Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao carregando={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <p className="sub">Fica visível só para você e para a equipe do condomínio (gestão e portaria). Os vizinhos não veem.</p>
      <CamposFoto fotoAtual={atual?.foto_url} novaFoto={foto} setNovaFoto={setFoto} nome={perfil.nome} autorizado={autorizado} setAutorizado={setAutorizado} />
    </Modal>
  );
}

// Quadro "Dependentes" do Meu perfil: o titular cadastra e edita.
export function MeusDependentes() {
  const { condo, usuario } = useApp();
  const [deps, , recarregar] = useLista("dependentes", { where: [["condominio_id", "eq", condo.id], ["user_id", "eq", usuario.id]], order: ["criado_em", "asc"] });
  const [editar, setEditar] = useState(null);
  const [rodar] = useAcao();
  const excluir = (d) => confirmar(`Remover ${d.nome} dos seus dependentes?`).then((ok) => ok && rodar(() => backend.remover("dependentes", d.id).then(recarregar), "Dependente removido."));

  return (
    <div className="cartao dependentes">
      <div className="cartao-topo">
        <h2><Users size={18} /> Dependentes</h2>
        <Botao icone={Plus} onClick={() => setEditar({ parentesco: "filho", mora_no_imovel: true, acesso_livre: true })}>Adicionar</Botao>
      </div>
      <p className="sub">Quem mora com você ou frequenta sua unidade: cônjuge, filhos, pais, funcionária da casa… A gestão e a portaria podem consultar estes dados (e as fotos) para liberar a entrada e em caso de emergência. Os vizinhos não veem.</p>
      <MinhaIdentificacao />
      {deps.length === 0 ? (
        <Vazio icone={Users} titulo="Nenhum dependente cadastrado">Cadastre quem mora com você para a portaria reconhecer e liberar a entrada sem precisar te ligar.</Vazio>
      ) : (
        <ul className="dep-lista">
          {deps.map((d) => {
            const i = idade(d.nascimento);
            return (
              <li key={d.id}>
                <FotoPessoa arquivo={d.foto_url} nome={d.nome} tamanho={48} />
                <div className="dep-info">
                  <strong>{d.nome}</strong>
                  <span className="sub">{PARENTESCOS[d.parentesco]}{i != null ? ` · ${i} ano${i === 1 ? "" : "s"}` : ""}{d.documento ? ` · ${d.documento}` : ""}</span>
                  <div className="dep-selos">
                    {d.mora_no_imovel ? <Selo cor="azul"><Home size={11} /> Mora aqui</Selo> : <Selo>Não mora aqui</Selo>}
                    {d.acesso_livre ? <Selo cor="verde"><ShieldCheck size={11} /> Entrada liberada</Selo> : <Selo cor="amarelo">Portaria avisa antes</Selo>}
                    {d.telefone && <Selo><Phone size={11} /> {fmtWhatsapp(d.telefone)}</Selo>}
                    <SeloFacial status={d.facial_status} />
                  </div>
                  {d.observacoes && <span className="dep-obs"><HeartPulse size={13} /> {d.observacoes}</span>}
                </div>
                <div className="dep-acoes">
                  <button className="btn btn-fantasma" aria-label={`Editar ${d.nome}`} title="Editar" onClick={() => setEditar(d)}><Pencil size={16} /></button>
                  <button className="btn btn-fantasma" aria-label={`Remover ${d.nome}`} title="Remover" onClick={() => excluir(d)}><Trash2 size={16} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editar && <EditarDependente dep={editar} aoFechar={() => setEditar(null)} aoSalvar={() => { setEditar(null); recarregar(); }} />}
    </div>
  );
}

function EditarDependente({ dep, aoFechar, aoSalvar }) {
  const { condo } = useApp();
  const [f, setF] = useState({ nome: "", nascimento: "", documento: "", observacoes: "", ...dep, telefone: dep.telefone ? fmtWhatsapp(dep.telefone) : "" });
  const { usuario } = useApp();
  const [foto, setFoto] = useState(null);
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const i = idade(f.nascimento);

  const salvar = () => rodar(async () => {
    if (!f.nome.trim()) throw new Error("Informe o nome.");
    const telefone = normalizarWhatsapp(f.telefone);
    if (telefone && telefone.length < 12) throw new Error("Telefone inválido. Use DDD + número.");
    if (f.nascimento && f.nascimento > new Date().toISOString().slice(0, 10)) throw new Error("A data de nascimento não pode ser no futuro.");
    const linha = {
      nome: f.nome.trim(), parentesco: f.parentesco, nascimento: f.nascimento || null, documento: (f.documento || "").trim() || null,
      telefone: telefone || null, mora_no_imovel: !!f.mora_no_imovel, acesso_livre: !!f.acesso_livre, observacoes: (f.observacoes || "").trim() || null,
    };
    linha.foto_url = foto ? await backend.enviarArquivoPrivado(foto, usuario.id, "rostos") : dep.foto_url || null;
    linha.facial_autorizado = !!f.facial_autorizado && !!linha.foto_url;
    if (dep.id) await backend.atualizar("dependentes", dep.id, linha);
    else await backend.inserir("dependentes", { ...linha, condominio_id: condo.id });
    if (foto && dep.foto_url) await backend.apagarArquivoPrivado?.(dep.foto_url);
    aoSalvar();
  }, dep.id ? "Dependente atualizado." : "Dependente cadastrado.");

  return (
    <Modal titulo={dep.id ? `Editar ${dep.nome}` : "Novo dependente"} aberto aoFechar={aoFechar}
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao carregando={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <Campo rotulo="Nome completo"><input value={f.nome} onChange={set("nome")} autoFocus placeholder="Ex.: Pedro Lima" /></Campo>
      <div className="linha">
        <Campo rotulo="Parentesco">
          <select value={f.parentesco} onChange={set("parentesco")}>{Object.entries(PARENTESCOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Campo>
        <Campo rotulo="Nascimento (opcional)"><input type="date" value={f.nascimento || ""} onChange={set("nascimento")} /></Campo>
      </div>
      <div className="linha">
        <Campo rotulo="Documento (opcional)" dica="RG ou CPF, para a portaria conferir."><input value={f.documento || ""} onChange={set("documento")} placeholder="RG ou CPF" /></Campo>
        <Campo rotulo="Telefone (opcional)"><input type="tel" value={f.telefone} onChange={set("telefone")} placeholder="(11) 99999-9999" /></Campo>
      </div>
      <label className="check"><input type="checkbox" checked={!!f.mora_no_imovel} onChange={set("mora_no_imovel")} /> Mora na unidade</label>
      <label className="check"><input type="checkbox" checked={!!f.acesso_livre} onChange={set("acesso_livre")} /> A portaria pode liberar a entrada sem me avisar</label>
      <Campo rotulo="Foto (opcional)">
        <CamposFoto fotoAtual={dep.foto_url} novaFoto={foto} setNovaFoto={setFoto} nome={f.nome} autorizado={!!f.facial_autorizado}
          setAutorizado={(v) => setF({ ...f, facial_autorizado: v })} menor={i != null && i < 18} />
      </Campo>
      <Campo rotulo="Observações importantes (opcional)" dica="Ex.: alergia, necessidade especial, horário da funcionária, quem pode buscar a criança.">
        <textarea rows={2} value={f.observacoes || ""} onChange={set("observacoes")} />
      </Campo>
    </Modal>
  );
}
