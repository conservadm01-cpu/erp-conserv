import { useCallback, useEffect, useState } from "react";
import { backend } from "../../lib/backend.js";
import { statusReal } from "../../lib/util.js";

// Receita mensal recorrente de uma assinatura (anual = 10 mensalidades / 12 meses).
export const mrrDe = (a) => (["ativa", "inadimplente"].includes(a.status) ? (a.ciclo === "anual" ? (a.valor_mensal * 10) / 12 : Number(a.valor_mensal)) : 0);

// Carrega tudo o que o painel da plataforma usa e junta por condomínio.
export function useDadosPlataforma() {
  const [d, setD] = useState(null);
  const carregar = useCallback(async () => {
    const [condominios, assinaturas, planos, metricas, faturas, leads, administradoras] = await Promise.all([
      backend.listar("condominios", { order: ["nome", "asc"] }),
      backend.listar("assinaturas"),
      backend.listar("planos", { order: ["ordem", "asc"] }),
      backend.rpc("admin_metricas", {}),
      backend.listar("faturas", { order: ["vencimento", "desc"] }),
      backend.listar("leads", { order: ["atualizado_em", "desc"] }),
      backend.listar("administradoras").catch(() => []),
    ]);
    const clientes = condominios.map((c) => {
      const a = assinaturas.find((x) => x.condominio_id === c.id) || null;
      return { ...c, assinatura: a, status: statusReal(a), plano: planos.find((p) => p.id === a?.plano_id), metricas: metricas.find((m) => m.condominio_id === c.id) || {}, mrr: a ? mrrDe(a) : 0, administradora: administradoras.find((x) => x.id === c.administradora_id) || null };
    });
    setD({ clientes, planos, faturas, leads });
  }, []);
  useEffect(() => {
    carregar().catch((e) => console.error(e));
  }, [carregar]);
  return [d, carregar];
}
