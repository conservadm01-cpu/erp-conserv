// MODO DEMONSTRAÇÃO — tudo fica salvo só neste navegador (localStorage).
// Serve para conhecer o app sem configurar o Supabase. NÃO use com dados
// reais: aqui não existe segurança de verdade (as senhas de teste ficam
// no próprio navegador). Em produção, o backend Supabase é usado.

import { armazenamento } from "./armazenamento.js";
import { MODELOS_ROTINA, ocorreEm, somarDias } from "./rotinas.js";
import { dataISO } from "./util.js";

const CHAVE = "condominio-facil-demo-v6";
const uid = () => crypto.randomUUID();
const agora = () => new Date().toISOString();
const emDias = (d, h = 0, m = 0) => {
  const x = new Date();
  x.setDate(x.getDate() + d);
  x.setHours(h, m, 0, 0);
  return x.toISOString();
};

function semear() {
  const C = uid();
  const U = { sindico: uid(), morador: uid(), moradora2: uid(), porteiro: uid(), prestador: uid(), zelador: uid(), adm: uid() };
  const A = { salao: uid(), churras: uid(), piscina: uid(), quadra: uid() };
  const geral = uid();
  const dm = uid();
  const P = { eletricista: uid(), diarista: uid(), encanador: uid() };
  const serie = uid();

  const perfis = [
    { id: U.sindico, nome: "Ana Souza (Síndica)", tipo: "pessoa" },
    { id: U.morador, nome: "Bruno Lima", tipo: "pessoa" },
    { id: U.moradora2, nome: "Carla Mendes", tipo: "pessoa" },
    { id: U.porteiro, nome: "José (Portaria)", tipo: "pessoa" },
    { id: U.prestador, nome: "Diego Eletricista", tipo: "prestador" },
    { id: U.zelador, nome: "Antônio Ferreira (Zelador)", tipo: "pessoa" },
    { id: U.adm, nome: "Roberta Lima (Administradora)", tipo: "pessoa" },
  ];
  const privados = [
    { id: U.sindico, email: "sindico@demo.com", whatsapp: "5511999990001", whatsapp_optin: true },
    { id: U.morador, email: "morador@demo.com", whatsapp: "5511999990002", whatsapp_optin: true },
    { id: U.moradora2, email: "carla@demo.com", whatsapp: "5511999990003", whatsapp_optin: false },
    { id: U.porteiro, email: "porteiro@demo.com", whatsapp: "5511999990004", whatsapp_optin: true },
    { id: U.prestador, email: "prestador@demo.com", whatsapp: "5511999990005", whatsapp_optin: true },
    { id: U.zelador, email: "zelador@demo.com", whatsapp: "5511999990007", whatsapp_optin: true },
    { id: U.adm, email: "administradora@demo.com", whatsapp: "5511999990008", whatsapp_optin: true },
  ];
  const usuarios = privados.map((p) => ({ id: p.id, email: p.email, senha: "demo1234" }));
  usuarios.push({ id: uid(), email: "novo@demo.com", senha: "demo1234", semPerfil: true });
  const ADMIN = uid();
  perfis.push({ id: ADMIN, nome: "Você (dono do app)", tipo: "pessoa" });
  privados.push({ id: ADMIN, email: "admin@demo.com", whatsapp: "5511900000000", whatsapp_optin: false });
  usuarios.push({ id: ADMIN, email: "admin@demo.com", senha: "demo1234" });

  const m = (user_id, papel, bloco, unidade, status = "ativo") => ({
    id: uid(), condominio_id: C, user_id, papel, bloco, unidade, status, criado_em: agora(),
  });

  const pendente = uid();
  perfis.push({ id: pendente, nome: "Eduardo Ramos", tipo: "pessoa" });
  privados.push({ id: pendente, email: "eduardo@demo.com", whatsapp: "5511999990006", whatsapp_optin: true });

  const servicosRecorrentes = [0, 7, 14, 21, 28, 35].map((d) => ({
    id: uid(), condominio_id: C, area_id: A.piscina, serie_id: serie, titulo: "Limpeza e tratamento da piscina",
    tipo: "limpeza", inicio: emDias(d + 1, 7), fim: emDias(d + 1, 10), recorrencia: "semanal",
    responsavel: "Equipe de limpeza", bloqueia_area: true, status: d === 0 ? "agendado" : "agendado",
    criado_por: U.sindico, criado_em: agora(),
  }));

  // ---- Plataforma (venda para vários condomínios) ----
  const mes = (n, dia = 1) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(dia); return d.toISOString().slice(0, 10); };
  const outros = [
    { nome: "Edifício Aurora", endereco: "Av. Paulista, 900 — São Paulo/SP", plano: "premium", status: "ativa", valor: 549, origem: "indicação", resp: "Marcos Prado (síndico profissional)", desde: -8 },
    { nome: "Condomínio Vila Verde", endereco: "Rua das Acácias, 45 — Campinas/SP", plano: "essencial", status: "inadimplente", valor: 149, origem: "site", resp: "Lúcia Ferraz", desde: -5 },
    { nome: "Residencial Bela Vista", endereco: "Rua Ipê, 300 — Santo André/SP", plano: "profissional", status: "teste", valor: 299, teste: 5, origem: "site", resp: "Ricardo Alves", desde: 0 },
    { nome: "Edifício Solar", endereco: "Rua do Sol, 12 — Guarulhos/SP", plano: "essencial", status: "teste", valor: 149, teste: -3, origem: "Instagram", resp: "Patrícia Gomes", desde: 0 },
    { nome: "Parque das Águas", endereco: "Estrada do Lago, 1500 — Jundiaí/SP", plano: "profissional", status: "ativa", valor: 269, origem: "administradora parceira", resp: "Adm. Lima & Cia", desde: -3 },
    { nome: "Torre Norte", endereco: "Rua Norte, 77 — Osasco/SP", plano: "essencial", status: "cancelada", valor: 149, origem: "site", resp: "João Batista", desde: -6 },
  ].map((o) => ({ ...o, id: uid(), codigo: Math.random().toString(36).slice(2, 10).toUpperCase() }));
  const assinaturas = [
    { condominio_id: C, plano_id: "profissional", status: "ativa", teste_ate: null, valor_mensal: 299, ciclo: "mensal", dia_vencimento: 10, responsavel_nome: "Ana Souza", responsavel_email: "sindico@demo.com", responsavel_telefone: "5511999990001", documento: "12.345.678/0001-90", origem: "cadastro no app", observacoes: "Cliente desde o lançamento.", criado_em: mes(-4, 3), atualizado_em: agora(), cancelado_em: null },
    ...outros.map((o) => ({
      condominio_id: o.id, plano_id: o.plano, status: o.status, teste_ate: o.teste != null ? emDias(o.teste) : null, valor_mensal: o.valor, ciclo: "mensal", dia_vencimento: 10,
      responsavel_nome: o.resp, responsavel_email: null, responsavel_telefone: null, documento: null, origem: o.origem, observacoes: null,
      criado_em: o.teste != null ? emDias(o.teste - 14) : mes(o.desde, 5), atualizado_em: agora(), cancelado_em: o.status === "cancelada" ? emDias(-20) : null,
    })),
  ];
  const faturas = [];
  for (const a of assinaturas.filter((x) => ["ativa", "inadimplente", "cancelada"].includes(x.status))) {
    for (const n of [-3, -2, -1, 0]) {
      if (a.status === "cancelada" && n > -2) continue;
      if (new Date(a.criado_em) > new Date(mes(n, 28))) continue;
      const venc = mes(n, 10);
      const vencida = new Date(venc) < new Date();
      const status = a.status === "inadimplente" && n >= -1 ? (vencida ? "vencida" : "aberta") : n === 0 && !vencida ? "aberta" : "paga";
      faturas.push({ id: uid(), condominio_id: a.condominio_id, competencia: mes(n), valor: a.valor_mensal, vencimento: venc, status, pago_em: status === "paga" ? new Date(venc).toISOString() : null, forma_pagamento: status === "paga" ? "PIX" : null, link_pagamento: null, observacao: null, criado_em: mes(n) });
    }
  }
  const lead = (nome_condominio, contato_nome, cargo, cidade, unidades, origem, etapa, plano_interesse, dias, obs) => ({
    id: uid(), nome_condominio, contato_nome, cargo, telefone: "55119" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0"), email: null, cidade, unidades, origem, etapa, plano_interesse,
    valor_estimado: { essencial: 149, profissional: 299, premium: 549 }[plano_interesse], proximo_contato: etapa === "fechado" || etapa === "perdido" ? null : mes(0, Math.min(28, new Date().getDate() + dias)),
    motivo_perda: etapa === "perdido" ? "Preço — ficou com planilha" : null, observacoes: obs, responsavel_id: ADMIN, condominio_id: null, criado_em: emDias(-dias * 2), atualizado_em: emDias(-dias),
  });
  const leads = [
    lead("Residencial Primavera", "Sônia Reis", "síndica", "São Paulo", 120, "site", "novo", "profissional", 1, "Pediu demonstração pelo site."),
    lead("Edifício Mirante", "Paulo César", "síndico", "Santos", 48, "indicação", "contato", "essencial", 2, "Indicado pela síndica do Aurora."),
    lead("Condomínio Jardins", "Adm. Horizonte", "administradora", "São Paulo", 260, "administradora", "demonstracao", "premium", 3, "Administradora com 30 condomínios — potencial parceria."),
    lead("Villa Toscana", "Helena Dias", "conselheira", "Sorocaba", 90, "Instagram", "proposta", "profissional", 4, "Proposta enviada com 10% desconto no anual."),
    lead("Edifício Copacabana", "Rui Nogueira", "síndico", "Campinas", 36, "site", "perdido", "essencial", 6, null),
    lead("Parque das Águas", "Adm. Lima & Cia", "administradora", "Jundiaí", 180, "administradora parceira", "fechado", "profissional", 30, "Fechado com 10% de desconto de parceiro."),
  ];

  // ---- Equipe do condomínio, rotinas e execuções ----
  const hojeD = dataISO(new Date());
  const K = { porteiro: uid(), zelador: uid(), faxineira: uid(), jardineiro: uid(), vigia: uid() };
  const colaboradores = [
    { id: K.porteiro, condominio_id: C, nome: "José Santos", funcao: "porteiro", vinculo: "proprio", empresa: null, telefone: "5511999990004", turno: "Diurno 12x36", dias_semana: [0, 1, 2, 3, 4, 5, 6], hora_inicio: "06:00", hora_fim: "18:00", user_id: U.porteiro, ativo: true, observacoes: null, criado_em: emDias(-90) },
    { id: K.zelador, condominio_id: C, nome: "Antônio Ferreira", funcao: "zelador", vinculo: "proprio", empresa: null, telefone: "5511999990007", turno: "Comercial", dias_semana: [1, 2, 3, 4, 5, 6], hora_inicio: "07:00", hora_fim: "16:00", user_id: U.zelador, ativo: true, observacoes: "Curso de NR-10 e NR-35.", criado_em: emDias(-90) },
    { id: K.faxineira, condominio_id: C, nome: "Maria das Graças", funcao: "faxineiro", vinculo: "proprio", empresa: null, telefone: "5511988880001", turno: "Manhã e tarde", dias_semana: [1, 2, 3, 4, 5], hora_inicio: "07:00", hora_fim: "16:00", user_id: null, ativo: true, observacoes: null, criado_em: emDias(-90) },
    { id: K.jardineiro, condominio_id: C, nome: "Paulo Verde", funcao: "jardineiro", vinculo: "terceirizado", empresa: "Jardins & Cia", telefone: "5511988880002", turno: "Seg, qua e sex", dias_semana: [1, 3, 5], hora_inicio: "07:00", hora_fim: "12:00", user_id: null, ativo: true, observacoes: null, criado_em: emDias(-60) },
    { id: K.vigia, condominio_id: C, nome: "Ronaldo Dias", funcao: "vigia", vinculo: "terceirizado", empresa: "Segurança Alfa", telefone: "5511988880003", turno: "Noturno 12x36", dias_semana: [0, 1, 2, 3, 4, 5, 6], hora_inicio: "18:00", hora_fim: "06:00", user_id: null, ativo: true, observacoes: null, criado_em: emDias(-60) },
  ];
  const funcaoParaColab = { porteiro: K.porteiro, zelador: K.zelador, faxineiro: K.faxineira, jardineiro: K.jardineiro, vigia: K.vigia, manutencao: K.zelador, piscineiro: K.zelador };
  const rotinas = MODELOS_ROTINA.map(({ funcao, ...m }) => ({
    id: uid(), condominio_id: C, descricao: null, dias_semana: [1, 2, 3, 4, 5], dia_mes: null, exige_foto: false, ativa: true,
    inicio: somarDias(hojeD, -40), criado_em: emDias(-40), ...m, colaborador_id: funcaoParaColab[funcao] || null,
  }));
  const tarefas = [
    { id: uid(), condominio_id: C, titulo: "Trocar lâmpada do corredor do 2º andar (bloco A)", descricao: "Aberto pelo morador do 202 em Ocorrências.", local: "Bloco A, 2º andar", colaborador_id: K.zelador, data: hojeD, horario: "09:00", prioridade: "alta", checklist: [], exige_foto: true, ocorrencia_id: null, criado_por: U.sindico, criado_em: emDias(-1) },
    { id: uid(), condominio_id: C, titulo: "Repintar faixas das vagas G1", descricao: "Tinta amarela no depósito.", local: "Garagem G1", colaborador_id: K.zelador, data: somarDias(hojeD, 2), horario: "14:00", prioridade: "normal", checklist: ["Isolar a área", "Pintar", "Avisar a portaria"], exige_foto: false, ocorrencia_id: null, criado_por: U.sindico, criado_em: emDias(-1) },
    { id: uid(), condominio_id: C, titulo: "Desentupir ralo da churrasqueira", descricao: null, local: "Churrasqueira", colaborador_id: K.faxineira, data: somarDias(hojeD, -2), horario: "10:00", prioridade: "normal", checklist: [], exige_foto: false, ocorrencia_id: null, criado_por: U.sindico, criado_em: emDias(-3) },
  ];
  // Histórico dos últimos 31 dias: quase tudo feito, algumas falhas (para o painel de desempenho).
  let semente = 7;
  const sorte = () => ((semente = (semente * 9301 + 49297) % 233280) / 233280);
  const tarefa_execucoes = [];
  const horaAgora = new Date().getHours() * 60 + new Date().getMinutes();
  for (let k = 31; k >= 0; k--) {
    const d = somarDias(hojeD, -k);
    for (const r of rotinas.filter((x) => ocorreEm(x, d))) {
      const [hh, mm] = (r.horario || "08:00").split(":").map(Number);
      if (k === 0 && hh * 60 + mm + (r.duracao_min || 0) > horaAgora) continue; // hoje: só o que já passou
      const x = sorte();
      if (x > 0.93 || (k === 0 && r.titulo.startsWith("Limpeza do hall"))) continue; // ninguém registrou
      const quando = new Date(`${d}T00:00:00`); quando.setHours(hh, mm + (r.duracao_min || 20));
      const naoFeita = x > 0.88;
      tarefa_execucoes.push({
        id: uid(), condominio_id: C, rotina_id: r.id, tarefa_id: null, data: d, status: naoFeita ? "nao_feita" : "feita",
        colaborador_id: r.colaborador_id, feito_por: r.colaborador_id === K.porteiro ? U.porteiro : r.colaborador_id === K.zelador ? U.zelador : U.sindico,
        feito_em: quando.toISOString(), observacao: naoFeita ? "Faltou material; reposição pedida à síndica." : null, foto_url: r.exige_foto && !naoFeita ? "demo-trabalho-1.svg" : null,
        checklist: (r.checklist || []).map((item) => ({ item, ok: !naoFeita })), criado_em: quando.toISOString(),
      });
    }
  }
  tarefa_execucoes.push({ id: uid(), condominio_id: C, rotina_id: null, tarefa_id: tarefas[2].id, data: tarefas[2].data, status: "feita", colaborador_id: K.faxineira, feito_por: U.sindico, feito_em: emDias(-2, 11), observacao: "Resolvido com sonda.", foto_url: null, checklist: [], criado_em: emDias(-2, 11) });

  // ---- Administradora com carteira de condomínios ----
  const ADM = uid();
  const parque = outros.find((o) => o.nome === "Parque das Águas").id;
  const vila = outros.find((o) => o.nome === "Condomínio Vila Verde").id;
  const administradoras = [{ id: ADM, nome: "Lima & Cia Administradora", cnpj: "45.678.901/0001-23", email: "contato@limaecia.com.br", telefone: "1133334444", codigo: "LIMA2026", criado_em: emDias(-200) }];
  const administradora_membros = [{ id: uid(), administradora_id: ADM, user_id: U.adm, papel: "dono", criado_em: emDias(-200) }];
  const carteira = [C, parque, vila];
  const doc = (condominio_id, titulo, categoria, validadeDias, publico = false, observacoes = null) => ({
    id: uid(), condominio_id, titulo, categoria, arquivo_url: null, validade: validadeDias == null ? null : somarDias(hojeD, validadeDias), publico, observacoes, criado_por: U.sindico, criado_em: emDias(-30),
  });
  const documentos = [
    doc(C, "AVCB — Auto de Vistoria do Corpo de Bombeiros", "avcb", 45, false, "Agendar vistoria com 30 dias de antecedência."),
    doc(C, "Apólice de seguro predial", "seguro", 210, false, "Corretora Porto Seguro · apólice 123.456"),
    doc(C, "Contrato de manutenção dos elevadores", "contrato", 300),
    doc(C, "Laudo do SPDA (para-raios)", "laudo", -12, false, "Vencido: pedir novo laudo com ART."),
    doc(C, "Convenção do condomínio", "convencao", null, true),
    doc(C, "Regimento interno", "regimento", null, true),
    doc(C, "Ata da última AGO", "ata", null, true),
    doc(parque, "AVCB", "avcb", 20),
    doc(parque, "Seguro predial", "seguro", 150),
    doc(vila, "Seguro predial", "seguro", -5, false, "Renovação em negociação."),
    doc(vila, "Laudo de inspeção predial", "laudo", 400),
  ];

  return {
    usuarios,
    sessao: null,
    t: {
      condominios: [
        { id: C, nome: "Residencial Jardim das Flores", endereco: "Rua das Palmeiras, 120 — São Paulo/SP", codigo_convite: "FLORES24", administradora_id: ADM, criado_em: mes(-4, 3) },
        ...outros.map((o) => ({ id: o.id, nome: o.nome, endereco: o.endereco, codigo_convite: o.codigo, administradora_id: carteira.includes(o.id) ? ADM : null, criado_em: o.desde ? mes(o.desde, 5) : emDias(-10) })),
      ],
      planos: [
        { id: "essencial", nome: "Essencial", descricao: "Para condomínios pequenos se organizarem: agenda, chat, comunicados, ocorrências e prestadores.", preco_mensal: 149, limite_unidades: 60, limite_cameras: 0, limite_whatsapp_mes: 0, destaque: false, ativo: true, ordem: 1 },
        { id: "profissional", nome: "Profissional", descricao: "O mais escolhido: tudo do Essencial + avisos no WhatsApp e câmeras.", preco_mensal: 299, limite_unidades: 200, limite_cameras: 8, limite_whatsapp_mes: 1000, destaque: true, ativo: true, ordem: 2 },
        { id: "premium", nome: "Premium", descricao: "Para condomínios grandes e síndicos profissionais: limites ampliados e câmeras ilimitadas.", preco_mensal: 549, limite_unidades: 500, limite_cameras: null, limite_whatsapp_mes: 5000, destaque: false, ativo: true, ordem: 3 },
      ],
      assinaturas,
      faturas,
      leads,
      admins_plataforma: [{ id: ADMIN, user_id: ADMIN, papel: "dono", criado_em: agora() }],
      perfis,
      perfis_privados: privados,
      membros: [
        m(U.sindico, "sindico", "A", "101"),
        m(U.morador, "morador", "A", "202"),
        m(U.moradora2, "morador", "B", "304"),
        m(U.porteiro, "porteiro", null, "Portaria"),
        m(pendente, "inquilino", "B", "101", "pendente"),
        m(U.zelador, "funcionario", null, "Zeladoria"),
        ...carteira.map((c) => ({ id: uid(), condominio_id: c, user_id: U.adm, papel: "administradora", bloco: null, unidade: null, status: "ativo", via_administradora: true, criado_em: emDias(-100) })),
      ],
      colaboradores,
      rotinas,
      tarefas,
      tarefa_execucoes,
      administradoras,
      administradora_membros,
      documentos,
      jogo_partidas: [
        { id: uid(), condominio_id: C, user_id: U.moradora2, jogo: "quiz", pontos: 90, acertos: 9, total: 10, criado_em: emDias(-2, 20) },
        { id: uid(), condominio_id: C, user_id: U.moradora2, jogo: "lixo", pontos: 131, acertos: 14, total: 17, criado_em: emDias(-1, 21) },
        { id: uid(), condominio_id: C, user_id: U.sindico, jogo: "conflitos", pontos: 200, acertos: 6, total: 7, criado_em: emDias(-3, 19) },
        { id: uid(), condominio_id: C, user_id: U.porteiro, jogo: "desperdicio", pontos: 175, acertos: 12, total: 14, criado_em: emDias(-1, 14) },
        { id: uid(), condominio_id: C, user_id: U.zelador, jogo: "memoria", pontos: 152, acertos: 8, total: 12, criado_em: emDias(0, 9) },
        { id: uid(), condominio_id: C, user_id: U.moradora2, jogo: "palavra", pontos: 160, acertos: 1, total: 3, criado_em: emDias(-1, 8) },
        { id: uid(), condominio_id: C, user_id: U.moradora2, jogo: "palavra", pontos: 120, acertos: 1, total: 4, criado_em: emDias(-2, 8) },
        { id: uid(), condominio_id: C, user_id: U.sindico, jogo: "portaria", pontos: 185, acertos: 21, total: 21, criado_em: emDias(-1, 22) },
        { id: uid(), condominio_id: C, user_id: U.porteiro, jogo: "apagaluz", pontos: 140, acertos: 30, total: 32, criado_em: emDias(-2, 3) },
      ],
      // Minha pasta (privada) do Bruno: contas da casa e documentos.
      minhas_contas: (() => {
        const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return dataISO(x); };
        const c = (tipo, descricao, valor, venc, pago, extra = {}) => ({ id: uid(), user_id: U.morador, tipo, descricao, valor, vencimento: d(venc), pago_em: pago == null ? null : d(pago), codigo: null, boleto_url: null, comprovante_url: null, recorrente: true, criado_em: emDias(-40), ...extra });
        return [
          c("condominio", "Condomínio Residencial Jardins", 680, 4, null, { codigo: "34191.79001 01043.510047 91020.150008 1 99990000068000" }),
          c("luz", "Enel", 214.37, -6, -8),
          c("agua", "Sabesp", 96.4, -3, null, { codigo: "82640000000-4 96400097001-3 21220241205-1 00000000000-0" }),
          c("internet", "Fibra 500 mega", 119.9, 12, null),
          c("iptu", "IPTU parcela 11/12", 158.2, 2, null, { recorrente: false }),
          c("condominio", "Condomínio Residencial Jardins", 680, -26, -27),
          c("luz", "Enel", 198.12, -36, -37),
        ];
      })(),
      dependentes: [
        { id: uid(), condominio_id: C, user_id: U.morador, nome: "Juliana Lima", parentesco: "conjuge", nascimento: "1990-04-12", documento: "RG 34.567.890-1", telefone: "5511988887777", mora_no_imovel: true, acesso_livre: true, observacoes: null, foto_url: "./demo-rosto-juliana.svg", facial_autorizado: true, facial_autorizado_em: emDias(-100), facial_status: "cadastrado", criado_em: emDias(-120) },
        { id: uid(), condominio_id: C, user_id: U.morador, nome: "Pedro Lima", parentesco: "filho", nascimento: "2018-09-03", documento: null, telefone: null, mora_no_imovel: true, acesso_livre: true, observacoes: "Alergia a amendoim. Só sai do condomínio acompanhado.", foto_url: "./demo-rosto-pedro.svg", facial_autorizado: true, facial_autorizado_em: emDias(-2), facial_status: "pendente", criado_em: emDias(-120) },
        { id: uid(), condominio_id: C, user_id: U.morador, nome: "Marlene (diarista)", parentesco: "empregado", nascimento: null, documento: "RG 12.345.678-9", telefone: "5511977776666", mora_no_imovel: false, acesso_livre: true, observacoes: "Terças e sextas, das 8h às 16h.", criado_em: emDias(-60) },
        { id: uid(), condominio_id: C, user_id: U.moradora2, nome: "Lucas Mendes", parentesco: "filho", nascimento: "2009-01-20", documento: null, telefone: null, mora_no_imovel: true, acesso_livre: true, observacoes: null, criado_em: emDias(-90) },
      ],
      identificacao_titular: [
        { id: uid(), condominio_id: C, user_id: U.morador, foto_url: "./demo-rosto-bruno.svg", facial_autorizado: true, facial_autorizado_em: emDias(-100), facial_status: "cadastrado", atualizado_em: emDias(-100) },
      ],
      facial_remocoes: [
        { id: uid(), condominio_id: C, nome: "Rafael Costa (ex-morador)", unidade: "B-101", criado_em: emDias(-1), resolvido_em: null },
      ],
      meus_compromissos: [
        { id: uid(), user_id: U.morador, titulo: "Técnico da internet", inicio: emDias(2, 9), fim: emDias(2, 11), dia_todo: false, local: "Apto A-202", observacoes: "Protocolo 88123. Deixar liberado na portaria.", lembrete_min: 60, origem: "app", google_event_id: null, pendente_google: true, atualizado_em: emDias(-1), criado_em: emDias(-1) },
        { id: uid(), user_id: U.morador, titulo: "Revisão do aquecedor a gás", inicio: emDias(6, 14), fim: emDias(6, 15), dia_todo: false, local: null, observacoes: null, lembrete_min: 1440, origem: "app", google_event_id: null, pendente_google: true, atualizado_em: emDias(-1), criado_em: emDias(-1) },
      ],
      meus_documentos: [
        { id: uid(), user_id: U.morador, titulo: "Planta do apartamento A-202", categoria: "planta", arquivo_url: "./demo-planta.svg", validade: null, observacoes: "Planta baixa entregue pela construtora (62 m²).", criado_em: emDias(-90) },
        { id: uid(), user_id: U.morador, titulo: "Contrato de compra e venda", categoria: "contrato", arquivo_url: null, validade: null, observacoes: "Original guardado na gaveta do escritório.", criado_em: emDias(-90) },
        { id: uid(), user_id: U.morador, titulo: "Garantia da geladeira", categoria: "garantia", arquivo_url: null, validade: (() => { const x = new Date(); x.setDate(x.getDate() + 20); return dataISO(x); })(), observacoes: "Nota fiscal nº 4521, loja do centro.", criado_em: emDias(-345) },
        { id: uid(), user_id: U.morador, titulo: "Manual do aquecedor a gás", categoria: "manual", arquivo_url: null, validade: null, observacoes: "Manutenção anual recomendada.", criado_em: emDias(-60) },
      ],
      comunicados: [
        { id: uid(), condominio_id: C, autor_id: U.sindico, titulo: "Assembleia Geral Ordinária", corpo: "Convocamos todos os condôminos para a AGO no dia 15, às 19h30, no salão de festas. Pauta: prestação de contas, previsão orçamentária e eleição do conselho.", fixado: true, criado_em: emDias(-2, 10) },
        { id: uid(), condominio_id: C, autor_id: U.sindico, titulo: "Limpeza da caixa d'água", corpo: "Na próxima terça, das 8h às 14h, o abastecimento de água será interrompido para a limpeza semestral das caixas d'água. Reservem água.", fixado: false, criado_em: emDias(-1, 9) },
      ],
      areas: [
        { id: A.salao, condominio_id: C, nome: "Salão de festas", descricao: "Capacidade para 80 pessoas, com cozinha.", regras: "Música até 22h. Entregar limpo.", capacidade: 80, exige_aprovacao: true, antecedencia_min_horas: 48, duracao_max_horas: 8, ativa: true, cor: "#7c3aed" },
        { id: A.churras, condominio_id: C, nome: "Churrasqueira", descricao: "Área gourmet coberta.", regras: "Máximo 20 convidados.", capacidade: 20, exige_aprovacao: false, antecedencia_min_horas: 24, duracao_max_horas: 6, ativa: true, cor: "#ea580c" },
        { id: A.piscina, condominio_id: C, nome: "Piscina", descricao: "Uso livre; reserve só para eventos.", regras: "Proibido vidro.", capacidade: 30, exige_aprovacao: true, antecedencia_min_horas: 24, duracao_max_horas: 4, ativa: true, cor: "#0284c7" },
        { id: A.quadra, condominio_id: C, nome: "Quadra poliesportiva", descricao: "", regras: "Calçado adequado.", capacidade: 14, exige_aprovacao: false, antecedencia_min_horas: 2, duracao_max_horas: 2, ativa: true, cor: "#16a34a" },
      ],
      reservas: [
        { id: uid(), condominio_id: C, area_id: A.churras, user_id: U.morador, inicio: emDias(3, 12), fim: emDias(3, 17), status: "confirmada", observacao: "Aniversário", criado_em: agora() },
        { id: uid(), condominio_id: C, area_id: A.salao, user_id: U.moradora2, inicio: emDias(6, 18), fim: emDias(6, 23), status: "pendente", observacao: "Festa de 15 anos", criado_em: agora() },
        { id: uid(), condominio_id: C, area_id: A.quadra, user_id: U.morador, inicio: emDias(1, 19), fim: emDias(1, 21), status: "confirmada", observacao: "", criado_em: agora() },
      ],
      servicos: [
        ...servicosRecorrentes,
        { id: uid(), condominio_id: C, area_id: null, serie_id: null, titulo: "Manutenção preventiva dos elevadores", tipo: "manutencao", inicio: emDias(2, 9), fim: emDias(2, 12), recorrencia: "mensal", responsavel: "Elevadores Atlas", bloqueia_area: false, status: "agendado", criado_por: U.sindico, criado_em: agora() },
        { id: uid(), condominio_id: parque, area_id: null, serie_id: null, titulo: "Limpeza da caixa d'água", tipo: "limpeza", inicio: emDias(3, 8), fim: emDias(3, 14), recorrencia: "semestral", responsavel: "Hidro Clean", bloqueia_area: false, status: "agendado", criado_por: U.adm, criado_em: agora() },
        { id: uid(), condominio_id: vila, area_id: null, serie_id: null, titulo: "Manutenção do portão da garagem", tipo: "manutencao", inicio: emDias(5, 10), fim: emDias(5, 12), recorrencia: "trimestral", responsavel: "Portões Já", bloqueia_area: false, status: "agendado", criado_por: U.adm, criado_em: agora() },
        { id: uid(), condominio_id: C, area_id: A.salao, serie_id: null, titulo: "Dedetização das áreas comuns", tipo: "dedetizacao", inicio: emDias(9, 8), fim: emDias(9, 12), recorrencia: "nenhuma", responsavel: "DedetizaJá", bloqueia_area: true, status: "agendado", criado_por: U.sindico, criado_em: agora() },
      ],
      conversas: [
        { id: geral, condominio_id: C, tipo: "geral", titulo: "Geral do condomínio", criado_por: U.sindico, criado_em: emDias(-30) },
        { id: dm, condominio_id: C, tipo: "direta", titulo: null, criado_por: U.morador, criado_em: emDias(-1) },
      ],
      conversa_membros: [
        { conversa_id: dm, user_id: U.morador, ultimo_lido_em: emDias(-1, 11) },
        { conversa_id: dm, user_id: U.sindico, ultimo_lido_em: "1970-01-01T00:00:00.000Z" },
      ],
      mensagens: [
        { id: uid(), conversa_id: geral, condominio_id: C, autor_id: U.sindico, texto: "Bom dia, pessoal! Lembrando que a assembleia é dia 15.", origem: "app", notificar_whatsapp: true, criado_em: emDias(-1, 8, 5) },
        { id: uid(), conversa_id: geral, condominio_id: C, autor_id: U.moradora2, texto: "Obrigada pelo aviso, Ana!", origem: "app", notificar_whatsapp: false, criado_em: emDias(-1, 8, 40) },
        { id: uid(), conversa_id: dm, condominio_id: C, autor_id: U.morador, texto: "Oi Ana, a lâmpada do corredor do 2º andar está queimada.", origem: "app", notificar_whatsapp: false, criado_em: emDias(-1, 11, 0) },
        { id: uid(), conversa_id: dm, condominio_id: C, autor_id: U.morador, texto: "Respondi pelo WhatsApp mesmo: já abri uma ocorrência também.", origem: "whatsapp", notificar_whatsapp: false, criado_em: emDias(-1, 11, 3) },
      ],
      whatsapp_envios: [],
      cameras: [
        { id: uid(), condominio_id: C, nome: "Portaria — entrada", local: "Portão principal", tipo: "imagem", url: "demo-portaria.svg", visivel_moradores: true, ativa: true, ordem: 1 },
        { id: uid(), condominio_id: C, nome: "Garagem G1", local: "Subsolo", tipo: "imagem", url: "demo-garagem.svg", visivel_moradores: false, ativa: true, ordem: 2 },
        { id: uid(), condominio_id: C, nome: "Playground", local: "Térreo", tipo: "imagem", url: "demo-camera.svg", visivel_moradores: true, ativa: true, ordem: 3 },
      ],
      prestadores: [
        { id: P.eletricista, user_id: U.prestador, nome: "Diego Eletricista", categoria: "Eletricista", descricao: "Instalações e reparos elétricos residenciais, quadros de luz, chuveiros e iluminação. 12 anos de experiência.", whatsapp: "5511999990005", email: "prestador@demo.com", cidade: "São Paulo", foto_url: null, criado_por: U.prestador, criado_em: emDias(-60) },
        { id: P.diarista, user_id: null, nome: "Marta Faxinas", categoria: "Diarista", descricao: "Faxina completa e passadoria. Indicada por moradores do bloco A.", whatsapp: "5511988887777", email: null, cidade: "São Paulo", foto_url: null, criado_por: U.morador, criado_em: emDias(-20) },
        { id: P.encanador, user_id: null, nome: "Hidro Rápido", categoria: "Encanador", descricao: "Vazamentos, desentupimento e troca de registros.", whatsapp: "5511977776666", email: null, cidade: "São Paulo", foto_url: null, criado_por: U.moradora2, criado_em: emDias(-10) },
      ],
      prestador_trabalhos: [
        { id: uid(), prestador_id: P.eletricista, titulo: "Troca de quadro de distribuição", descricao: "Quadro antigo substituído por disjuntores DIN + DR.", foto_url: "demo-trabalho-1.svg", criado_em: emDias(-15) },
        { id: uid(), prestador_id: P.eletricista, titulo: "Iluminação de sala com LED", descricao: "Perfis de LED embutidos no gesso.", foto_url: "demo-trabalho-2.svg", criado_em: emDias(-5) },
      ],
      prestador_horarios: [
        { id: uid(), prestador_id: P.eletricista, inicio: emDias(2, 8), fim: emDias(2, 12), status: "livre", solicitado_por: null, condominio_id: null, observacao: null },
        { id: uid(), prestador_id: P.eletricista, inicio: emDias(2, 14), fim: emDias(2, 18), status: "livre", solicitado_por: null, condominio_id: null, observacao: null },
        { id: uid(), prestador_id: P.eletricista, inicio: emDias(4, 8), fim: emDias(4, 12), status: "solicitado", solicitado_por: U.moradora2, condominio_id: C, observacao: "Instalar chuveiro novo" },
      ],
      avaliacoes: [
        { id: uid(), prestador_id: P.eletricista, user_id: U.moradora2, condominio_id: C, nota: 5, comentario: "Pontual e caprichoso. Recomendo!", criado_em: emDias(-12) },
        { id: uid(), prestador_id: P.diarista, user_id: U.morador, condominio_id: C, nota: 4, comentario: "Muito boa, só chegou um pouco atrasada.", criado_em: emDias(-8) },
      ],
      ocorrencias: [
        { id: uid(), condominio_id: C, user_id: U.morador, categoria: "manutencao", titulo: "Lâmpada queimada no corredor do 2º andar (bloco A)", descricao: "Está escuro à noite, risco de queda.", foto_url: null, status: "em_andamento", resposta: "Zelador vai trocar amanhã cedo.", criado_em: emDias(-1, 11), atualizado_em: emDias(-1, 15) },
        { id: uid(), condominio_id: C, user_id: U.moradora2, categoria: "barulho", titulo: "Barulho após 22h no apto 405", descricao: "Recorrente nas sextas-feiras.", foto_url: null, status: "aberta", resposta: null, criado_em: emDias(-3, 23), atualizado_em: emDias(-3, 23) },
      ],
    },
  };
}

export function criarBackendDemo() {
  let db = carregar();
  const ouvintes = new Set();
  const authOuvintes = new Set();
  const canal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHAVE) : null;

  function carregar() {
    try {
      const s = JSON.parse(armazenamento.getItem(CHAVE));
      if (s?.t) return s;
    } catch {}
    const novo = semear();
    armazenamento.setItem(CHAVE, JSON.stringify(novo));
    return novo;
  }
  function salvar(tabela) {
    armazenamento.setItem(CHAVE, JSON.stringify(db));
    avisar(tabela);
    canal?.postMessage(tabela);
  }
  function avisar(tabela) {
    for (const o of ouvintes) if (o.tabela === tabela) o.cb("*", null, null);
  }
  canal?.addEventListener("message", (e) => {
    db = carregar();
    avisar(e.data);
  });

  const eu = () => db.sessao;

  // Simulação do Google Agenda: nada sai do navegador.
  function googleAgendaDemo({ acao, tabela, id }) {
    const cons = tab("google_conexoes");
    const minha = () => cons.find((c) => c.user_id === eu());
    const salvarTudo = () => ["google_conexoes", "meus_compromissos", "minhas_contas"].forEach(salvar);
    const sincronizar = () => {
      let enviados = 0;
      for (const t of ["meus_compromissos", "minhas_contas"])
        for (const l of tab(t)) if (l.user_id === eu() && l.pendente_google) { l.google_event_id ||= "demo-" + uid().slice(0, 8); l.pendente_google = false; enviados++; }
      minha().ultimo_sync = agora(); minha().erro = null;
      salvarTudo();
      return { enviados, recebidos: 0 };
    };
    if (acao === "status") { const c = minha(); return { configurado: true, simulado: true, conexao: c ? { email: c.email, ultimo_sync: c.ultimo_sync, erro: null } : null }; }
    if (acao === "iniciar") {
      if (!minha()) {
        const p = tab("perfis").find((x) => x.id === eu());
        const email = (p?.nome || "morador").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*\)/, "").trim().replace(/\s+/g, ".") + "@gmail.com";
        cons.push({ user_id: eu(), email, calendario: "primary", conectado_em: agora(), ultimo_sync: null, erro: null });
        // Compromissos que "já estavam" no Google da pessoa
        const em = (d, h, m = 0) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return x.toISOString(); };
        const g = (titulo, inicio, fim, extra = {}) => tab("meus_compromissos").push({ id: uid(), user_id: eu(), titulo, inicio, fim, dia_todo: false, local: null, observacoes: null, lembrete_min: 30, origem: "google", google_event_id: "demo-" + uid().slice(0, 8), pendente_google: false, atualizado_em: agora(), criado_em: agora(), ...extra });
        g("Dentista: Dra. Paula", em(1, 15), em(1, 16), { local: "Clínica Sorriso, sala 12" });
        g("Reunião de pais na escola", em(3, 19), em(3, 20, 30));
        g("Aniversário da mãe 🎂", em(9, 0), null, { dia_todo: true, lembrete_min: 1440 });
      }
      sincronizar();
      return { url: null, simulado: true };
    }
    if (!minha() && acao !== "apagar") erro("Conecte sua conta Google primeiro.");
    if (acao === "sincronizar") return sincronizar();
    if (acao === "apagar") { db.t[tabela] = tab(tabela).filter((x) => !(x.id === id && x.user_id === eu())); salvar(tabela); return { ok: true }; }
    if (acao === "desconectar") {
      db.t.google_conexoes = cons.filter((c) => c.user_id !== eu());
      db.t.meus_compromissos = tab("meus_compromissos").filter((c) => !(c.user_id === eu() && c.origem === "google"));
      salvarTudo();
      return { ok: true };
    }
    erro("Ação desconhecida");
  }
  const erro = (msg) => {
    throw new Error(msg);
  };
  const tab = (n) => (db.t[n] ||= []);
  // Mesmas regras do gatilho facial_acompanha_autorizacao.
  function regraFacial(novo, antigo) {
    const antes = antigo?.facial_status || "nao";
    novo.facial_status = antes;
    if (novo.facial_autorizado && novo.foto_url) {
      if (!antigo?.facial_autorizado) novo.facial_autorizado_em = agora();
      if (["nao", "remover"].includes(antes) || (antigo && antigo.foto_url !== novo.foto_url)) novo.facial_status = "pendente";
    } else {
      Object.assign(novo, { facial_autorizado: false, facial_autorizado_em: null, facial_status: ["cadastrado", "remover"].includes(antes) ? "remover" : "nao" });
    }
    return novo;
  }
  const membroAtivo = (c, u = eu()) => tab("membros").find((m) => m.condominio_id === c && m.user_id === u && m.status === "ativo");
  const sobrepoe = (a1, a2, b1, b2) => new Date(a1) < new Date(b2) && new Date(b1) < new Date(a2);
  const espera = () => new Promise((r) => setTimeout(r, 60));

  function filtrar(linhas, where = []) {
    return linhas.filter((l) =>
      where.every(([col, op, val]) => {
        const v = l[col];
        switch (op) {
          case "eq": return v === val;
          case "neq": return v !== val;
          case "in": return val.includes(v);
          case "is": return val === null ? v == null : v === val;
          case "gt": return v > val;
          case "gte": return v >= val;
          case "lt": return v < val;
          case "lte": return v <= val;
          default: return true;
        }
      })
    );
  }

  function antesDeInserir(tabela, l) {
    if (["dependentes", "identificacao_titular"].includes(tabela)) regraFacial(l, null);
    if (tabela === "reservas") {
      const a = tab("areas").find((x) => x.id === l.area_id);
      if (!a) erro("Espaço inválido.");
      if (!a.ativa) erro("Este espaço está indisponível para reservas.");
      if (new Date(l.inicio) < new Date(Date.now() + a.antecedencia_min_horas * 3600e3))
        erro(`Reserve com pelo menos ${a.antecedencia_min_horas} h de antecedência.`);
      if (new Date(l.fim) - new Date(l.inicio) > a.duracao_max_horas * 3600e3) erro(`Duração máxima neste espaço: ${a.duracao_max_horas} h.`);
      if (new Date(l.fim) <= new Date(l.inicio)) erro("O horário final deve ser depois do inicial.");
      if (tab("reservas").some((r) => r.area_id === l.area_id && ["pendente", "confirmada"].includes(r.status) && sobrepoe(r.inicio, r.fim, l.inicio, l.fim)))
        erro("Já existe uma reserva neste espaço nesse horário.");
      if (tab("servicos").some((s) => s.area_id === l.area_id && s.bloqueia_area && s.status === "agendado" && sobrepoe(s.inicio, s.fim, l.inicio, l.fim)))
        erro("Há um serviço agendado neste espaço nesse horário.");
      l.status = a.exige_aprovacao ? "pendente" : "confirmada";
      l.user_id = eu();
    }
    if (tabela === "ocorrencias") l.atualizado_em = agora();
    if (tabela === "tarefa_execucoes") {
      const o = l.rotina_id ? tab("rotinas").find((x) => x.id === l.rotina_id) : tab("tarefas").find((x) => x.id === l.tarefa_id);
      if (!o || o.condominio_id !== l.condominio_id) erro("Tarefa inválida.");
      if (l.data > dataISO(new Date())) erro("Não dá para registrar uma tarefa de um dia que ainda não chegou.");
      if (l.status === "feita" && o.exige_foto && !l.foto_url) erro("Esta tarefa exige uma foto para ser concluída.");
      if (l.status === "nao_feita" && !(l.observacao || "").trim()) erro("Explique por que a tarefa não foi feita.");
      if (tab("tarefa_execucoes").some((e) => (l.rotina_id ? e.rotina_id === l.rotina_id && e.data === l.data : e.tarefa_id === l.tarefa_id)))
        erro("Essa tarefa já foi registrada por outra pessoa. Atualize a tela.");
      if (!membroAtivo(l.condominio_id) || !["sindico", "subsindico", "administradora", "porteiro", "funcionario"].includes(membroAtivo(l.condominio_id).papel)) erro("Você não tem permissão para isso.");
      l.feito_por = eu();
      l.feito_em = agora();
    }
    if (tabela === "cameras") {
      const lim = plano(l.condominio_id)?.limite_cameras;
      if (lim === 0) erro("O plano atual não inclui câmeras. Faça upgrade para o Profissional.");
      if (lim != null && tab("cameras").filter((c) => c.condominio_id === l.condominio_id).length >= lim) erro(`Limite de ${lim} câmeras do plano atingido.`);
    }
    return l;
  }

  const padroes = {
    comunicados: () => ({ autor_id: eu(), fixado: false }),
    reservas: () => ({ user_id: eu() }),
    servicos: () => ({ criado_por: eu(), status: "agendado", bloqueia_area: true, recorrencia: "nenhuma" }),
    mensagens: () => ({ autor_id: eu(), origem: "app", notificar_whatsapp: false }),
    prestadores: () => ({ criado_por: eu() }),
    avaliacoes: () => ({ user_id: eu() }),
    ocorrencias: () => ({ user_id: eu(), status: "aberta", categoria: "outro" }),
    prestador_horarios: () => ({ status: "livre" }),
    tarefas: () => ({ criado_por: eu(), prioridade: "normal", checklist: [], exige_foto: false }),
    documentos: () => ({ criado_por: eu(), publico: false }),
    jogo_partidas: () => ({ user_id: eu() }),
    minhas_contas: () => ({ user_id: eu(), recorrente: true, pendente_google: true, google_event_id: null }),
    dependentes: () => ({ user_id: eu(), mora_no_imovel: true, acesso_livre: true, foto_url: null, facial_autorizado: false }),
    identificacao_titular: () => ({ user_id: eu(), foto_url: null, facial_autorizado: false, atualizado_em: agora() }),
    meus_compromissos: () => ({ user_id: eu(), origem: "app", pendente_google: true, google_event_id: null, dia_todo: false, lembrete_min: 60, atualizado_em: agora() }),
    meus_documentos: () => ({ user_id: eu() }),
    colaboradores: () => ({ ativo: true, vinculo: "proprio", dias_semana: [1, 2, 3, 4, 5] }),
    rotinas: () => ({ ativa: true, checklist: [], exige_foto: false, frequencia: "diaria", dias_semana: [1, 2, 3, 4, 5], inicio: dataISO(new Date()) }),
    tarefa_execucoes: () => ({ status: "feita", checklist: [] }),
  };

  // Equipe da administradora vira gestão de cada condomínio da carteira.
  function sincronizarAdm(c) {
    const condo = tab("condominios").find((x) => x.id === c);
    const equipe = tab("administradora_membros").filter((m) => condo?.administradora_id && m.administradora_id === condo.administradora_id).map((m) => m.user_id);
    db.t.membros = tab("membros").filter((m) => !(m.condominio_id === c && m.via_administradora && !equipe.includes(m.user_id)));
    for (const u of equipe)
      if (!tab("membros").some((m) => m.condominio_id === c && m.user_id === u))
        tab("membros").push({ id: uid(), condominio_id: c, user_id: u, papel: "administradora", bloco: null, unidade: null, status: "ativo", via_administradora: true, criado_em: agora() });
  }
  const sincronizarCarteira = (a) => tab("condominios").filter((c) => c.administradora_id === a).forEach((c) => sincronizarAdm(c.id));
  const papelAdm = (a) => tab("administradora_membros").find((m) => m.administradora_id === a && m.user_id === eu())?.papel;
  const hojeISO = () => dataISO(new Date());
  function tarefasAtrasadas(c, dias = 7) {
    let n = 0;
    for (let k = 1; k <= dias; k++) {
      const d = somarDias(hojeISO(), -k);
      for (const r of tab("rotinas").filter((x) => x.condominio_id === c && ocorreEm(x, d)))
        if (!tab("tarefa_execucoes").some((e) => e.rotina_id === r.id && e.data === d)) n++;
    }
    n += tab("tarefas").filter((t) => t.condominio_id === c && t.data < hojeISO() && !tab("tarefa_execucoes").some((e) => e.tarefa_id === t.id)).length;
    return n;
  }

  const assinatura = (c) => tab("assinaturas").find((a) => a.condominio_id === c);
  const plano = (c) => tab("planos").find((p) => p.id === assinatura(c)?.plano_id);
  const liberada = (c) => { const a = assinatura(c); return !!a && (["ativa", "inadimplente"].includes(a.status) || (a.status === "teste" && new Date(a.teste_ate) > new Date())); };
  const unidadesEmUso = (c) => new Set(tab("membros").filter((m) => m.condominio_id === c && m.status === "ativo" && m.unidade && !["porteiro", "funcionario", "administradora"].includes(m.papel)).map((m) => `${m.bloco || ""}/${m.unidade}`.toLowerCase())).size;
  const souAdmin = () => tab("admins_plataforma").some((a) => a.user_id === eu());
  const exigirAdmin = () => { if (!souAdmin()) erro("Apenas administradores da plataforma."); };
  const desde = (dias) => new Date(Date.now() - dias * 864e5).toISOString();
  const inicioMes = () => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d.toISOString(); };

  const rpcs = {
    marcar_facial({ p_tipo, p_id, p_status }) {
      const t = p_tipo === "dependente" ? "dependentes" : "identificacao_titular";
      const l = tab(t).find((x) => x.id === p_id) || erro("Não encontrado.");
      if (!["sindico", "subsindico", "administradora", "porteiro", "funcionario"].includes(membroAtivo(l.condominio_id)?.papel)) erro("Sem permissão.");
      const ok = (l.facial_status === "pendente" && p_status === "cadastrado") || (l.facial_status === "remover" && p_status === "nao") || (l.facial_status === "cadastrado" && p_status === "pendente");
      if (!ok) erro("Mudança de situação não permitida.");
      l.facial_status = p_status; salvar(t);
    },
    situacao_condominio({ p_condominio }) {
      const a = assinatura(p_condominio); const p = plano(p_condominio);
      return {
        status: a?.status || "sem_assinatura", liberado: liberada(p_condominio), teste_ate: a?.teste_ate, plano_id: p?.id, plano_nome: p?.nome,
        limite_unidades: p?.limite_unidades, limite_cameras: p?.limite_cameras, limite_whatsapp_mes: p?.limite_whatsapp_mes,
        unidades_em_uso: unidadesEmUso(p_condominio),
        whatsapp_mes: tab("whatsapp_envios").filter((w) => w.condominio_id === p_condominio && w.status !== "erro" && w.criado_em >= inicioMes()).length,
      };
    },
    admin_criar_condominio({ p_nome, p_endereco, p_plano, p_status, p_valor, p_teste_dias, p_responsavel_nome, p_responsavel_email, p_responsavel_telefone, p_origem, p_lead }) {
      exigirAdmin();
      if (!p_nome?.trim()) erro("Informe o nome do condomínio.");
      const id = uid(); const codigo = Math.random().toString(36).slice(2, 10).toUpperCase();
      tab("condominios").push({ id, nome: p_nome.trim(), endereco: p_endereco, codigo_convite: codigo, criado_em: agora() });
      tab("conversas").push({ id: uid(), condominio_id: id, tipo: "geral", titulo: "Geral do condomínio", criado_por: null, criado_em: agora() });
      const st = p_status || "teste";
      tab("assinaturas").push({ condominio_id: id, plano_id: p_plano, status: st, teste_ate: st === "teste" ? emDias(p_teste_dias || 14) : null,
        valor_mensal: p_valor ?? tab("planos").find((p) => p.id === p_plano)?.preco_mensal, ciclo: "mensal", dia_vencimento: 10,
        responsavel_nome: p_responsavel_nome, responsavel_email: p_responsavel_email, responsavel_telefone: p_responsavel_telefone, origem: p_origem, criado_em: agora(), atualizado_em: agora() });
      if (p_lead) Object.assign(tab("leads").find((l) => l.id === p_lead) || {}, { etapa: "fechado", condominio_id: id, atualizado_em: agora() });
      return { id, codigo_convite: codigo };
    },
    admin_metricas() {
      exigirAdmin();
      return tab("condominios").map((c) => {
        const de = (t) => tab(t).filter((x) => x.condominio_id === c.id);
        const datas = [...de("mensagens"), ...de("reservas"), ...de("ocorrencias")].map((x) => x.criado_em).sort();
        return {
          condominio_id: c.id, membros_ativos: de("membros").filter((m) => m.status === "ativo").length, pendentes: de("membros").filter((m) => m.status === "pendente").length,
          unidades: unidadesEmUso(c.id), mensagens_30d: de("mensagens").filter((x) => x.criado_em > desde(30)).length, reservas_30d: de("reservas").filter((x) => x.criado_em > desde(30)).length,
          ocorrencias_abertas: de("ocorrencias").filter((x) => x.status !== "resolvida").length, whatsapp_mes: de("whatsapp_envios").filter((x) => x.criado_em >= inicioMes()).length,
          ultima_atividade: datas[datas.length - 1] || null,
        };
      });
    },
    gerar_faturas({ p_competencia }) {
      exigirAdmin();
      const comp = `${p_competencia.slice(0, 7)}-01`; let n = 0;
      for (const a of tab("assinaturas").filter((x) => ["ativa", "inadimplente"].includes(x.status) && x.valor_mensal > 0)) {
        if (a.ciclo === "anual" && new Date(a.criado_em).getMonth() !== new Date(comp + "T12:00").getMonth()) continue;
        if (tab("faturas").some((f) => f.condominio_id === a.condominio_id && f.competencia === comp)) continue;
        tab("faturas").push({ id: uid(), condominio_id: a.condominio_id, competencia: comp, valor: a.ciclo === "anual" ? a.valor_mensal * 10 : a.valor_mensal,
          vencimento: `${comp.slice(0, 8)}${String(a.dia_vencimento).padStart(2, "0")}`, status: "aberta", pago_em: null, criado_em: agora() });
        n++;
      }
      return n;
    },
    atualizar_inadimplencia() {
      exigirAdmin();
      const hoje = new Date().toISOString().slice(0, 10); let f = 0, a = 0;
      for (const x of tab("faturas")) if (x.status === "aberta" && x.vencimento < hoje) { x.status = "vencida"; f++; }
      const limite = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10);
      for (const s of tab("assinaturas")) if (s.status === "ativa" && tab("faturas").some((x) => x.condominio_id === s.condominio_id && x.status === "vencida" && x.vencimento < limite)) { s.status = "inadimplente"; a++; }
      return { faturas_vencidas: f, assinaturas_inadimplentes: a };
    },
    admin_adicionar({ p_email, p_papel }) {
      if (!tab("admins_plataforma").some((x) => x.user_id === eu() && x.papel === "dono")) erro("Apenas o dono da plataforma.");
      const u = db.usuarios.find((x) => x.email === p_email.trim().toLowerCase());
      if (!u) erro("Essa pessoa precisa criar uma conta no app primeiro.");
      const ex = tab("admins_plataforma").find((x) => x.user_id === u.id);
      if (ex) ex.papel = p_papel; else tab("admins_plataforma").push({ id: u.id, user_id: u.id, papel: p_papel, criado_em: agora() });
    },
    solicitar_contato({ p_nome, p_condominio, p_telefone, p_email, p_cidade, p_unidades, p_cargo, p_plano, p_mensagem }) {
      if (!p_condominio?.trim() || (!p_telefone?.trim() && !p_email?.trim())) erro("Informe o condomínio e um telefone ou e-mail.");
      tab("leads").push({ id: uid(), nome_condominio: p_condominio.trim(), contato_nome: p_nome, cargo: p_cargo, telefone: p_telefone, email: p_email, cidade: p_cidade,
        unidades: p_unidades, origem: "site", etapa: "novo", plano_interesse: p_plano || null, valor_estimado: null, proximo_contato: null, observacoes: p_mensagem, criado_em: agora(), atualizado_em: agora() });
    },
    criar_condominio({ p_nome, p_endereco, p_bloco, p_unidade }) {
      if (!p_nome?.trim()) erro("Informe o nome do condomínio.");
      const id = uid();
      tab("condominios").push({ id, nome: p_nome.trim(), endereco: p_endereco, codigo_convite: Math.random().toString(36).slice(2, 10).toUpperCase(), criado_em: agora() });
      tab("membros").push({ id: uid(), condominio_id: id, user_id: eu(), papel: "sindico", bloco: p_bloco, unidade: p_unidade, status: "ativo", criado_em: agora() });
      tab("conversas").push({ id: uid(), condominio_id: id, tipo: "geral", titulo: "Geral do condomínio", criado_por: eu(), criado_em: agora() });
      tab("assinaturas").push({ condominio_id: id, plano_id: "profissional", status: "teste", teste_ate: emDias(14), valor_mensal: 299, ciclo: "mensal", dia_vencimento: 10,
        responsavel_email: tab("perfis_privados").find((p) => p.id === eu())?.email, origem: "cadastro no app", criado_em: agora(), atualizado_em: agora() });
      return id;
    },
    entrar_condominio({ p_codigo, p_papel, p_bloco, p_unidade }) {
      const c = tab("condominios").find((x) => x.codigo_convite === (p_codigo || "").trim().toUpperCase());
      if (!c) erro("Código de convite inválido.");
      if (!tab("membros").some((m) => m.condominio_id === c.id && m.user_id === eu()))
        tab("membros").push({ id: uid(), condominio_id: c.id, user_id: eu(), papel: p_papel, bloco: p_bloco, unidade: p_unidade, status: "pendente", criado_em: agora() });
      return c.id;
    },
    abrir_conversa_direta({ p_condominio, p_outro }) {
      if (!membroAtivo(p_condominio)) erro("Sem acesso a este condomínio.");
      const cm = tab("conversa_membros");
      const existente = tab("conversas").find(
        (c) => c.condominio_id === p_condominio && c.tipo === "direta" &&
          cm.some((x) => x.conversa_id === c.id && x.user_id === eu()) &&
          cm.some((x) => x.conversa_id === c.id && x.user_id === p_outro)
      );
      if (existente) return existente.id;
      const id = uid();
      tab("conversas").push({ id, condominio_id: p_condominio, tipo: "direta", titulo: null, criado_por: eu(), criado_em: agora() });
      cm.push({ conversa_id: id, user_id: eu(), ultimo_lido_em: agora() }, { conversa_id: id, user_id: p_outro, ultimo_lido_em: "1970-01-01T00:00:00.000Z" });
      return id;
    },
    criar_grupo({ p_condominio, p_titulo, p_membros }) {
      const id = uid();
      tab("conversas").push({ id, condominio_id: p_condominio, tipo: "grupo", titulo: p_titulo, criado_por: eu(), criado_em: agora() });
      for (const u of new Set([...p_membros, eu()])) tab("conversa_membros").push({ conversa_id: id, user_id: u, ultimo_lido_em: "1970-01-01T00:00:00.000Z" });
      return id;
    },
    marcar_lida({ p_conversa }) {
      const cm = tab("conversa_membros");
      const l = cm.find((x) => x.conversa_id === p_conversa && x.user_id === eu());
      if (l) l.ultimo_lido_em = agora();
      else cm.push({ conversa_id: p_conversa, user_id: eu(), ultimo_lido_em: agora() });
    },
    solicitar_horario({ p_horario, p_condominio, p_obs }) {
      const h = tab("prestador_horarios").find((x) => x.id === p_horario);
      if (!h || h.status !== "livre" || new Date(h.inicio) < new Date()) erro("Esse horário não está mais disponível.");
      Object.assign(h, { status: "solicitado", solicitado_por: eu(), condominio_id: p_condominio, observacao: p_obs });
    },
    criar_administradora({ p_nome, p_cnpj, p_telefone }) {
      if (!p_nome?.trim()) erro("Informe o nome da administradora.");
      const id = uid();
      tab("administradoras").push({ id, nome: p_nome.trim(), cnpj: p_cnpj || null, telefone: p_telefone || null, email: tab("perfis_privados").find((p) => p.id === eu())?.email, codigo: Math.random().toString(36).slice(2, 10).toUpperCase(), criado_em: agora() });
      tab("administradora_membros").push({ id: uid(), administradora_id: id, user_id: eu(), papel: "dono", criado_em: agora() });
      return id;
    },
    administradora_adicionar({ p_adm, p_email, p_papel }) {
      const meu = papelAdm(p_adm);
      if (!meu || meu === "assistente") erro("Só o dono ou um gerente adiciona pessoas.");
      if (p_papel !== "assistente" && meu !== "dono") erro("Só o dono define gerentes e donos.");
      const u = tab("perfis_privados").find((x) => x.email === (p_email || "").trim().toLowerCase());
      if (!u) erro("Essa pessoa precisa criar uma conta no app primeiro.");
      if (u.id === eu()) erro("Você já faz parte da equipe.");
      const ex = tab("administradora_membros").find((m) => m.administradora_id === p_adm && m.user_id === u.id);
      if (ex) ex.papel = p_papel;
      else tab("administradora_membros").push({ id: uid(), administradora_id: p_adm, user_id: u.id, papel: p_papel, criado_em: agora() });
      sincronizarCarteira(p_adm);
    },
    vincular_administradora({ p_condominio, p_codigo }) {
      const m = membroAtivo(p_condominio);
      if (!m || !["sindico", "subsindico"].includes(m.papel)) erro("Só o síndico ou subsíndico vincula a administradora.");
      const a = tab("administradoras").find((x) => x.codigo === (p_codigo || "").trim().toUpperCase());
      if (!a) erro("Código da administradora inválido.");
      tab("condominios").find((c) => c.id === p_condominio).administradora_id = a.id;
      sincronizarAdm(p_condominio);
      return a.nome;
    },
    desvincular_administradora({ p_condominio }) {
      const c = tab("condominios").find((x) => x.id === p_condominio);
      if (!c?.administradora_id) return;
      const m = membroAtivo(p_condominio);
      if (!(m && ["sindico", "subsindico"].includes(m.papel) && !m.via_administradora) && !["dono", "gerente"].includes(papelAdm(c.administradora_id)))
        erro("Só o síndico ou o dono/gerente da administradora pode desfazer o vínculo.");
      c.administradora_id = null;
      sincronizarAdm(p_condominio);
    },
    criar_condominio_administradora({ p_adm, p_nome, p_endereco }) {
      if (!["dono", "gerente"].includes(papelAdm(p_adm))) erro("Só o dono ou um gerente cadastra condomínios.");
      if (!p_nome?.trim()) erro("Informe o nome do condomínio.");
      const id = uid();
      const a = tab("administradoras").find((x) => x.id === p_adm);
      tab("condominios").push({ id, nome: p_nome.trim(), endereco: p_endereco, codigo_convite: Math.random().toString(36).slice(2, 10).toUpperCase(), administradora_id: p_adm, criado_em: agora() });
      tab("conversas").push({ id: uid(), condominio_id: id, tipo: "geral", titulo: "Geral do condomínio", criado_por: eu(), criado_em: agora() });
      tab("assinaturas").push({ condominio_id: id, plano_id: "profissional", status: "teste", teste_ate: emDias(14), valor_mensal: 299, ciclo: "mensal", dia_vencimento: 10,
        responsavel_nome: a.nome, responsavel_email: a.email, origem: "administradora", criado_em: agora(), atualizado_em: agora() });
      sincronizarAdm(id);
      return id;
    },
    painel_administradora({ p_adm }) {
      if (!papelAdm(p_adm)) erro("Sem acesso a esta administradora.");
      const hoje = hojeISO(); const em60 = somarDias(hoje, 60);
      const em7 = new Date(Date.now() + 7 * 864e5).toISOString();
      return tab("condominios").filter((c) => c.administradora_id === p_adm).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map((c) => {
        const de = (t) => tab(t).filter((x) => x.condominio_id === c.id);
        const a = assinatura(c.id);
        const sind = de("membros").find((m) => m.papel === "sindico" && m.status === "ativo");
        return {
          id: c.id, nome: c.nome, endereco: c.endereco, codigo_convite: c.codigo_convite, status: a?.status || "sem_assinatura", teste_ate: a?.teste_ate, plano_nome: plano(c.id)?.nome,
          liberado: liberada(c.id), unidades: unidadesEmUso(c.id), sindico: sind ? tab("perfis").find((p) => p.id === sind.user_id)?.nome : null,
          cadastros_pendentes: de("membros").filter((m) => m.status === "pendente").length,
          reservas_pendentes: de("reservas").filter((r) => r.status === "pendente" && r.inicio > agora()).length,
          ocorrencias_abertas: de("ocorrencias").filter((o) => o.status !== "resolvida").length,
          tarefas_atrasadas: tarefasAtrasadas(c.id),
          docs_vencidos: de("documentos").filter((d) => d.validade && d.validade < hoje).length,
          docs_vencendo: de("documentos").filter((d) => d.validade && d.validade >= hoje && d.validade <= em60).length,
          servicos_7d: de("servicos").filter((x) => x.status === "agendado" && x.inicio >= agora() && x.inicio <= em7).length,
        };
      });
    },
    comunicado_em_massa({ p_adm, p_condominios, p_titulo, p_corpo }) {
      if (!papelAdm(p_adm)) erro("Sem acesso a esta administradora.");
      if (!p_titulo?.trim() || !p_corpo?.trim()) erro("Preencha título e texto.");
      const ids = [];
      for (const c of tab("condominios").filter((x) => x.administradora_id === p_adm && p_condominios.includes(x.id) && liberada(x.id))) {
        const id = uid();
        tab("comunicados").push({ id, condominio_id: c.id, autor_id: eu(), titulo: p_titulo.trim(), corpo: p_corpo, fixado: false, criado_em: agora() });
        ids.push(id);
      }
      return ids;
    },
    cancelar_solicitacao({ p_horario }) {
      const h = tab("prestador_horarios").find((x) => x.id === p_horario && x.solicitado_por === eu());
      if (h) Object.assign(h, { status: "livre", solicitado_por: null, condominio_id: null, observacao: null });
    },
  };
  const tabelaDoRpc = {
    criar_condominio: "membros", entrar_condominio: "membros", abrir_conversa_direta: "conversas",
    criar_grupo: "conversas", marcar_lida: "conversa_membros", solicitar_horario: "prestador_horarios",
    cancelar_solicitacao: "prestador_horarios", situacao_condominio: null, admin_criar_condominio: "assinaturas", admin_metricas: null,
    gerar_faturas: "faturas", atualizar_inadimplencia: "faturas", admin_adicionar: "admins_plataforma", solicitar_contato: "leads",
    criar_administradora: "administradora_membros", administradora_adicionar: "membros", vincular_administradora: "membros",
    desvincular_administradora: "membros", criar_condominio_administradora: "membros", painel_administradora: null, comunicado_em_massa: "comunicados",
  };

  return {
    modo: "demo",
    reiniciarDemo() {
      armazenamento.removeItem(CHAVE);
      db = carregar();
      location.reload();
    },
    auth: {
      async usuario() {
        const u = db.usuarios.find((x) => x.id === db.sessao);
        return u ? { id: u.id, email: u.email } : null;
      },
      async entrar(email, senha) {
        await espera();
        const u = db.usuarios.find((x) => x.email === email.trim().toLowerCase() && x.senha === senha);
        if (!u) erro("E-mail ou senha incorretos.");
        if (u.semPerfil) {
          u.semPerfil = false;
          tab("perfis").push({ id: u.id, nome: "Novo Usuário", tipo: "pessoa" });
          tab("perfis_privados").push({ id: u.id, email: u.email, whatsapp: null, whatsapp_optin: false });
        }
        db.sessao = u.id;
        salvar("perfis");
        for (const cb of authOuvintes) cb("SIGNED_IN", { id: u.id, email: u.email });
        return { id: u.id, email: u.email };
      },
      async cadastrar({ email, senha, nome, whatsapp, whatsapp_optin, tipo, categoria, cidade }) {
        await espera();
        email = email.trim().toLowerCase();
        if (db.usuarios.some((x) => x.email === email)) erro("Já existe uma conta com este e-mail.");
        const id = uid();
        const w = (whatsapp || "").replace(/\D/g, "") || null;
        db.usuarios.push({ id, email, senha });
        tab("perfis").push({ id, nome, tipo: tipo === "prestador" ? "prestador" : "pessoa" });
        tab("perfis_privados").push({ id, email, whatsapp: w, whatsapp_optin: !!whatsapp_optin });
        if (tipo === "prestador")
          tab("prestadores").push({ id: uid(), user_id: id, nome, categoria: categoria || "Outros", descricao: "", whatsapp: w, email, cidade, foto_url: null, criado_por: id, criado_em: agora() });
        db.sessao = id;
        salvar("perfis");
        for (const cb of authOuvintes) cb("SIGNED_IN", { id, email });
        return { precisaConfirmar: false };
      },
      async sair() {
        db.sessao = null;
        salvar("perfis");
        for (const cb of authOuvintes) cb("SIGNED_OUT", null);
      },
      async recuperarSenha() {
        await espera();
      },
      async trocarSenha(senha) {
        const u = db.usuarios.find((x) => x.id === eu());
        u.senha = senha;
        salvar("perfis");
      },
      aoMudar(cb) {
        authOuvintes.add(cb);
        return () => authOuvintes.delete(cb);
      },
    },
    async listar(tabela, { where, order, limit } = {}) {
      await espera();
      let r = filtrar(tab(tabela), where).map((x) => ({ ...x }));
      // Imita o RLS onde a tela depende dele.
      const gestorDe = (c) => ["sindico", "subsindico", "administradora"].includes(membroAtivo(c)?.papel);
      if (tabela === "facial_remocoes") r = r.filter((x) => ["sindico", "subsindico", "administradora", "porteiro", "funcionario"].includes(membroAtivo(x.condominio_id)?.papel));
      if (["dependentes", "identificacao_titular"].includes(tabela)) r = r.filter((x) => x.user_id === eu() || ["sindico", "subsindico", "administradora", "porteiro", "funcionario"].includes(membroAtivo(x.condominio_id)?.papel));
      if (["minhas_contas", "meus_documentos", "meus_compromissos"].includes(tabela)) r = r.filter((x) => x.user_id === eu());
      if (tabela === "jogo_partidas") r = r.filter((x) => membroAtivo(x.condominio_id));
      if (tabela === "documentos") r = r.filter((d) => d.publico || gestorDe(d.condominio_id));
      if (["colaboradores", "rotinas", "tarefas", "tarefa_execucoes"].includes(tabela))
        r = r.filter((x) => ["sindico", "subsindico", "administradora", "porteiro", "funcionario"].includes(membroAtivo(x.condominio_id)?.papel));
      if (order) {
        const [col, dir] = order;
        r.sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === "desc" ? -1 : 1));
      }
      if (limit) r = r.slice(0, limit);
      return r;
    },
    async inserir(tabela, linha) {
      await espera();
      const lista = Array.isArray(linha) ? linha : [linha];
      const novas = lista.map((l) => antesDeInserir(tabela, { id: uid(), criado_em: agora(), ...(padroes[tabela]?.() || {}), ...l }));
      tab(tabela).push(...novas);
      salvar(tabela);
      return Array.isArray(linha) ? novas : novas[0];
    },
    async atualizar(tabela, id, patch, chave = "id") {
      await espera();
      const l = tab(tabela).find((x) => x[chave] === id);
      if (!l) erro("Registro não encontrado.");
      if (tabela === "membros" && patch.status === "ativo" && l.status !== "ativo" && l.unidade && !["porteiro", "funcionario", "administradora"].includes(l.papel)) {
        const lim = plano(l.condominio_id)?.limite_unidades;
        const chave = (m) => `${m.bloco || ""}/${m.unidade}`.toLowerCase();
        if (lim != null && !tab("membros").some((m) => m.condominio_id === l.condominio_id && m.status === "ativo" && m.unidade && chave(m) === chave(l)) && unidadesEmUso(l.condominio_id) >= lim)
          erro(`Limite de ${lim} unidades do plano atingido. Faça upgrade do plano para aprovar mais unidades.`);
      }
      if (tabela === "faturas" && patch.status === "paga" && l.status !== "paga") {
        const a = tab("assinaturas").find((x) => x.condominio_id === l.condominio_id);
        if (a && ["inadimplente", "suspensa"].includes(a.status) && !tab("faturas").some((f) => f.condominio_id === l.condominio_id && f.status === "vencida" && f.id !== l.id)) a.status = "ativa";
      }
      if (tabela === "membros" && l.user_id === eu() && (("papel" in patch && patch.papel !== l.papel) || ("status" in patch && patch.status !== l.status)))
        erro("Você não pode alterar o seu próprio papel ou status.");
      if (["dependentes", "identificacao_titular"].includes(tabela)) { const { facial_status: _ignorado, ...resto } = patch; patch = regraFacial({ ...l, ...resto }, l); }
      Object.assign(l, patch, tabela === "ocorrencias" ? { atualizado_em: agora() } : {});
      if (["minhas_contas", "meus_compromissos"].includes(tabela)) Object.assign(l, { pendente_google: true }, tabela === "meus_compromissos" ? { atualizado_em: agora() } : {});
      salvar(tabela);
      return { ...l };
    },
    async remover(tabela, id, chave = "id") {
      await espera();
      const alvo = tab(tabela).find((x) => x[chave] === id);
      if (tabela === "administradora_membros" && alvo) {
        const meu = papelAdm(alvo.administradora_id);
        if (!((meu === "dono" && alvo.user_id !== eu()) || (alvo.user_id === eu() && alvo.papel !== "dono"))) erro("Você não tem permissão para isso.");
      }
      if (alvo && tabela === "dependentes" && ["cadastrado", "remover"].includes(alvo.facial_status)) {
        const m = tab("membros").find((x) => x.condominio_id === alvo.condominio_id && x.user_id === alvo.user_id);
        tab("facial_remocoes").push({ id: uid(), condominio_id: alvo.condominio_id, nome: alvo.nome, unidade: [m?.bloco, m?.unidade].filter(Boolean).join("-") || null, criado_em: agora(), resolvido_em: null });
        salvar("facial_remocoes");
      }
      db.t[tabela] = tab(tabela).filter((x) => x[chave] !== id);
      if (alvo && tabela === "rotinas") db.t.tarefa_execucoes = tab("tarefa_execucoes").filter((e) => e.rotina_id !== alvo.id);
      if (alvo && tabela === "tarefas") db.t.tarefa_execucoes = tab("tarefa_execucoes").filter((e) => e.tarefa_id !== alvo.id);
      if (alvo && tabela === "colaboradores") for (const t of ["rotinas", "tarefas"]) for (const x of tab(t)) if (x.colaborador_id === alvo.id) x.colaborador_id = null;
      if (alvo && tabela === "administradora_membros") { sincronizarCarteira(alvo.administradora_id); salvar("membros"); }
      salvar(tabela);
    },
    async rpc(nome, args) {
      await espera();
      const r = rpcs[nome](args);
      if (tabelaDoRpc[nome]) salvar(tabelaDoRpc[nome]);
      return r;
    },
    async enviarArquivoPrivado(arquivo) {
      return this.enviarArquivo(arquivo);
    },
    async urlArquivo(ref) {
      // data: URLs não abrem em nova aba; vira um blob: temporário.
      if (ref?.startsWith("data:")) return URL.createObjectURL(await (await fetch(ref)).blob());
      return ref;
    },
    async apagarArquivoPrivado() {},
    async enviarArquivo(arquivo) {
      // No demo o arquivo vira data URL (fica no navegador). Imagens são reduzidas para caber.
      if (arquivo.type?.startsWith("image/")) return await reduzirImagem(arquivo, 900);
      if (arquivo.size > 1.5e6) erro("No modo demonstração, use arquivos de até 1,5 MB.");
      return await new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(arquivo); });
    },
    ouvir(tabela, _c, cb) {
      const o = { tabela, cb };
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    // Simula a Edge Function "cobranca" (gateway Asaas): nada sai do navegador.
    // (a simulação do Google Agenda está em googleAgendaDemo, logo abaixo)
    async funcao(nome, corpo = {}) {
      await espera();
      if (nome === "google-agenda") return googleAgendaDemo(corpo);
      if (nome !== "cobranca") erro("Função indisponível no modo demonstração.");
      const fatura = (id) => tab("faturas").find((f) => f.id === id) || erro("Fatura não encontrada.");
      const acao = corpo.acao;
      if (acao === "status") return { configurado: true, ambiente: "demonstração", gateway: "asaas", simulado: true };
      if (acao === "emitir" || acao === "ciclo_mensal") {
        if (acao === "ciclo_mensal") rpcs.gerar_faturas({ p_competencia: corpo.competencia });
        let alvo = tab("faturas").filter((f) => ["aberta", "vencida"].includes(f.status) && !f.gateway_id);
        if (corpo.fatura_ids?.length) alvo = alvo.filter((f) => corpo.fatura_ids.includes(f.id));
        else if (corpo.competencia) alvo = alvo.filter((f) => f.competencia === corpo.competencia);
        const erros = [];
        let emitidas = 0;
        for (const f of alvo) {
          const a = tab("assinaturas").find((x) => x.condominio_id === f.condominio_id);
          const c = tab("condominios").find((x) => x.id === f.condominio_id);
          const doc = (a?.documento || "").replace(/\D/g, "");
          if (doc.length !== 11 && doc.length !== 14) {
            erros.push({ id: f.id, ok: false, erro: `Cadastre o CNPJ do condomínio "${c?.nome}" (Clientes → Assinatura) antes de emitir a cobrança.` });
            continue;
          }
          a.gateway_cliente_id ||= `cus_demo_${uid().slice(0, 6)}`;
          const id = `pay_demo_${uid().slice(0, 8)}`;
          Object.assign(f, {
            gateway: "asaas", gateway_id: id, link_pagamento: null, boleto_url: null,
            pix_copia_cola: `00020126580014br.gov.bcb.pix0136${id}-demonstracao5204000053039865406${Number(f.valor).toFixed(2)}5802BR6009SAO PAULO6304DEMO`,
          });
          emitidas++;
        }
        salvar("faturas");
        return { emitidas, erros, simulado: true };
      }
      if (acao === "consultar") {
        const f = fatura(corpo.fatura_id);
        return { ok: true, situacao_gateway: f.status === "paga" ? "RECEIVED" : f.status === "vencida" ? "OVERDUE" : "PENDING", mudou: false, status: f.status };
      }
      if (acao === "cancelar") {
        const f = fatura(corpo.fatura_id);
        if (f.status === "paga") erro("Fatura já paga: faça o estorno pelo painel do Asaas.");
        f.status = "cancelada";
        salvar("faturas");
        return { ok: true };
      }
      if (acao === "simular_pagamento") {
        // O que o webhook do Asaas faria ao confirmar o pagamento
        const f = fatura(corpo.fatura_id);
        if (!f.gateway_id) erro("Emita a cobrança antes de simular o pagamento.");
        if (f.status !== "paga") {
          const a = tab("assinaturas").find((x) => x.condominio_id === f.condominio_id);
          if (a && ["inadimplente", "suspensa"].includes(a.status) && !tab("faturas").some((x) => x.condominio_id === f.condominio_id && x.status === "vencida" && x.id !== f.id)) a.status = "ativa";
          Object.assign(f, { status: "paga", pago_em: agora(), forma_pagamento: corpo.forma || "PIX", valor_pago: Number(f.valor) });
          salvar("faturas");
          salvar("assinaturas");
        }
        return { ok: true, status: "paga" };
      }
      erro("Ação desconhecida.");
    },
    async notificarWhatsApp({ tipo, id }) {
      // Simula o que a Edge Function faria: registra um envio por destinatário.
      await espera();
      let condominio_id, conversa_id = null, mensagem_id = null, comunicado_id = null, autor;
      if (tipo === "mensagem") {
        const msg = tab("mensagens").find((x) => x.id === id);
        const conv = tab("conversas").find((x) => x.id === msg.conversa_id);
        ({ condominio_id } = msg); conversa_id = conv.id; mensagem_id = id; autor = msg.autor_id;
        var alvos = conv.tipo === "geral"
          ? tab("membros").filter((m) => m.condominio_id === condominio_id && m.status === "ativo").map((m) => m.user_id)
          : tab("conversa_membros").filter((x) => x.conversa_id === conv.id).map((x) => x.user_id);
      } else {
        const c = tab("comunicados").find((x) => x.id === id);
        ({ condominio_id } = c); comunicado_id = id; autor = c.autor_id;
        var alvos = tab("membros").filter((m) => m.condominio_id === condominio_id && m.status === "ativo").map((m) => m.user_id);
      }
      let enviados = 0;
      for (const u of alvos.filter((u) => u !== autor)) {
        const p = tab("perfis_privados").find((x) => x.id === u);
        if (!p?.whatsapp || !p.whatsapp_optin) continue;
        tab("whatsapp_envios").push({ id: uid(), condominio_id, conversa_id, mensagem_id, comunicado_id, destinatario_id: u, telefone: p.whatsapp, wamid: null, status: "simulado", erro: null, criado_em: agora() });
        enviados++;
      }
      salvar("whatsapp_envios");
      return { enviados, simulado: true };
    },
  };
}

function reduzirImagem(arquivo, max) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const leitor = new FileReader();
    leitor.onload = () => (img.src = leitor.result);
    leitor.onerror = reject;
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = img.width * k;
      cv.height = img.height * k;
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      resolve(cv.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    leitor.readAsDataURL(arquivo);
  });
}
