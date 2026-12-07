import React, { useMemo, useState } from "react";
import { Search, ShieldCheck, HeartPulse, Phone, Download, Check, ScanFace, Users, Trash2 } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { fmtWhatsapp, PAPEIS } from "../lib/util.js";
import { Abas, Botao, Cabecalho, Selo, Vazio, useAcao, useAviso } from "../components/ui.jsx";
import { FotoPessoa, idade, PARENTESCOS, SeloFacial } from "../components/Dependentes.jsx";

const unidadeDe = (m) => [m.bloco, m.unidade].filter(Boolean).join("-");

// Tela da equipe (gestão e portaria): quem mora em cada unidade, com fotos,
// e a fila do reconhecimento facial.
export default function Moradores() {
  const { condo, membros } = useApp();
  const [aba, setAba] = useState("consulta");
  const [deps, , recarregarD] = useLista("dependentes", { where: [["condominio_id", "eq", condo.id]], order: ["criado_em", "asc"] });
  const [ids, , recarregarI] = useLista("identificacao_titular", { where: [["condominio_id", "eq", condo.id]] });
  const [remocoes, , recarregarR] = useLista("facial_remocoes", { where: [["condominio_id", "eq", condo.id], ["resolvido_em", "is", null]], order: ["criado_em", "asc"] });
  const recarregar = () => { recarregarD(); recarregarI(); recarregarR(); };
  const fila = deps.filter((d) => ["pendente", "remover"].includes(d.facial_status)).length
    + ids.filter((t) => ["pendente", "remover"].includes(t.facial_status)).length + remocoes.length;

  const moradores = membros.filter((m) => m.status === "ativo" && m.unidade);
  return (
    <div className="pagina pagina-larga">
      <Cabecalho titulo="Consulta de moradores" sub="Quem mora em cada unidade e quem pode entrar. Uso exclusivo da gestão e da portaria." />
      <Abas abas={[["consulta", "Consulta"], ["facial", "Reconhecimento facial", fila]]} ativa={aba} aoMudar={setAba} />
      {aba === "consulta"
        ? <Consulta moradores={moradores} deps={deps} ids={ids} />
        : <Facial moradores={moradores} deps={deps} ids={ids} remocoes={remocoes} recarregar={recarregar} />}
    </div>
  );
}

function Consulta({ moradores, deps, ids }) {
  const { nome } = useApp();
  const [busca, setBusca] = useState("");
  const unidades = useMemo(() => {
    const porUnidade = new Map();
    for (const m of moradores) {
      const u = unidadeDe(m);
      if (!porUnidade.has(u)) porUnidade.set(u, []);
      porUnidade.get(u).push(m);
    }
    const t = busca.trim().toLowerCase();
    return [...porUnidade.entries()]
      .map(([u, ms]) => ({ u, ms, deps: deps.filter((d) => ms.some((m) => m.user_id === d.user_id)) }))
      .filter(({ u, ms, deps: ds }) => !t || u.toLowerCase().includes(t) || ms.some((m) => nome(m.user_id).toLowerCase().includes(t)) || ds.some((d) => d.nome.toLowerCase().includes(t)))
      .sort((a, b) => a.u.localeCompare(b.u, "pt-BR", { numeric: true }));
  }, [moradores, deps, busca, nome]);

  return (
    <>
      <div className="busca-grande">
        <Search size={18} />
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por unidade (ex.: A-202) ou nome…" autoFocus />
      </div>
      {unidades.length === 0 ? <Vazio icone={Users} titulo="Ninguém encontrado" /> : (
        <div className="mor-grade">
          {unidades.map(({ u, ms, deps: ds }) => (
            <section key={u} className="cartao mor-unidade">
              <h2>Unidade {u}</h2>
              <ul>
                {ms.map((m) => {
                  const ident = ids.find((t) => t.user_id === m.user_id);
                  return (
                    <li key={m.id}>
                      <FotoPessoa arquivo={ident?.foto_url} nome={nome(m.user_id)} tamanho={56} />
                      <div className="dep-info">
                        <strong>{nome(m.user_id)}</strong>
                        <span className="sub">{PAPEIS[m.papel]} · titular</span>
                        <div className="dep-selos"><Selo cor="verde"><ShieldCheck size={11} /> Morador</Selo><SeloFacial status={ident?.facial_status} /></div>
                      </div>
                    </li>
                  );
                })}
                {ds.map((d) => {
                  const i = idade(d.nascimento);
                  return (
                    <li key={d.id}>
                      <FotoPessoa arquivo={d.foto_url} nome={d.nome} tamanho={56} />
                      <div className="dep-info">
                        <strong>{d.nome}</strong>
                        <span className="sub">{PARENTESCOS[d.parentesco]}{i != null ? ` · ${i} anos` : ""} · de {nome(d.user_id).split(" ")[0]}{d.documento ? ` · ${d.documento}` : ""}</span>
                        <div className="dep-selos">
                          {d.acesso_livre ? <Selo cor="verde"><ShieldCheck size={11} /> Entrada liberada</Selo> : <Selo cor="amarelo">Avisar o morador antes</Selo>}
                          {!d.mora_no_imovel && <Selo>Não mora aqui</Selo>}
                          {d.telefone && <Selo><Phone size={11} /> {fmtWhatsapp(d.telefone)}</Selo>}
                          <SeloFacial status={d.facial_status} />
                        </div>
                        {d.observacoes && <span className="dep-obs"><HeartPulse size={13} /> {d.observacoes}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function Facial({ moradores, deps, ids, remocoes, recarregar }) {
  const { nome } = useApp();
  const [rodar] = useAcao();
  const avisar = useAviso();
  const unidadeDoTitular = (uid) => unidadeDe(moradores.find((m) => m.user_id === uid) || {});
  const pessoas = [
    ...ids.filter((t) => t.facial_status !== "nao").map((t) => ({ tipo: "titular", id: t.id, nome: nome(t.user_id), foto: t.foto_url, status: t.facial_status, quando: t.facial_autorizado_em, unidade: unidadeDoTitular(t.user_id), rel: "Titular" })),
    ...deps.filter((d) => d.facial_status !== "nao").map((d) => ({ tipo: "dependente", id: d.id, nome: d.nome, foto: d.foto_url, status: d.facial_status, quando: d.facial_autorizado_em, unidade: unidadeDoTitular(d.user_id), rel: PARENTESCOS[d.parentesco] })),
  ];
  const ordem = { remover: 0, pendente: 1, cadastrado: 2 };
  pessoas.sort((a, b) => ordem[a.status] - ordem[b.status] || a.unidade.localeCompare(b.unidade, "pt-BR", { numeric: true }));

  const marcar = (p, status, msg) => rodar(async () => { await backend.rpc("marcar_facial", { p_tipo: p.tipo, p_id: p.id, p_status: status }); recarregar(); }, msg);
  const resolverRemocao = (r) => rodar(async () => { await backend.atualizar("facial_remocoes", r.id, { resolvido_em: new Date().toISOString() }); recarregar(); }, "Remoção confirmada.");
  const baixar = async (p) => {
    try {
      const url = await backend.urlArquivo(p.foto);
      const blob = await (await fetch(url)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${p.unidade || "sem-unidade"} - ${p.nome}.${blob.type.includes("svg") ? "svg" : blob.type.includes("png") ? "png" : "jpg"}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { avisar(e); }
  };
  const n = (s) => pessoas.filter((p) => p.status === s).length;

  return (
    <>
      <div className="grade-kpi">
        <div className="kpi"><ScanFace size={20} /><strong>{n("pendente")}</strong><span>para cadastrar no equipamento</span></div>
        <div className={`kpi ${n("remover") + remocoes.length ? "kpi-alerta" : ""}`}><Trash2 size={20} /><strong>{n("remover") + remocoes.length}</strong><span>para remover do equipamento</span></div>
        <div className="kpi"><Check size={20} /><strong>{n("cadastrado")}</strong><span>com reconhecimento ativo</span></div>
      </div>
      <div className="alerta alerta-info">
        <ScanFace size={16} />
        <span>Só aparecem aqui as pessoas que <strong>autorizaram</strong> o uso da foto. Baixe a foto, cadastre no equipamento de reconhecimento facial da portaria e toque em “Já cadastrei”. Quando alguém retira a autorização ou sai do app, aparece em “Remover”.</span>
      </div>

      {remocoes.map((r) => (
        <div key={r.id} className="cartao fac-linha remover">
          <span className="fac-x" aria-hidden>🗑️</span>
          <div className="dep-info"><strong>{r.nome}</strong><span className="sub">{r.unidade ? `Unidade ${r.unidade} · ` : ""}saiu do app: apague do equipamento</span></div>
          <Botao icone={Check} onClick={() => resolverRemocao(r)}>Já removi</Botao>
        </div>
      ))}

      {pessoas.length === 0 && remocoes.length === 0 ? (
        <Vazio icone={ScanFace} titulo="Ninguém autorizou o reconhecimento facial ainda">Os moradores autorizam no Meu perfil, ao cadastrar a própria foto ou a dos dependentes.</Vazio>
      ) : pessoas.map((p) => (
        <div key={`${p.tipo}-${p.id}`} className={`cartao fac-linha ${p.status}`}>
          <FotoPessoa arquivo={p.foto} nome={p.nome} tamanho={64} />
          <div className="dep-info">
            <strong>{p.nome}</strong>
            <span className="sub">{p.unidade ? `Unidade ${p.unidade} · ` : ""}{p.rel}{p.quando ? ` · autorizado em ${new Date(p.quando).toLocaleDateString("pt-BR")}` : ""}</span>
            <div className="dep-selos"><SeloFacial status={p.status} /></div>
          </div>
          <div className="pasta-acoes" style={{ gridColumn: "auto", marginTop: 0 }}>
            {p.status !== "remover" && p.foto && <Botao variante="secundario" icone={Download} onClick={() => baixar(p)}>Baixar foto</Botao>}
            {p.status === "pendente" && <Botao icone={Check} onClick={() => marcar(p, "cadastrado", "Marcado como cadastrado no equipamento.")}>Já cadastrei</Botao>}
            {p.status === "remover" && <Botao icone={Check} onClick={() => marcar(p, "nao", "Remoção confirmada.")}>Já removi</Botao>}
            {p.status === "cadastrado" && <Botao variante="fantasma" onClick={() => marcar(p, "pendente", "Voltou para a fila de cadastro.")}>Cadastrar de novo</Botao>}
          </div>
        </div>
      ))}
    </>
  );
}
