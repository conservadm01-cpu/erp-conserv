import React from "react";
import { AlertTriangle, Clock, Hourglass, PhoneCall, TrendingDown, UserPlus } from "lucide-react";
import { diasAte, ETAPAS_LEAD, STATUS_ASSINATURA, fmtData, fmtMoeda, fmtRelativo } from "../../lib/util.js";
import { Cabecalho, Selo, Vazio } from "../../components/ui.jsx";

export default function Painel({ dados, ir }) {
  const { clientes, planos, faturas, leads } = dados;
  const hoje = new Date().toISOString().slice(0, 10);
  const mesAtual = hoje.slice(0, 7);

  const pagantes = clientes.filter((c) => ["ativa", "inadimplente"].includes(c.status));
  const mrr = pagantes.reduce((s, c) => s + c.mrr, 0);
  const emTeste = clientes.filter((c) => c.status === "teste");
  const expirados = clientes.filter((c) => c.status === "teste_expirado");
  const inadimplentes = clientes.filter((c) => c.status === "inadimplente");
  const cancelados30 = clientes.filter((c) => c.status === "cancelada" && c.assinatura?.cancelado_em && diasAte(c.assinatura.cancelado_em) > -30);
  const churn = pagantes.length + cancelados30.length ? (cancelados30.length / (pagantes.length + cancelados30.length)) * 100 : 0;

  const doMes = faturas.filter((f) => f.competencia.slice(0, 7) === mesAtual);
  const recebido = doMes.filter((f) => f.status === "paga").reduce((s, f) => s + Number(f.valor), 0);
  const aReceber = doMes.filter((f) => f.status === "aberta").reduce((s, f) => s + Number(f.valor), 0);
  const vencido = faturas.filter((f) => f.status === "vencida").reduce((s, f) => s + Number(f.valor), 0);

  const abertos = leads.filter((l) => !["fechado", "perdido"].includes(l.etapa));
  const pipeline = abertos.reduce((s, l) => s + Number(l.valor_estimado || 0), 0);
  const ganhos = leads.filter((l) => l.etapa === "fechado").length;
  const perdidos = leads.filter((l) => l.etapa === "perdido").length;
  const conversao = ganhos + perdidos ? (ganhos / (ganhos + perdidos)) * 100 : 0;
  const unidades = clientes.reduce((s, c) => s + (c.metricas.unidades || 0), 0);
  const usuarios = clientes.reduce((s, c) => s + (c.metricas.membros_ativos || 0), 0);

  // Lista de tarefas do dia para quem vende e dá suporte.
  const acoes = [
    ...emTeste.filter((c) => diasAte(c.assinatura.teste_ate) <= 3).map((c) => ({ id: "t" + c.id, icone: Hourglass, texto: `Teste de ${c.nome} termina em ${Math.max(0, diasAte(c.assinatura.teste_ate))} dia(s) — ligar para converter`, ir: "clientes" })),
    ...expirados.map((c) => ({ id: "e" + c.id, icone: Clock, texto: `Teste de ${c.nome} expirou — oferecer desconto para fechar`, ir: "clientes" })),
    ...inadimplentes.map((c) => ({ id: "i" + c.id, icone: AlertTriangle, texto: `${c.nome} está inadimplente — cobrar`, ir: "financeiro" })),
    ...abertos.filter((l) => l.proximo_contato && l.proximo_contato <= hoje).map((l) => ({ id: "l" + l.id, icone: PhoneCall, texto: `Retornar para ${l.nome_condominio} (${ETAPAS_LEAD[l.etapa]})`, ir: "vendas" })),
    ...clientes.filter((c) => c.metricas.pendentes > 0 && ["ativa", "teste"].includes(c.status)).map((c) => ({ id: "p" + c.id, icone: UserPlus, texto: `${c.nome} tem ${c.metricas.pendentes} cadastro(s) esperando aprovação do síndico`, ir: "clientes" })),
    ...pagantes.filter((c) => !c.metricas.ultima_atividade || diasAte(c.metricas.ultima_atividade) < -14).map((c) => ({ id: "r" + c.id, icone: TrendingDown, texto: `${c.nome} sem uso há mais de 14 dias — risco de cancelamento`, ir: "clientes" })),
  ];

  const porPlano = planos.map((p) => {
    const cs = pagantes.filter((c) => c.assinatura.plano_id === p.id);
    return { ...p, clientes: cs.length, mrr: cs.reduce((s, c) => s + c.mrr, 0) };
  });

  return (
    <div className="pagina">
      <Cabecalho titulo="Painel da plataforma" sub={`Visão geral do negócio · ${fmtData(new Date())}`} />
      <div className="grade-kpi kpi-admin">
        <div className="kpi"><span>Receita recorrente (MRR)</span><strong>{fmtMoeda(mrr)}</strong><small>{fmtMoeda(mrr * 12)} por ano</small></div>
        <div className="kpi"><span>Clientes pagantes</span><strong>{pagantes.length}</strong><small>ticket médio {fmtMoeda(pagantes.length ? mrr / pagantes.length : 0)}</small></div>
        <div className="kpi"><span>Em teste grátis</span><strong>{emTeste.length}</strong><small>{expirados.length} teste(s) expirado(s)</small></div>
        <div className="kpi"><span>Recebido no mês</span><strong>{fmtMoeda(recebido)}</strong><small>a receber {fmtMoeda(aReceber)}</small></div>
        <div className="kpi alerta-kpi"><span>Em atraso</span><strong>{fmtMoeda(vencido)}</strong><small>{inadimplentes.length} inadimplente(s)</small></div>
        <div className="kpi"><span>Cancelamento (30 dias)</span><strong>{churn.toFixed(1)}%</strong><small>{cancelados30.length} cancelado(s)</small></div>
        <div className="kpi"><span>Funil de vendas</span><strong>{fmtMoeda(pipeline)}</strong><small>{abertos.length} oportunidades · conversão {conversao.toFixed(0)}%</small></div>
        <div className="kpi"><span>Alcance</span><strong>{unidades.toLocaleString("pt-BR")}</strong><small>unidades · {usuarios} usuários ativos</small></div>
      </div>

      <div className="grade-2">
        <section className="cartao">
          <h2>O que fazer hoje</h2>
          {acoes.length === 0 ? <Vazio titulo="Tudo em dia" /> : (
            <ul className="lista-acoes">
              {acoes.map((a) => (
                <li key={a.id} onClick={() => ir(a.ir)}><a.icone size={16} /> <span>{a.texto}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="cartao">
          <h2>Receita por plano</h2>
          <table className="tabela">
            <thead><tr><th>Plano</th><th>Preço</th><th>Clientes</th><th>MRR</th><th>% da receita</th></tr></thead>
            <tbody>
              {porPlano.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.nome}</strong></td><td>{fmtMoeda(p.preco_mensal)}</td><td>{p.clientes}</td><td>{fmtMoeda(p.mrr)}</td>
                  <td>{mrr ? ((p.mrr / mrr) * 100).toFixed(0) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2 className="mt">Funil por etapa</h2>
          <table className="tabela">
            <tbody>
              {Object.entries(ETAPAS_LEAD).map(([k, v]) => {
                const ls = leads.filter((l) => l.etapa === k);
                return <tr key={k}><td>{v}</td><td>{ls.length}</td><td>{fmtMoeda(ls.reduce((s, l) => s + Number(l.valor_estimado || 0), 0))}</td></tr>;
              })}
            </tbody>
          </table>
        </section>
      </div>

      <section className="cartao">
        <div className="cartao-topo"><h2>Clientes mais recentes</h2><button className="link" onClick={() => ir("clientes")}>Ver todos</button></div>
        <table className="tabela">
          <thead><tr><th>Condomínio</th><th>Plano</th><th>Situação</th><th>Unidades</th><th>Última atividade</th></tr></thead>
          <tbody>
            {[...clientes].sort((a, b) => (b.assinatura?.criado_em || "").localeCompare(a.assinatura?.criado_em || "")).slice(0, 6).map((c) => (
              <tr key={c.id}>
                <td>{c.nome}</td><td>{c.plano?.nome || "—"}</td><td><SeloStatus status={c.status} /></td>
                <td>{c.metricas.unidades ?? 0}{c.plano?.limite_unidades ? ` / ${c.plano.limite_unidades}` : ""}</td>
                <td>{c.metricas.ultima_atividade ? fmtRelativo(c.metricas.ultima_atividade) : "sem uso"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export const SeloStatus = ({ status }) => {
  const [cor, nome] = STATUS_ASSINATURA[status] || ["cinza", status];
  return <Selo cor={cor}>{nome}</Selo>;
};
