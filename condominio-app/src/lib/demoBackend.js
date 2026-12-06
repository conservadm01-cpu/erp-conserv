// MODO DEMONSTRAÇÃO — tudo fica salvo só neste navegador (localStorage).
// Serve para conhecer o app sem configurar o Supabase. NÃO use com dados
// reais: aqui não existe segurança de verdade (as senhas de teste ficam
// no próprio navegador). Em produção, o backend Supabase é usado.

const CHAVE = "condominio-facil-demo-v1";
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
  const U = { sindico: uid(), morador: uid(), moradora2: uid(), porteiro: uid(), prestador: uid() };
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
  ];
  const privados = [
    { id: U.sindico, email: "sindico@demo.com", whatsapp: "5511999990001", whatsapp_optin: true },
    { id: U.morador, email: "morador@demo.com", whatsapp: "5511999990002", whatsapp_optin: true },
    { id: U.moradora2, email: "carla@demo.com", whatsapp: "5511999990003", whatsapp_optin: false },
    { id: U.porteiro, email: "porteiro@demo.com", whatsapp: "5511999990004", whatsapp_optin: true },
    { id: U.prestador, email: "prestador@demo.com", whatsapp: "5511999990005", whatsapp_optin: true },
  ];
  const usuarios = privados.map((p) => ({ id: p.id, email: p.email, senha: "demo1234" }));
  usuarios.push({ id: uid(), email: "novo@demo.com", senha: "demo1234", semPerfil: true });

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

  return {
    usuarios,
    sessao: null,
    t: {
      condominios: [{ id: C, nome: "Residencial Jardim das Flores", endereco: "Rua das Palmeiras, 120 — São Paulo/SP", codigo_convite: "FLORES24", criado_em: agora() }],
      perfis,
      perfis_privados: privados,
      membros: [
        m(U.sindico, "sindico", "A", "101"),
        m(U.morador, "morador", "A", "202"),
        m(U.moradora2, "morador", "B", "304"),
        m(U.porteiro, "porteiro", null, "Portaria"),
        m(pendente, "inquilino", "B", "101", "pendente"),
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
        { id: uid(), condominio_id: C, nome: "Portaria — entrada", local: "Portão principal", tipo: "hls", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", visivel_moradores: true, ativa: true, ordem: 1 },
        { id: uid(), condominio_id: C, nome: "Garagem G1", local: "Subsolo", tipo: "hls", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", visivel_moradores: false, ativa: true, ordem: 2 },
        { id: uid(), condominio_id: C, nome: "Playground", local: "Térreo", tipo: "imagem", url: "/demo-camera.svg", visivel_moradores: true, ativa: true, ordem: 3 },
      ],
      prestadores: [
        { id: P.eletricista, user_id: U.prestador, nome: "Diego Eletricista", categoria: "Eletricista", descricao: "Instalações e reparos elétricos residenciais, quadros de luz, chuveiros e iluminação. 12 anos de experiência.", whatsapp: "5511999990005", email: "prestador@demo.com", cidade: "São Paulo", foto_url: null, criado_por: U.prestador, criado_em: emDias(-60) },
        { id: P.diarista, user_id: null, nome: "Marta Faxinas", categoria: "Diarista", descricao: "Faxina completa e passadoria. Indicada por moradores do bloco A.", whatsapp: "5511988887777", email: null, cidade: "São Paulo", foto_url: null, criado_por: U.morador, criado_em: emDias(-20) },
        { id: P.encanador, user_id: null, nome: "Hidro Rápido", categoria: "Encanador", descricao: "Vazamentos, desentupimento e troca de registros.", whatsapp: "5511977776666", email: null, cidade: "São Paulo", foto_url: null, criado_por: U.moradora2, criado_em: emDias(-10) },
      ],
      prestador_trabalhos: [
        { id: uid(), prestador_id: P.eletricista, titulo: "Troca de quadro de distribuição", descricao: "Quadro antigo substituído por disjuntores DIN + DR.", foto_url: "https://picsum.photos/seed/quadro/640/420", criado_em: emDias(-15) },
        { id: uid(), prestador_id: P.eletricista, titulo: "Iluminação de sala com LED", descricao: "Perfis de LED embutidos no gesso.", foto_url: "https://picsum.photos/seed/ledsala/640/420", criado_em: emDias(-5) },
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
      const s = JSON.parse(localStorage.getItem(CHAVE));
      if (s?.t) return s;
    } catch {}
    const novo = semear();
    localStorage.setItem(CHAVE, JSON.stringify(novo));
    return novo;
  }
  function salvar(tabela) {
    localStorage.setItem(CHAVE, JSON.stringify(db));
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
  const erro = (msg) => {
    throw new Error(msg);
  };
  const tab = (n) => (db.t[n] ||= []);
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
  };

  const rpcs = {
    criar_condominio({ p_nome, p_endereco, p_bloco, p_unidade }) {
      if (!p_nome?.trim()) erro("Informe o nome do condomínio.");
      const id = uid();
      tab("condominios").push({ id, nome: p_nome.trim(), endereco: p_endereco, codigo_convite: Math.random().toString(36).slice(2, 10).toUpperCase(), criado_em: agora() });
      tab("membros").push({ id: uid(), condominio_id: id, user_id: eu(), papel: "sindico", bloco: p_bloco, unidade: p_unidade, status: "ativo", criado_em: agora() });
      tab("conversas").push({ id: uid(), condominio_id: id, tipo: "geral", titulo: "Geral do condomínio", criado_por: eu(), criado_em: agora() });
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
    cancelar_solicitacao({ p_horario }) {
      const h = tab("prestador_horarios").find((x) => x.id === p_horario && x.solicitado_por === eu());
      if (h) Object.assign(h, { status: "livre", solicitado_por: null, condominio_id: null, observacao: null });
    },
  };
  const tabelaDoRpc = {
    criar_condominio: "membros", entrar_condominio: "membros", abrir_conversa_direta: "conversas",
    criar_grupo: "conversas", marcar_lida: "conversa_membros", solicitar_horario: "prestador_horarios",
    cancelar_solicitacao: "prestador_horarios",
  };

  return {
    modo: "demo",
    reiniciarDemo() {
      localStorage.removeItem(CHAVE);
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
      if (tabela === "membros" && l.user_id === eu() && (("papel" in patch && patch.papel !== l.papel) || ("status" in patch && patch.status !== l.status)))
        erro("Você não pode alterar o seu próprio papel ou status.");
      Object.assign(l, patch, tabela === "ocorrencias" ? { atualizado_em: agora() } : {});
      salvar(tabela);
      return { ...l };
    },
    async remover(tabela, id) {
      await espera();
      db.t[tabela] = tab(tabela).filter((x) => x.id !== id);
      salvar(tabela);
    },
    async rpc(nome, args) {
      await espera();
      const r = rpcs[nome](args);
      salvar(tabelaDoRpc[nome]);
      return r;
    },
    async enviarArquivo(arquivo) {
      // No demo a imagem vira data URL (fica no navegador). Reduz para caber.
      return await reduzirImagem(arquivo, 900);
    },
    ouvir(tabela, _c, cb) {
      const o = { tabela, cb };
      ouvintes.add(o);
      return () => ouvintes.delete(o);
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
