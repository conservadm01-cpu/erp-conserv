// Roteiros dos vídeos tutoriais. Cada passo tem a fala (narração e legenda)
// e a ação feita na tela durante ela. Os dados vêm do modo demonstração.

const dataDaqui = (dias) => {
  const d = new Date(Date.now() + dias * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const FOTO = require("path").join(__dirname, "..", "public", "demo-trabalho-1.svg");

module.exports = [
  // ---------------------------------------------------------------- 1
  {
    id: "primeiro-acesso",
    grupo: "Primeiros passos",
    papeis: ["todos"],
    titulo: "Primeiro acesso: criar a conta e entrar no condomínio",
    descricao: "Como criar seu login com e-mail e senha e pedir acesso ao seu condomínio com o código de convite.",
    conta: null,
    inicio: "",
    abertura: "Bem-vindo ao Condomínio Fácil! Neste vídeo você vai criar a sua conta e entrar no seu condomínio.",
    passos: [
      { capitulo: "Criar conta", fala: "Na tela inicial, toque em Criar conta.", acao: async (t) => { await t.clicar(t.p.getByRole("button", { name: "Criar conta" })); } },
      { fala: "Preencha o seu nome completo e o seu e-mail. O e-mail será o seu login.", acao: async (t) => {
        await t.digitar(t.p.getByLabel("Nome completo"), "Fernanda Alves");
        await t.digitar(t.p.getByLabel("E-mail"), "fernanda@email.com");
      } },
      { fala: "Crie uma senha com pelo menos oito caracteres, misturando letras e números, e repita a senha.", acao: async (t) => {
        await t.digitar(t.p.locator('input[autocomplete="new-password"]').nth(0), "Jardim2026");
        await t.digitar(t.p.locator('input[autocomplete="new-password"]').nth(1), "Jardim2026");
      } },
      { fala: "Informe o seu WhatsApp com DDD. Assim você recebe os avisos do condomínio direto no celular, se autorizar.", acao: async (t) => {
        await t.digitar(t.p.getByLabel("WhatsApp (com DDD)"), "11988887777");
      } },
      { fala: "Leia e aceite os termos de uso, e toque em Criar minha conta.", acao: async (t) => {
        await t.marcar(t.p.getByText("Li e aceito"));
        await t.clicar(t.p.getByRole("button", { name: "Criar minha conta" }), { depois: 1200 });
      } },
      { capitulo: "Código de convite", fala: "Agora digite o código de convite do seu condomínio. Quem passa esse código é o síndico ou a administradora.", acao: async (t) => {
        await t.digitar(t.p.getByLabel("Código de convite"), "FLORES24");
      } },
      { fala: "Diga quem você é: proprietário, inquilino, portaria, funcionário. E informe o bloco e o número do apartamento.", acao: async (t) => {
        await t.escolher(t.p.getByLabel("Eu sou"), "morador");
        await t.digitar(t.p.getByLabel("Bloco / torre"), "B");
        await t.digitar(t.p.getByLabel("Unidade / apto"), "505");
      } },
      { fala: "Toque em Pedir acesso.", acao: async (t) => { await t.clicar(t.p.getByRole("button", { name: "Pedir acesso" }), { depois: 1200 }); } },
      { capitulo: "Aprovação", fala: "Pronto! O seu pedido foi enviado. Por segurança, o síndico confere e aprova o seu cadastro. Quando isso acontecer, é só entrar de novo com o seu e-mail e senha.", acao: async (t) => {
        await t.apontar(t.p.locator(".alerta-info").first()); await t.esperar(1500); await t.soltar();
      } },
      { fala: "Esqueceu a senha? Na tela de entrada, use a opção Esqueci minha senha e receba um link no seu e-mail.", acao: async (t) => { await t.esperar(500); } },
    ],
    encerramento: "É isso! Depois da aprovação, você já pode usar todas as funções do aplicativo.",
    resumoTitulo: "Conta criada",
    resumo: ["Criar conta com e-mail e senha", "Digitar o código de convite", "Aguardar a aprovação do síndico"],
  },
  // ---------------------------------------------------------------- 2
  {
    id: "reservas",
    grupo: "Moradores",
    papeis: ["todos"],
    titulo: "Reservar o salão, a churrasqueira e outras áreas comuns",
    descricao: "Como ver o calendário, fazer uma reserva e acompanhar a aprovação do síndico.",
    conta: "Morador",
    inicio: "/inicio",
    abertura: "Neste vídeo você vai aprender a reservar as áreas comuns do condomínio pelo aplicativo, em menos de um minuto.",
    passos: [
      { capitulo: "Calendário", fala: "No menu, toque em Agenda. O calendário mostra as reservas e os serviços já marcados em cada dia.", acao: async (t) => { await t.menu("Agenda"); } },
      { capitulo: "Nova reserva", fala: "Para reservar, toque no botão Reservar e escolha o espaço. Aqui vamos usar a churrasqueira.", acao: async (t) => {
        await t.botao("Reservar");
        await t.escolher(t.modal().locator("select").first(), { label: "Churrasqueira" });
      } },
      { fala: "Escolha a data e o horário de início e de fim. Cada espaço tem as suas regras, como a antecedência mínima e a duração máxima.", acao: async (t) => {
        await t.preencher(t.modal().locator("input[type=date]"), dataDaqui(12));
        await t.preencher(t.modal().locator("input[type=time]").nth(0), "12:00");
        await t.preencher(t.modal().locator("input[type=time]").nth(1), "17:00");
      } },
      { fala: "Se quiser, escreva uma observação. Depois, leia as regras do espaço, marque que concorda e confirme.", acao: async (t) => {
        await t.digitar(t.modal().getByPlaceholder("Ex.: aniversário, 15 convidados"), "Aniversário, 15 convidados");
        await t.marcar(t.modal().getByText("Li e concordo"));
        await t.botao("Confirmar reserva", t.modal());
      } },
      { capitulo: "Sem conflito", fala: "Pronto, reserva confirmada! Se alguém tentar reservar o mesmo horário, o aplicativo bloqueia automaticamente. Nada de duas festas no mesmo dia.", acao: async (t) => { await t.esperar(800); } },
      { capitulo: "Minhas reservas", fala: "Na aba Minhas reservas você acompanha tudo. Espaços como o salão de festas precisam da aprovação do síndico: a reserva fica aguardando até ele aprovar.", acao: async (t) => { await t.aba("Minhas reservas"); } },
      { fala: "Mudou de ideia? É só cancelar a reserva por aqui, e o horário fica livre para os vizinhos.", acao: async (t) => {
        await t.clicar(t.p.locator(".lista-eventos li").first());
        await t.apontar(t.modal().getByRole("button", { name: "Cancelar reserva" }));
        await t.soltar(); await t.esperar(900);
        await t.clicar(t.modal().getByLabel("Fechar"));
      } },
    ],
    encerramento: "Viu como é fácil? Agora é só reservar e aproveitar. Até o próximo vídeo!",
    resumoTitulo: "Reservas sem conflito",
    resumo: ["Agenda → Reservar", "Escolha espaço, data e horário", "Acompanhe em Minhas reservas"],
  },
  // ---------------------------------------------------------------- 3
  {
    id: "comunicados-chat",
    grupo: "Moradores",
    papeis: ["todos"],
    titulo: "Comunicados e chat com WhatsApp",
    descricao: "Como a gestão publica avisos oficiais e como todos conversam pelo chat, com aviso no WhatsApp.",
    conta: "Síndica",
    inicio: "/inicio",
    abertura: "Neste vídeo você vai ver como funcionam os comunicados oficiais e o chat do condomínio, integrado ao WhatsApp.",
    passos: [
      { capitulo: "Comunicados", fala: "Em Comunicados ficam os avisos oficiais da gestão. Os mais importantes podem ser fixados no topo.", acao: async (t) => { await t.menu("Comunicados"); } },
      { fala: "Para publicar, o síndico toca em Novo comunicado e escreve o título e o texto.", acao: async (t) => {
        await t.botao("Novo comunicado");
        await t.digitar(t.modal().getByLabel("Título"), "Manutenção do elevador");
        await t.digitar(t.modal().getByLabel("Texto"), "Na quinta-feira, das 9h às 12h, o elevador social ficará parado para manutenção preventiva.");
      } },
      { fala: "Marque Enviar também no WhatsApp, e o aviso chega no celular de cada morador que autorizou. Toque em Publicar.", acao: async (t) => {
        await t.marcar(t.modal().getByText("Enviar também no WhatsApp"));
        await t.botao("Publicar", t.modal());
      } },
      { capitulo: "Chat", fala: "No Chat, há o canal geral do condomínio, as conversas diretas e os grupos, como o do conselho.", acao: async (t) => { await t.menu("Chat"); } },
      { fala: "Abra uma conversa, escreva a mensagem e envie. Se marcar a opção do WhatsApp, a mensagem também chega lá.", acao: async (t) => {
        await t.clicar(t.p.getByText("Geral do condomínio").first());
        await t.marcar(t.p.getByText("Enviar também para o WhatsApp"));
        await t.digitar(t.p.getByPlaceholder("Escreva uma mensagem…"), "Bom dia! Lembrete: assembleia dia 15 às 19h30.");
        await t.p.keyboard.press("Enter"); await t.esperar(800);
      } },
      { fala: "E o melhor: quando o morador responde pelo WhatsApp, a resposta volta para cá, no chat do aplicativo. Ela aparece com a marca do WhatsApp.", acao: async (t) => { await t.esperar(400); } },
      { capitulo: "Conversa direta", fala: "Para falar em particular com alguém, toque em Nova e escolha a pessoa. Só quem participa lê a conversa.", acao: async (t) => {
        await t.clicar(t.p.getByRole("button", { name: "Nova" }));
        await t.esperar(1200);
        await t.p.keyboard.press("Escape"); await t.esperar(400);
      } },
    ],
    encerramento: "Assim, os avisos importantes não se perdem no grupo, e todo mundo fica sabendo.",
    resumoTitulo: "Comunicação organizada",
    resumo: ["Comunicados oficiais, fixados no topo", "Chat geral, direto e em grupos", "Aviso e resposta pelo WhatsApp"],
  },
  // ---------------------------------------------------------------- 4
  {
    id: "ocorrencias",
    grupo: "Moradores",
    papeis: ["todos"],
    titulo: "Ocorrências: registrar um problema e acompanhar a resposta",
    descricao: "O morador registra o problema com foto; a gestão responde, muda o andamento e pode mandar para a equipe.",
    conta: "Morador",
    inicio: "/inicio",
    abertura: "Viu uma lâmpada queimada, um vazamento ou barulho fora de hora? Neste vídeo você aprende a registrar uma ocorrência.",
    passos: [
      { capitulo: "Nova ocorrência", fala: "No menu, toque em Ocorrências e depois em Nova ocorrência.", acao: async (t) => { await t.menu("Ocorrências"); await t.botao("Nova ocorrência"); } },
      { fala: "Escolha a categoria e escreva um resumo curto do problema.", acao: async (t) => {
        await t.escolher(t.modal().locator("select").first(), "manutencao");
        await t.digitar(t.modal().getByPlaceholder("Ex.: Vazamento na garagem, vaga 32"), "Vazamento na garagem, vaga 32");
      } },
      { fala: "Nos detalhes, diga onde e desde quando acontece. Se puder, anexe uma foto. Depois toque em Registrar.", acao: async (t) => {
        await t.digitar(t.modal().getByPlaceholder("Onde, quando, desde quando acontece…"), "Goteira no teto, perto do pilar. Começou ontem à noite.");
        await t.botao("Registrar", t.modal());
      } },
      { fala: "A ocorrência aparece na sua lista como Aberta. Você acompanha o andamento e a resposta da gestão por aqui.", acao: async (t) => { await t.apontar(t.p.locator(".ocorrencia").first()); await t.soltar(); } },
      { capitulo: "Visão do síndico", fala: "Agora, do lado do síndico. Ele vê as ocorrências de todos os moradores.", acao: async (t) => {
        await t.sair(); await t.entrar("Síndica"); await t.menu("Ocorrências");
      } },
      { fala: "Ao abrir uma ocorrência, ele muda o andamento e escreve a resposta ao morador.", acao: async (t) => {
        await t.clicar(t.p.locator(".ocorrencia", { hasText: "Vazamento na garagem" }));
        await t.escolher(t.modal().locator("select").first(), "em_andamento");
        await t.digitar(t.modal().locator("textarea"), "Obrigada pelo aviso! O zelador vai verificar ainda hoje.");
      } },
      { fala: "Com o botão Criar tarefa para a equipe, o problema vai direto para a agenda do zelador. Por fim, ele salva a resposta.", acao: async (t) => {
        await t.apontar(t.modal().getByRole("button", { name: "Criar tarefa para a equipe" })); await t.soltar();
        await t.botao("Salvar resposta", t.modal());
      } },
    ],
    encerramento: "Assim nada se perde no corredor: cada problema tem registro, responsável e resposta.",
    resumoTitulo: "Problema registrado",
    resumo: ["Ocorrências → Nova ocorrência", "Categoria, resumo, detalhes e foto", "Acompanhe a resposta da gestão"],
  },
  // ---------------------------------------------------------------- 5
  {
    id: "prestadores",
    grupo: "Moradores",
    papeis: ["todos", "prestador"],
    titulo: "Prestadores de serviço indicados pelos vizinhos",
    descricao: "Encontrar um profissional, pedir um horário e avaliar. E como o prestador publica trabalhos e agenda.",
    conta: "Morador",
    inicio: "/inicio",
    abertura: "Precisa de um eletricista, uma diarista ou um encanador de confiança? Neste vídeo você vai usar o mural de prestadores.",
    passos: [
      { capitulo: "Encontrar", fala: "Toque em Prestadores. Aqui estão os profissionais indicados e avaliados pelos moradores. Use a busca ou filtre por categoria.", acao: async (t) => {
        await t.menu("Prestadores");
        await t.digitar(t.p.getByPlaceholder("Buscar: eletricista, faxina, pintura…"), "eletricista");
      } },
      { fala: "Abra o perfil para ver a descrição, as fotos dos trabalhos e as avaliações dos vizinhos.", acao: async (t) => { await t.clicar(t.p.getByText("Diego Eletricista").first(), { depois: 900 }); } },
      { capitulo: "Pedir horário", fala: "Os horários livres do prestador aparecem aqui. Escolha um, toque em Solicitar e diga o que precisa.", acao: async (t) => {
        await t.clicar(t.p.locator(".horario.livre").first().getByRole("button", { name: "Solicitar" }));
        await t.digitar(t.p.getByPlaceholder("Ex.: trocar 3 tomadas e instalar luminária"), "Trocar o chuveiro e duas tomadas");
      } },
      { fala: "Toque em Enviar pedido. O prestador recebe o pedido e confirma o atendimento.", acao: async (t) => { await t.clicar(t.p.getByRole("button", { name: "Enviar pedido" })); } },
      { capitulo: "Avaliar", fala: "Depois do serviço, dê de uma a cinco estrelas e conte como foi. Isso ajuda os vizinhos a escolher.", acao: async (t) => {
        const est = t.modal().locator(".avaliar .estrelas button");
        if (await est.count()) await t.clicar(est.nth(4));
        await t.digitar(t.modal().getByPlaceholder("Conte como foi o serviço (opcional)"), "Pontual e caprichoso!");
        await t.esperar(400);
        await t.clicar(t.modal().getByLabel("Fechar"));
      } },
      { fala: "Conhece um bom profissional? Toque em Indicar prestador e compartilhe com o condomínio.", acao: async (t) => { await t.apontar(t.p.getByRole("button", { name: "Indicar prestador" })); await t.soltar(); } },
      { capitulo: "Para o prestador", fala: "E o prestador também pode se cadastrar. No painel dele, ele vê os pedidos e confirma ou recusa cada um.", acao: async (t) => {
        await t.sair(); await t.entrar("Prestador");
      } },
      { fala: "Em Minha agenda, ele publica os horários livres, e em Trabalhos publicados, as fotos dos serviços que já fez.", acao: async (t) => {
        await t.aba("Minha agenda"); await t.esperar(600);
        await t.aba("Trabalhos publicados");
      } },
    ],
    encerramento: "Profissionais de confiança, indicados por quem mora com você. Até o próximo vídeo!",
    resumoTitulo: "Prestadores de confiança",
    resumo: ["Busque e veja avaliações", "Peça um horário livre", "Avalie depois do serviço"],
  },
  // ---------------------------------------------------------------- 6
  {
    id: "sindico-configurar",
    grupo: "Síndico e gestão",
    papeis: ["gestao"],
    titulo: "Síndico: configurar o condomínio e aprovar os moradores",
    descricao: "Código de convite, aprovação de cadastros, papéis de cada pessoa e espaços com regras de reserva.",
    conta: "Síndica",
    inicio: "/inicio",
    abertura: "Este vídeo é para o síndico. Você vai preparar o condomínio no aplicativo em poucos minutos.",
    passos: [
      { capitulo: "Convite", fala: "Tudo começa em Gestão, na aba Condomínio e convite. Aqui está o código que os moradores usam para entrar.", acao: async (t) => { await t.menu("Gestão"); await t.aba("Condomínio e convite"); } },
      { fala: "Já vem uma mensagem pronta. Copie ou envie direto no grupo de WhatsApp do prédio.", acao: async (t) => { await t.apontar(t.p.getByText("Enviar no WhatsApp")); await t.soltar(); } },
      { capitulo: "Aprovar cadastros", fala: "Quem entra com o código fica pendente. Em Aprovar cadastros, confira o nome e a unidade e toque em Aprovar.", acao: async (t) => {
        await t.aba("Aprovar cadastros");
        await t.clicar(t.p.locator("tr", { hasText: "Eduardo" }).getByRole("button", { name: "Aprovar" }));
      } },
      { capitulo: "Papéis", fala: "Em Moradores e equipe você vê todos. Pelo lápis, muda o papel de alguém, por exemplo para subsíndico ou conselheiro, ou bloqueia o acesso.", acao: async (t) => {
        await t.aba("Moradores e equipe");
        await t.apontar(t.p.locator("tr", { hasText: "Bruno" }).getByTitle("Editar")); await t.soltar();
      } },
      { capitulo: "Espaços", fala: "Na aba Espaços, cadastre as áreas comuns. Vamos criar a academia.", acao: async (t) => {
        await t.aba("Espaços");
        await t.botao("Novo espaço");
        await t.digitar(t.modal().getByPlaceholder("Salão de festas"), "Academia");
      } },
      { fala: "Defina as regras de uso, a antecedência mínima, a duração máxima, e se as reservas precisam da sua aprovação.", acao: async (t) => {
        await t.digitar(t.modal().getByLabel("Regras de uso"), "Uso das 6h às 22h. Leve sua toalha.");
        await t.preencher(t.modal().getByLabel("Duração máxima (h)"), "2");
        await t.botao("Salvar", t.modal());
      } },
      { fala: "Em Envios WhatsApp, você confere cada aviso que saiu para os moradores. E em Plano e assinatura, acompanha o seu plano.", acao: async (t) => { await t.aba("Envios WhatsApp"); } },
    ],
    encerramento: "Pronto: condomínio configurado, moradores aprovados e espaços com regras claras.",
    resumoTitulo: "Condomínio pronto",
    resumo: ["Divulgue o código de convite", "Aprove os cadastros", "Cadastre os espaços e as regras"],
  },
  // ---------------------------------------------------------------- 7
  {
    id: "manutencao",
    grupo: "Síndico e gestão",
    papeis: ["gestao"],
    titulo: "Agenda de manutenção e aprovação de reservas",
    descricao: "Programar serviços que se repetem sozinhos, usando o checklist de manutenção obrigatória, e aprovar reservas.",
    conta: "Síndica",
    inicio: "/inicio",
    abertura: "Neste vídeo, o síndico vai programar a manutenção obrigatória do prédio e aprovar as reservas dos moradores.",
    passos: [
      { capitulo: "Agendar serviço", fala: "Em Agenda, toque em Agendar serviço.", acao: async (t) => { await t.menu("Agenda"); await t.botao("Agendar serviço"); } },
      { fala: "Use um modelo do checklist de manutenção. Ao escolher, o aplicativo já preenche o tipo e a repetição. Aqui, a limpeza da caixa d'água, que é semestral.", acao: async (t) => {
        await t.escolher(t.modal().locator("select").first(), { index: 1 });
      } },
      { fala: "Informe a empresa responsável, a data e o horário. Se o serviço for num espaço, ele pode bloquear as reservas nesse período.", acao: async (t) => {
        await t.digitar(t.modal().getByLabel("Responsável / empresa"), "Hidro Clean");
        await t.preencher(t.modal().getByLabel("Data"), dataDaqui(8));
      } },
      { fala: "Toque em Agendar. O aplicativo cria todas as datas da repetição de uma vez.", acao: async (t) => { await t.botao("Agendar", t.modal()); } },
      { capitulo: "Serviços programados", fala: "Na aba Serviços programados você vê os próximos serviços. A equipe marca como concluído quando termina.", acao: async (t) => { await t.aba("Serviços programados"); } },
      { capitulo: "Aprovar reservas", fala: "Em Aprovar reservas ficam os pedidos dos espaços que exigem aprovação. Abra o pedido e toque em Aprovar ou Recusar.", acao: async (t) => {
        await t.aba("Aprovar reservas");
        await t.clicar(t.p.locator(".lista-eventos li").first());
        await t.botao("Aprovar", t.modal());
      } },
    ],
    encerramento: "Com a manutenção programada, nada fica esquecido, e o síndico fica protegido.",
    resumoTitulo: "Manutenção em dia",
    resumo: ["Agende pelo modelo do checklist", "A repetição é automática", "Aprove as reservas pendentes"],
  },
  // ---------------------------------------------------------------- 8
  {
    id: "equipe-rotinas",
    grupo: "Equipe do condomínio",
    papeis: ["gestao"],
    titulo: "Equipe e rotinas: organizar as tarefas dos colaboradores",
    descricao: "Cadastrar colaboradores, criar rotinas com checklist, acompanhar a agenda do dia e o desempenho.",
    conta: "Síndica",
    inicio: "/inicio",
    abertura: "Neste vídeo você vai organizar o trabalho do porteiro, do zelador e da equipe de limpeza, com rotinas e checklist.",
    passos: [
      { capitulo: "Colaboradores", fala: "Abra Equipe e tarefas. Na aba Colaboradores, cadastre a equipe: próprios ou terceirizados, com função, escala e WhatsApp.", acao: async (t) => {
        await t.menu("Equipe e tarefas"); await t.aba("Colaboradores");
      } },
      { fala: "Se o colaborador tiver login no aplicativo, ligue a conta dele ao cadastro. Assim ele vê as próprias tarefas no celular.", acao: async (t) => {
        await t.clicar(t.p.getByLabel("Editar Antônio Ferreira"));
        await t.apontar(t.modal().getByLabel("Login no app (opcional)")); await t.soltar();
        await t.clicar(t.modal().getByLabel("Fechar"));
      } },
      { capitulo: "Rotinas", fala: "Rotina é uma tarefa que se repete. Toque em Nova rotina, dê um nome, o local e o responsável.", acao: async (t) => {
        await t.botao("Nova rotina");
        await t.digitar(t.modal().getByLabel("Nome da rotina"), "Limpar vidros da portaria");
        await t.digitar(t.modal().getByLabel("Local"), "Portaria");
        await t.escolher(t.modal().getByLabel("Responsável"), { label: "Maria das Graças — Auxiliar de limpeza" });
      } },
      { fala: "Escolha quando ela acontece: todo dia, em alguns dias da semana ou uma vez por mês, e o horário.", acao: async (t) => {
        await t.escolher(t.modal().getByLabel("Repete"), "semanal");
        await t.clicar(t.modal().getByRole("button", { name: "Seg", exact: true }), { depois: 300 });
        await t.clicar(t.modal().getByRole("button", { name: "Qua", exact: true }), { depois: 300 });
        await t.preencher(t.modal().getByLabel("Horário"), "15:00");
      } },
      { fala: "Monte o checklist do que precisa ser feito. Se quiser, exija uma foto para concluir. Depois, salve.", acao: async (t) => {
        await t.digitar(t.modal().getByPlaceholder("Novo item do checklist"), "Vidro da guarita"); await t.p.keyboard.press("Enter");
        await t.digitar(t.modal().getByPlaceholder("Novo item do checklist"), "Porta de entrada"); await t.p.keyboard.press("Enter");
        await t.marcar(t.modal().getByText("Exigir foto para concluir"));
        await t.botao("Salvar", t.modal());
      } },
      { fala: "Não quer começar do zero? Use as rotinas prontas: limpeza, lixo, ronda, bombas, extintores, piscina, jardim e outras.", acao: async (t) => {
        await t.aba("Rotinas");
        await t.apontar(t.p.getByRole("button", { name: "Usar rotinas prontas" })); await t.soltar();
      } },
      { capitulo: "Agenda do dia", fala: "Na Agenda do dia, as tarefas aparecem por colaborador: feitas, a fazer, atrasadas ou não feitas, com foto e observação.", acao: async (t) => {
        await t.aba("Agenda do dia"); await t.rolar(350);
      } },
      { capitulo: "Semana e desempenho", fala: "A aba Semana mostra o resumo de cada dia. E em Desempenho, você vê o percentual de tarefas cumpridas por colaborador.", acao: async (t) => {
        await t.rolar(-600); await t.aba("Semana"); await t.esperar(900); await t.aba("Desempenho");
      } },
      { fala: "Precisa de algo pontual, como trocar uma lâmpada? Use o botão Tarefa avulsa.", acao: async (t) => { await t.apontar(t.p.getByRole("button", { name: "Tarefa avulsa" })); await t.soltar(); } },
    ],
    encerramento: "Agora você sabe o que a equipe fez, em cada dia, sem precisar perguntar.",
    resumoTitulo: "Equipe organizada",
    resumo: ["Cadastre os colaboradores", "Crie rotinas com checklist e foto", "Acompanhe a agenda e o desempenho"],
  },
  // ---------------------------------------------------------------- 9
  {
    id: "minhas-tarefas",
    grupo: "Equipe do condomínio",
    papeis: ["equipe"],
    tela: "celular",
    titulo: "Minhas tarefas: para porteiros, zeladores e equipe",
    descricao: "Como o colaborador vê as tarefas do dia no celular e marca cada uma com checklist, foto e observação.",
    conta: "Zelador",
    inicio: "/inicio",
    abertura: "Este vídeo é para a equipe do condomínio. Você vai ver as suas tarefas do dia e marcar cada uma pelo celular.",
    passos: [
      { capitulo: "Minhas tarefas", fala: "Toque em Menu e depois em Minhas tarefas.", acao: async (t) => { await t.menu("Minhas tarefas"); } },
      { fala: "Aqui estão as suas tarefas de hoje, em ordem de horário. As vermelhas estão atrasadas.", acao: async (t) => { await t.apontar(t.p.locator(".tarefa").first()); await t.soltar(); } },
      { capitulo: "Registrar", fala: "Terminou uma tarefa? Toque em Registrar.", acao: async (t) => { await t.clicar(t.p.locator(".tarefa", { hasText: "Trocar lâmpada" }).getByRole("button", { name: "Registrar" })); } },
      { fala: "Quando a tarefa exige foto, tire a foto do serviço pronto. Escreva uma observação, se precisar.", acao: async (t) => {
        await t.apontar(t.modal().locator("input[type=file]"), { pausa: 300 }); await t.soltar();
        await t.modal().locator("input[type=file]").setInputFiles(FOTO);
        await t.digitar(t.modal().locator("textarea"), "Trocada por lâmpada de LED.");
      } },
      { fala: "Toque em Concluir tarefa. Pronto, ela fica marcada como feita, com o seu nome e o horário.", acao: async (t) => { await t.clicar(t.modal().getByRole("button", { name: "Concluir tarefa" }), { depois: 1000 }); } },
      { capitulo: "Não deu para fazer", fala: "Se não deu para fazer, toque em Registrar e depois em Não foi possível, explicando o motivo. A gestão fica sabendo na hora.", acao: async (t) => {
        await t.esperar(400);
      } },
      { fala: "Na aba Equipe hoje, você vê as tarefas de todos os colegas do dia.", acao: async (t) => { await t.aba("Equipe hoje"); } },
    ],
    encerramento: "Simples assim: o seu trabalho fica registrado, e a gestão vê tudo o que você fez.",
    resumoTitulo: "Tarefa feita",
    resumo: ["Menu → Minhas tarefas", "Registrar com checklist e foto", "Não deu? Explique o motivo"],
  },
  // ---------------------------------------------------------------- 10
  {
    id: "documentos",
    grupo: "Síndico e gestão",
    papeis: ["gestao", "todos"],
    titulo: "Documentos e vencimentos",
    descricao: "Guardar AVCB, seguro, contratos e atas, receber alerta antes de vencer e escolher o que os moradores veem.",
    conta: "Síndica",
    inicio: "/inicio",
    abertura: "AVCB vencido ou seguro atrasado podem dar muita dor de cabeça. Neste vídeo você vai organizar os documentos do condomínio.",
    passos: [
      { capitulo: "Situação", fala: "Em Documentos, cada documento mostra a validade: em dia, vencendo nos próximos sessenta dias, ou vencido. O aviso no topo mostra o que precisa de atenção.", acao: async (t) => { await t.menu("Documentos"); await t.apontar(t.p.locator(".alerta-erro")); await t.soltar(); } },
      { capitulo: "Novo documento", fala: "Para guardar um documento, toque em Novo documento, dê um nome e escolha a categoria.", acao: async (t) => {
        await t.botao("Novo documento");
        await t.digitar(t.modal().getByLabel("Nome"), "Contrato da jardinagem");
        await t.escolher(t.modal().getByLabel("Categoria"), "contrato");
      } },
      { fala: "Informe a validade e anexe o arquivo, em PDF ou foto.", acao: async (t) => {
        await t.preencher(t.modal().getByLabel("Validade"), dataDaqui(40));
        await t.apontar(t.modal().locator("input[type=file]")); await t.soltar();
        await t.modal().locator("input[type=file]").setInputFiles({ name: "contrato.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 demo") });
      } },
      { fala: "Convenção, regimento e atas podem ficar visíveis para os moradores. Contratos e apólices, só para a gestão. Depois, salve.", acao: async (t) => {
        await t.apontar(t.modal().getByText("Moradores podem ver este documento")); await t.soltar();
        await t.botao("Salvar", t.modal());
      } },
      { fala: "Os moradores encontram aqui só os documentos liberados, sempre na versão mais recente.", acao: async (t) => { await t.apontar(t.p.locator("tr", { hasText: "Regimento interno" })); await t.soltar(); } },
    ],
    encerramento: "Com os vencimentos à vista, você renova tudo com calma, antes do prazo.",
    resumoTitulo: "Documentos em dia",
    resumo: ["Guarde com validade e arquivo", "Alerta 60 dias antes de vencer", "Escolha o que os moradores veem"],
  },
  // ---------------------------------------------------------------- 11
  {
    id: "assinatura",
    grupo: "Síndico e gestão",
    papeis: ["gestao"],
    titulo: "Plano, assinatura e pagamento",
    descricao: "Acompanhar o uso do plano, pagar a mensalidade com PIX ou boleto e mudar de plano.",
    conta: "Síndica",
    inicio: "/inicio",
    preparar: async (p) => {
      await p.getByRole("button", { name: "Dono do app", exact: true }).click(); await p.waitForTimeout(1300);
      await p.evaluate(() => { location.hash = "/admin/financeiro"; }); await p.waitForTimeout(1000);
      await p.getByRole("button", { name: /Emitir cobranças/ }).click(); await p.waitForTimeout(1500);
      await p.locator("[aria-label=Sair]").first().click(); await p.waitForTimeout(800);
    },
    abertura: "Neste vídeo, o síndico vai ver o plano do condomínio, pagar a mensalidade e saber como mudar de plano.",
    passos: [
      { capitulo: "Uso do plano", fala: "Em Gestão, abra a aba Plano e assinatura. Aqui você vê o plano atual e quanto já usou dos limites, como unidades e avisos de WhatsApp.", acao: async (t) => { await t.menu("Gestão"); await t.aba("Plano e assinatura"); } },
      { capitulo: "Faturas", fala: "Mais abaixo ficam as faturas. Para pagar, use o PIX copia e cola, ou o link com boleto e cartão.", acao: async (t) => {
        await t.rolar(500);
        await t.apontar(t.p.getByRole("button", { name: "PIX" }).first()); await t.soltar();
      } },
      { fala: "Assim que o pagamento é confirmado, a fatura muda para paga sozinha. Não precisa mandar comprovante.", acao: async (t) => { await t.esperar(400); } },
      { capitulo: "Mudar de plano", fala: "Para mudar de plano, compare as opções e escolha a que serve melhor ao seu condomínio. No anual, você paga dez meses e leva doze.", acao: async (t) => { await t.rolar(700); } },
    ],
    encerramento: "Tudo transparente: plano, uso e faturas, no mesmo lugar.",
    resumoTitulo: "Assinatura em dia",
    resumo: ["Veja o uso dos limites", "Pague com PIX ou boleto", "Mude de plano quando quiser"],
  },
  // ---------------------------------------------------------------- 12
  {
    id: "administradora",
    grupo: "Administradora",
    papeis: ["administradora"],
    titulo: "Portal da administradora: toda a carteira numa tela",
    descricao: "Acompanhar vários condomínios, agenda consolidada, comunicado em massa, documentos e equipe.",
    conta: "Administradora",
    inicio: "",
    abertura: "Este vídeo é para administradoras. Você vai acompanhar todos os condomínios da sua carteira numa tela só.",
    passos: [
      { capitulo: "Carteira", fala: "Ao entrar, você cai na Carteira. Os números do topo somam tudo o que precisa de atenção em todos os prédios.", acao: async (t) => { await t.apontar(t.p.locator(".grade-kpi")); await t.soltar(); } },
      { fala: "Cada condomínio mostra o síndico, o plano e os alertas: cadastros e reservas para aprovar, ocorrências, tarefas da equipe sem registro e documentos vencidos.", acao: async (t) => { await t.apontar(t.p.locator(".condo-carteira").first()); await t.soltar(); } },
      { fala: "Para cadastrar um condomínio novo, use Cadastrar condomínio. Se o prédio já usa o aplicativo, o síndico digita o código da sua administradora.", acao: async (t) => { await t.apontar(t.p.getByRole("button", { name: "Cadastrar condomínio" })); await t.soltar(); } },
      { capitulo: "Agenda consolidada", fala: "Na Agenda consolidada, você vê as manutenções de todos os condomínios e as reservas esperando aprovação.", acao: async (t) => { await t.clicar(t.p.locator("nav button", { hasText: "Agenda consolidada" })); } },
      { capitulo: "Comunicado em massa", fala: "Com o Comunicado em massa, você publica o mesmo aviso em vários condomínios de uma vez, com WhatsApp opcional.", acao: async (t) => {
        await t.clicar(t.p.locator("nav button", { hasText: "Comunicado em massa" }));
        await t.digitar(t.p.getByLabel("Título"), "Feriado: atendimento fechado");
        await t.digitar(t.p.getByLabel("Texto"), "Na segunda-feira não haverá expediente na administradora.");
        await t.clicar(t.p.getByRole("button", { name: /Publicar em/ }));
      } },
      { capitulo: "Documentos", fala: "Em Documentos e vencimentos, ficam os AVCBs, seguros e laudos vencidos ou vencendo, de toda a carteira.", acao: async (t) => { await t.clicar(t.p.locator("nav button", { hasText: "Documentos e vencimentos" })); } },
      { capitulo: "Equipe", fala: "Em Equipe, adicione seus gerentes e assistentes pelo e-mail. Eles entram como gestão em todos os condomínios da carteira.", acao: async (t) => { await t.clicar(t.p.locator("nav button", { hasText: "Equipe" }).first()); } },
      { capitulo: "Abrir um condomínio", fala: "Para trabalhar num prédio, volte à Carteira e toque em Abrir condomínio. Você usa todas as telas de gestão daquele condomínio.", acao: async (t) => {
        await t.clicar(t.p.locator("nav button", { hasText: "Carteira" }));
        await t.clicar(t.p.locator(".condo-carteira").first().getByRole("button", { name: "Abrir condomínio" }), { depois: 1300 });
      } },
      { fala: "E para voltar ao portal, use Portal da administradora, no menu.", acao: async (t) => { await t.apontar(t.p.locator("nav button", { hasText: "Portal da administradora" })); await t.soltar(); } },
    ],
    encerramento: "Sua equipe para de caçar informação em dezenas de grupos. Tudo está aqui.",
    resumoTitulo: "Carteira sob controle",
    resumo: ["Pendências de todos os prédios", "Comunicado em massa", "Vencimentos e equipe num só lugar"],
  },
  // ---------------------------------------------------------------- 13
  {
    id: "admin-app",
    grupo: "Dono do app",
    papeis: ["dono"],
    titulo: "Administração do app: clientes, cobrança e vendas",
    descricao: "Para quem vende o app: painel de receita, clientes, cobrança automática, funil de vendas e planos.",
    conta: "Dono do app",
    inicio: "/admin",
    abertura: "Este vídeo é para o dono do aplicativo. Você vai ver como acompanhar clientes, cobranças e vendas.",
    passos: [
      { capitulo: "Painel", fala: "O Painel mostra a receita mensal recorrente, os clientes ativos, em teste e inadimplentes, e o que precisa de atenção.", acao: async (t) => { await t.esperar(1200); await t.rolar(300); await t.rolar(-300); } },
      { capitulo: "Clientes", fala: "Em Clientes ficam todos os condomínios. Abra um para ver a assinatura, as faturas, os usuários e o uso do aplicativo.", acao: async (t) => {
        await t.clicar(t.p.locator(".lateral nav button", { hasText: "Clientes" }));
        await t.clicar(t.p.locator("tr", { hasText: "Jardim das Flores" }), { depois: 900 });
      } },
      { fala: "Aqui você muda o plano, dá desconto, prorroga o teste ou suspende o acesso.", acao: async (t) => {
        await t.apontar(t.modal().locator("select").first()); await t.soltar();
        await t.apontar(t.modal().getByRole("button", { name: /Prorrogar teste/ })); await t.soltar();
        await t.apontar(t.modal().getByRole("button", { name: "Suspender" })); await t.soltar();
      } },
      { capitulo: "Financeiro", fala: "No Financeiro, o botão Emitir cobranças gera os boletos e PIX de todas as faturas abertas pelo Asaas. Quando o cliente paga, a baixa é automática.", acao: async (t) => {
        await t.p.keyboard.press("Escape"); await t.esperar(300);
        await t.clicar(t.p.locator(".lateral nav button", { hasText: "Financeiro" }));
        await t.clicar(t.p.getByRole("button", { name: /Emitir cobranças/ }), { depois: 1300 });
      } },
      { capitulo: "Vendas", fala: "Em Vendas, o funil mostra cada condomínio interessado, do primeiro contato ao fechamento. Os pedidos da página de planos caem aqui sozinhos.", acao: async (t) => { await t.clicar(t.p.locator(".lateral nav button", { hasText: "Vendas" })); } },
      { capitulo: "Planos", fala: "Em Planos e preços, você ajusta os valores e os limites de cada plano. E em Equipe, dá acesso ao seu time de vendas e suporte.", acao: async (t) => { await t.clicar(t.p.locator(".lateral nav button", { hasText: "Planos e preços" })); } },
    ],
    encerramento: "Com isso, você acompanha o seu negócio de ponta a ponta.",
    resumoTitulo: "Negócio sob controle",
    resumo: ["Receita e clientes no painel", "Cobrança automática pelo Asaas", "Funil de vendas e planos"],
  },
  // ---------------------------------------------------------------- 14
  {
    id: "jogos",
    grupo: "Moradores",
    papeis: ["todos", "equipe"],
    titulo: "Jogos do condomínio: aprender brincando",
    descricao: "Cinco jogos rápidos sobre convivência, lixo, economia e conflitos, com ranking entre vizinhos e selos.",
    conta: "Morador",
    inicio: "/inicio",
    abertura: "Que tal aprender a viver melhor em condomínio jogando? Neste vídeo você conhece a aba de jogos.",
    passos: [
      { capitulo: "Os jogos", fala: "No menu, toque em Jogos. São cinco jogos rápidos, cada um sobre um problema do dia a dia do prédio.", acao: async (t) => { await t.menu("Jogos"); await t.rolar(250); await t.rolar(-250); } },
      { fala: "Ao lado fica o ranking do condomínio, com o melhor resultado de cada vizinho, e os selos que você pode conquistar.", acao: async (t) => { await t.apontar(t.p.locator(".jg-ranking")); await t.soltar(); await t.apontar(t.p.locator(".jg-selos")); await t.soltar(); } },
      { capitulo: "Quiz", fala: "No Quiz do Bom Vizinho, escolha a melhor atitude em cada situação. Cada resposta traz uma dica prática e mostra qual parte do app ajuda.", acao: async (t) => {
        await t.clicar(t.p.locator(".jg-card", { hasText: "Quiz" }));
        await t.clicar(t.p.locator(".jg-opcao").nth(1), { depois: 1800 });
      } },
      { capitulo: "Coleta Certa", fala: "Na Coleta Certa, você corre contra o relógio para mandar cada item para a lixeira certa. Óleo e pilha vão para o descarte especial!", acao: async (t) => {
        await t.clicar(t.p.getByLabel("Voltar aos jogos"));
        await t.clicar(t.p.locator(".jg-card", { hasText: "Coleta" }));
        for (let i = 0; i < 3; i++) { await t.clicar(t.p.locator(".jg-lixeira").nth(i + 1), { depois: 1500 }); }
      } },
      { capitulo: "Detetive e Mediador", fala: "No Detetive da Economia, você investiga o que é desperdício de água e luz. E no Mediador de Conflitos, escolhe como agir com o vizinho e vê a harmonia do prédio subir ou cair.", acao: async (t) => {
        await t.clicar(t.p.getByLabel("Voltar aos jogos"));
        await t.clicar(t.p.locator(".jg-card", { hasText: "Detetive" }));
        await t.clicar(t.p.locator(".jg-pista").first());
        await t.clicar(t.p.locator(".jg-pop-botoes button").first(), { depois: 1500 });
        await t.clicar(t.p.locator(".jg-pop > .jg-botao"));
      } },
      { capitulo: "Desafio", fala: "No fim de cada jogo, você vê os pontos e a sua posição no ranking. E pode desafiar os vizinhos no chat do condomínio!", acao: async (t) => {
        await t.clicar(t.p.getByLabel("Voltar aos jogos"));
        await t.clicar(t.p.locator(".jg-card", { hasText: "Mediador" }));
        await t.clicar(t.p.locator(".jg-opcao").first(), { depois: 1300 });
      } },
    ],
    encerramento: "Divirta-se, aprenda e ajude o seu condomínio a ser um lugar melhor!",
    resumoTitulo: "Bora jogar!",
    resumo: ["Cinco jogos de dois a três minutos", "Dicas práticas a cada resposta", "Ranking entre vizinhos e selos"],
  },
];
