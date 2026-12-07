# Condomínio Fácil

App (web + celular, instalável como PWA) para a vida em condomínio, feito
a partir do checklist de funções do **síndico**, dos **moradores** e da
**administradora**.

| Módulo | O que faz |
|---|---|
| **Login e cadastro** | Conta com e-mail e senha (Supabase Auth, senhas com hash bcrypt), recuperação de senha por e-mail, senha mínima de 8 caracteres com letras e números. Morador entra com **código de convite** e fica pendente até o síndico aprovar. |
| **Papéis** | Síndico, subsíndico, administradora, conselheiro, morador, inquilino, portaria, funcionário e prestador. Cada um vê só o que o papel permite — **regra aplicada no banco de dados** (Row Level Security), não só na tela. |
| **Início** | Próximos 7 dias, comunicados, suas reservas; para a gestão: cadastros, reservas e ocorrências pendentes. |
| **Comunicados** | Gestão publica, fixa no topo e (opcional) dispara para o WhatsApp. |
| **Agenda das áreas comuns** | Reserva de salão, churrasqueira, piscina, quadra… com antecedência mínima, duração máxima, aprovação opcional e bloqueio de conflito. **Agenda de serviços** (limpeza, manutenção, dedetização, inspeções) com repetição e **modelos do checklist de manutenção obrigatória** (caixa d'água semestral, elevadores mensal, extintores anual, SPDA…). Serviço pode bloquear reservas do espaço. |
| **Chat interno** | Canal geral do condomínio, conversas diretas (morador ↔ síndico/portaria/vizinho) e grupos (conselho, bloco A…). Tempo real. **Integração com WhatsApp**: a mensagem chega no WhatsApp cadastrado e a resposta dada no WhatsApp volta para o chat do app. |
| **Câmeras** | Mosaico 1×/2×/3×, tela cheia, HLS ao vivo, MJPEG, snapshot ou iframe do DVR. Portaria/gestão veem todas; moradores só as liberadas. |
| **Prestadores** | Moradores indicam e avaliam profissionais (estrelas + comentário, selo "vizinho"). **Prestadores se cadastram**, publicam fotos dos trabalhos e **horários livres**; moradores pedem um horário e o prestador confirma ou recusa. |
| **Ocorrências** | Morador registra problema com foto; gestão responde, muda o andamento e pode **transformar em tarefa da equipe** com um clique. |
| **Equipe e tarefas** | Cadastro dos **colaboradores** do condomínio (porteiros, zelador, limpeza, jardinagem, vigia; próprios ou terceirizados), com jornada, dias de trabalho e WhatsApp. **Rotinas** que se repetem (todo dia, dias da semana ou uma vez por mês) com horário, checklist e foto obrigatória opcional, mais **12 rotinas prontas** (limpeza do hall, lixo, ronda, hidrômetro, bombas, extintores, gerador, garagem, piscina, jardim…). **Agenda do dia** agrupada por colaborador, visão da **semana** e painel de **desempenho** (% de cumprimento, sem registro, não feitas com justificativa). O colaborador com login vê **Minhas tarefas** no celular e marca cada uma com checklist, foto e observação. Moradores não veem este módulo. |
| **Documentos** | AVCB, seguro, contratos, laudos, convenção, regimento e atas, com **alerta de vencimento** (60 dias antes). A gestão escolhe quais os moradores podem ver. |
| **Portal da administradora** | Para administradoras com vários condomínios: **carteira** com o que precisa de atenção em cada um (cadastros e reservas para aprovar, ocorrências abertas, tarefas da equipe sem registro, documentos vencidos, situação da assinatura), **agenda consolidada** de serviços, **comunicado em massa** (com WhatsApp opcional), **documentos e vencimentos** de toda a carteira e **equipe** (dono, gerente, assistente). A administradora cadastra condomínios novos ou o síndico vincula a dele com um código; quem é da equipe entra automaticamente como gestão em cada condomínio da carteira, e o síndico pode desfazer o vínculo quando quiser. |
| **Gestão** | Aprovar/bloquear cadastros, mudar papéis, cadastrar espaços, código de convite com mensagem pronta para WhatsApp, histórico de envios WhatsApp, **plano e assinatura** do condomínio. |
| **Administração do app (SaaS)** | Para você, dono do app, vender a vários condomínios: painel com MRR, clientes, faturas e inadimplência, funil de vendas (kanban), planos e preços, equipe (dono, vendas, suporte). Página pública de planos com formulário que cai direto no funil. |

Plano comercial completo (público, preços, canais, roteiro de vendas,
projeção): [`docs/plano-de-vendas.md`](docs/plano-de-vendas.md).

---

## 1. Testar agora (modo demonstração)

Sem configurar nada, o app abre em **modo demonstração**, com um
condomínio de exemplo e dados salvos só no navegador.

```bash
cd condominio-app
npm install
npm run dev
```

Na tela de login há botões para entrar como **Síndica**, **Morador**,
**Portaria**, **Zelador** (vê "Minhas tarefas"), **Administradora** (abre o
portal com 3 condomínios na carteira), **Prestador**, **Sem condomínio** ou
**Dono do app** (senha de todas: `demo1234`). A página pública de planos fica em
`#/planos` (link "Conheça os planos e preços" no login). Os envios de WhatsApp são simulados e aparecem em
Gestão → Envios WhatsApp.

> O modo demonstração **não tem segurança** e não deve receber dados
> reais. Ele some sozinho quando o Supabase é configurado.

---

## 2. Banco de dados e login (Supabase)

1. Crie um projeto em https://supabase.com.
2. **SQL Editor → New query** → cole todo o `supabase/schema.sql` → **Run**.
   Isso cria tabelas, regras de acesso (RLS), gatilhos, funções, o
   tempo real do chat e o bucket de fotos.
3. **Authentication → Providers → Email**: deixe **Confirm email** ligado.
4. **Authentication → Policies / Password**: senha mínima **8**, exigir
   letras e números e, se o plano permitir, **Leaked password protection**.
5. **Authentication → URL Configuration**: em *Site URL* coloque o
   endereço do app (ex.: `https://condominio.vercel.app`), para os links
   de confirmação e de "esqueci minha senha" voltarem para o app.
6. **Authentication → Emails**: traduza os modelos de e-mail para
   português e, em produção, configure um SMTP próprio (o envio padrão do
   Supabase tem limite baixo por hora).
7. **Project Settings → API**: copie a *Project URL* e a *anon public key*.

```bash
cp .env.example .env
# preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev
```

O primeiro usuário cria a conta e escolhe **Cadastrar meu condomínio**:
vira síndico e recebe o código de convite para os moradores.

### Por que é seguro mesmo com a chave "anon" no navegador

A chave anônima só permite o que as políticas do `schema.sql` deixam. Os
testes feitos neste projeto confirmam, por exemplo, que:

- um morador **não** vê o WhatsApp/e-mail de outros moradores (só a gestão vê);
- quem não é do condomínio não lê nada dele (mensagens, câmeras, membros);
- morador pendente não vê nada até ser aprovado;
- ninguém altera o próprio papel (não dá para se autopromover a síndico);
- morador só pode **cancelar** a própria reserva, não aprová-la;
- só a gestão responde ocorrências e publica comunicados;
- câmeras não liberadas não chegam ao celular do morador;
- reservas em conflito são recusadas pelo próprio banco.

---

## 3. Publicar (Vercel)

1. Na Vercel: **Add New → Project** → importe este repositório.
2. Em **Root Directory** escolha **`condominio-app`** (o app da confecção
   continua na raiz, separado).
3. Em **Environment Variables**: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. **Deploy**. No celular, abra o endereço e use "Adicionar à tela inicial".

---

## 4. WhatsApp (API oficial da Meta — WhatsApp Cloud API)

Como funciona:

```
App (chat/comunicado) ──► Edge Function whatsapp-notify ──► WhatsApp do morador
WhatsApp do morador (responde) ──► Meta ──► Edge Function whatsapp-webhook ──► chat do app
```

- Só recebe quem **cadastrou o número e marcou a autorização** (LGPD e
  regra da Meta). A pessoa pode desligar em *Meu perfil*.
- Conversa **direta**: o aviso vai para o outro participante.
  **Geral/grupos**: só a gestão pode disparar (evita spam no prédio todo).
- Resposta no WhatsApp entra na mesma conversa; se era um aviso de grupo
  ou comunicado, entra no privado com quem enviou o aviso.
- Confirmações de **entregue/lido** aparecem em Gestão → Envios WhatsApp.
- O token da Meta fica só no servidor (secrets do Supabase), nunca no navegador.

### 4.1 Criar o número na Meta

1. Crie uma conta em https://business.facebook.com e verifique a empresa.
2. Em https://developers.facebook.com → **Criar app** → tipo *Empresa* →
   adicione o produto **WhatsApp**.
3. Em **WhatsApp → Configuração da API**, adicione o número de telefone do
   condomínio/administradora (precisa ser um número que **não** esteja em uso
   no WhatsApp comum). Anote o **Phone number ID**.
4. Gere um **token permanente**: Configurações do negócio → Usuários do
   sistema → criar usuário *Admin* → gerar token com as permissões
   `whatsapp_business_messaging` e `whatsapp_business_management`.
5. Em **WhatsApp → Modelos de mensagem**, crie o modelo
   **`aviso_condominio`**, categoria *Utilidade*, idioma **Português (BR)**:

   ```
   {{1}} — nova mensagem de {{2}}:
   {{3}}
   Responda aqui ou abra o app do condomínio.
   ```

   Aguarde a aprovação (normalmente minutos). Sem modelo aprovado a Meta
   só permite mensagens dentro de 24 h da última mensagem do morador.

### 4.2 Publicar as funções no Supabase

```bash
npm i -g supabase
supabase login
supabase link --project-ref SEU_PROJECT_REF

supabase secrets set \
  WHATSAPP_TOKEN=token_permanente \
  WHATSAPP_PHONE_NUMBER_ID=123456789 \
  WHATSAPP_APP_SECRET=chave_secreta_do_app_meta \
  WHATSAPP_VERIFY_TOKEN=uma_frase_qualquer_que_voce_inventa \
  WHATSAPP_TEMPLATE=aviso_condominio \
  WHATSAPP_TEMPLATE_LANG=pt_BR

supabase functions deploy whatsapp-notify
supabase functions deploy whatsapp-webhook --no-verify-jwt
```

(`WHATSAPP_APP_SECRET` fica no painel do app da Meta → Configurações → Básico.)

### 4.3 Ligar o webhook (respostas e confirmações de leitura)

No app da Meta → **WhatsApp → Configuração → Webhook**:

- **URL de retorno**: `https://SEU_PROJECT_REF.supabase.co/functions/v1/whatsapp-webhook`
- **Token de verificação**: o mesmo `WHATSAPP_VERIFY_TOKEN`
- Assine o campo **messages**.

Pronto: mensagens com "avisar no WhatsApp" marcado chegam no celular, e a
resposta da pessoa aparece no chat com o ícone de celular.

**Custos**: a Meta cobra por conversa iniciada pela empresa (modelos de
utilidade custam alguns centavos de real cada). Confira a tabela atual de
preços da Meta para o Brasil.

---

## 5. Câmeras

Navegadores não abrem RTSP (o formato da maioria dos DVRs e câmeras IP).
Opções, da mais simples para a mais completa:

1. **Nuvem do fabricante** (Intelbras, Hikvision, etc.): se ela gerar um
   link de compartilhamento ou uma página, cadastre como **iframe**.
2. **Snapshot**: muitas câmeras têm uma URL de foto JPG; cadastre como
   **Foto atualizada** (atualiza a cada 5 s).
3. **Gateway RTSP → HLS** (recomendado para vídeo ao vivo): instale o
   [MediaMTX](https://github.com/bluenviron/mediamtx) ou o
   [go2rtc](https://github.com/AlexxIT/go2rtc) num mini-PC/Raspberry na rede
   do condomínio, aponte para os RTSP das câmeras e publique com **HTTPS**
   (ex.: via Cloudflare Tunnel). Cadastre a URL `.../index.m3u8` como **HLS**.

Boas práticas (LGPD): libere aos moradores só câmeras de áreas comuns
(portaria, playground, garagem), nunca portas de unidades; proteja o
gateway com autenticação ou tokens; informe no regimento que há
monitoramento.

---

## 6. Vender para vários condomínios (módulo SaaS)

Cada condomínio é um **cliente** com uma **assinatura** (plano, status,
valor, vencimento). Tudo fica no mesmo banco, isolado por condomínio
pelas regras de acesso (RLS).

### 6.1 Tornar-se dono da plataforma

Crie sua conta normalmente pelo app e rode, uma vez, no SQL Editor:

```sql
insert into admins_plataforma (user_id, papel)
select id, 'dono' from auth.users where email = 'seu@email.com';
```

Depois, ao entrar, aparece **Administração do app** no menu (ou acesse
`#/admin`). Em *Equipe* você adiciona vendedores (`vendas`) e suporte
(`suporte`) pelo e-mail — a pessoa precisa ter conta criada antes.

| Papel | Pode |
|---|---|
| dono | tudo, inclusive editar planos e a equipe |
| vendas | funil, criar clientes, ver assinaturas e faturas |
| suporte | ver clientes, uso e aprovar usuários |

> **Privacidade:** a equipe da plataforma **não lê** mensagens, câmeras
> nem reservas dos condomínios — vê só números de uso (unidades,
> usuários ativos, última atividade, avisos de WhatsApp no mês).

### 6.2 Planos e limites

| Plano | Mensal | Unidades | Câmeras | Avisos WhatsApp/mês |
|---|---|---|---|---|
| Essencial | R$ 149 | 60 | — | — |
| Profissional | R$ 299 | 200 | 8 | 1.000 |
| Premium | R$ 549 | 500 | ilimitado | 5.000 |
| Administradoras | sob consulta | — | — | — |

Anual = 10 mensalidades (2 meses grátis). Preços e limites são editáveis
em *Administração → Planos e preços*. Os limites são aplicados **no
banco** (gatilhos impedem aprovar morador acima do limite de unidades ou
cadastrar câmera além do plano) e na função de WhatsApp (responde 402
quando o plano não inclui ou a cota do mês acabou).

### 6.3 Teste grátis e bloqueio

- Condomínio criado pelo próprio síndico ganha **14 dias de teste** no
  Profissional.
- Liberado enquanto a assinatura está **ativa**, **inadimplente** (aviso
  na tela) ou **em teste** dentro do prazo.
- Teste vencido, suspensa ou cancelada → o app mostra a tela de bloqueio;
  o síndico vê os planos e pede a contratação (vira oportunidade no funil).
  Os dados **não são apagados**.
- Marcar uma fatura como **paga** reativa a assinatura automaticamente.

### 6.4 Faturas e inadimplência

Em *Financeiro*, "Gerar faturas do mês" cria uma fatura por assinatura
ativa (sem duplicar). "Atualizar inadimplência" marca como inadimplente
quem tem fatura vencida há mais de 5 dias. Para automatizar, ative a
extensão **pg_cron** no Supabase (Database → Extensions) e agende:

```sql
select cron.schedule('faturas-mensais', '0 6 1 * *',
  $$ select gerar_faturas(date_trunc('month', now())::date) $$);
select cron.schedule('inadimplencia-diaria', '0 7 * * *',
  $$ select atualizar_inadimplencia() $$);
```

> Pelo app, só admins da plataforma podem chamar essas funções. Pelo
> pg_cron (sem usuário logado) elas rodam como `postgres`; como o
> `revoke ... from public` impede chamadas anônimas pela API, isso é seguro.

Com o gateway configurado (próxima seção), a geração e a emissão das
cobranças podem ser feitas juntas pelo agendamento mensal da seção 6.6.

### 6.5 Página pública e WhatsApp de vendas

`#/planos` mostra planos, recursos e um formulário "Quero uma
demonstração", que cai em *Vendas* como **Novo contato** (origem *site*).
Configure o número do seu WhatsApp comercial em `.env`:

```
VITE_WHATSAPP_VENDAS=5511999999999
```

Ele é usado nos botões "Falar com vendas" e quando um síndico pede para
contratar.

### 6.6 Cobrança automática (gateway Asaas)

O app emite a cobrança de cada fatura no **Asaas**: o síndico paga por
**boleto, PIX ou cartão** numa página do Asaas, e quando o pagamento é
confirmado o Asaas avisa o app (webhook), que **dá baixa na fatura sozinho**.
Uma assinatura inadimplente ou suspensa **volta a ficar ativa**.

| Onde | O que aparece |
|---|---|
| *Administração → Financeiro* | "Emitir cobranças" (todas as faturas em aberto do mês), e em cada fatura: **Cobrar**, abrir a página de pagamento, copiar o PIX, consultar a situação no Asaas, cancelar a cobrança |
| *Gestão → Plano e assinatura* (síndico) | Botões **Pagar** (página do Asaas) e **PIX** (copia e cola) |
| Modo demonstração | Tudo simulado no navegador, com o botão **Simular pagamento** |

**Peças:**

- `supabase/functions/cobranca`: emite, consulta e cancela cobranças, e faz o ciclo mensal. Só admins da plataforma ou o agendamento podem usá-la. A chave do Asaas fica no servidor.
- `supabase/functions/cobranca-webhook`: recebe os avisos do Asaas.
  - Confere o token do aviso.
  - **Confirma a situação consultando a API do Asaas**, em vez de confiar no corpo do aviso.
  - Ignora avisos repetidos ou fora de ordem: um "vencido" atrasado não desfaz um pagamento.
- `supabase/functions/_shared/asaas.ts`: o cliente da API, com testes em `asaas_test.ts`.

#### Passo a passo

1. **Crie a conta** em [asaas.com](https://www.asaas.com). Para testar sem dinheiro de verdade, use o **sandbox** ([sandbox.asaas.com](https://sandbox.asaas.com)). Sandbox e produção têm contas e chaves separadas.
2. **Gere a chave de API** em *Integrações → Chaves de API*. Ela começa com `$aact_hmlg_` no sandbox e `$aact_prod_` em produção.
3. **Guarde os secrets no Supabase.** O webhook token pode ser qualquer texto aleatório de 32 caracteres ou mais, diferente da chave de API:
   ```bash
   supabase secrets set ASAAS_API_KEY='$aact_hmlg_...' ASAAS_AMBIENTE=sandbox \
     ASAAS_WEBHOOK_TOKEN="$(openssl rand -hex 24)" COBRANCA_CRON_TOKEN="$(openssl rand -hex 24)"
   # opcionais: multa (%) e juros ao mês (%) em atraso; "nao" para o Asaas não enviar e-mail/SMS ao cliente
   supabase secrets set ASAAS_MULTA=2 ASAAS_JUROS=1 ASAAS_NOTIFICACOES=sim
   ```
   Use aspas simples na chave: o `$` faz parte dela.
4. **Publique as funções:**
   ```bash
   supabase functions deploy cobranca
   supabase functions deploy cobranca-webhook --no-verify-jwt
   ```
5. **Cadastre o webhook no Asaas** em *Integrações → Webhooks → Cobranças*:
   - URL: `https://SEU-PROJETO.supabase.co/functions/v1/cobranca-webhook`
   - Token de autenticação: o mesmo valor de `ASAAS_WEBHOOK_TOKEN`
   - Eventos: todos os de cobrança (`PAYMENT_*`)
   - Fila ativada
6. **Cadastre o CNPJ de cada condomínio** em *Clientes → Assinatura*. O Asaas exige CNPJ (ou CPF) para emitir a cobrança. Sem ele, o app avisa qual cliente falta cadastrar.
7. **Teste no sandbox:** gere as faturas do mês e clique em **Emitir cobranças**. No painel do sandbox do Asaas, marque a cobrança como recebida. A fatura deve aparecer como **paga** no app em alguns segundos.
8. **Vá para produção:** troque `ASAAS_API_KEY` pela chave de produção, defina `ASAAS_AMBIENTE=producao` e cadastre o webhook também na conta de produção.

#### Automatizar o mês

Com as extensões **pg_cron** e **pg_net** ativas (Database → Extensions),
guarde o `COBRANCA_CRON_TOKEN` no Vault e agende:

```sql
select vault.create_secret('o-mesmo-valor-do-COBRANCA_CRON_TOKEN', 'cobranca_cron_token');

-- dia 1, 9h (UTC): gera as faturas do mês e emite as cobranças
select cron.schedule('cobranca-mensal', '0 9 1 * *', $$
  select net.http_post(
    url     := 'https://SEU-PROJETO.supabase.co/functions/v1/cobranca',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer SUA_ANON_KEY',
      'x-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'cobranca_cron_token')),
    body    := '{"acao":"ciclo_mensal"}'::jsonb);
$$);
-- todo dia: marca inadimplentes (fatura vencida há mais de 5 dias)
select cron.schedule('inadimplencia-diaria', '0 10 * * *', $$ select atualizar_inadimplencia() $$);
```

Com isso, o agendamento `faturas-mensais` da seção 6.4 deixa de ser necessário.
Se o seu projeto usa as chaves novas do Supabase (`sb_publishable_…`), o
cabeçalho `Authorization` acima não passa pela verificação de JWT: publique
`cobranca` com `--no-verify-jwt`. É seguro, porque a função confere por
conta própria quem está chamando: um admin logado ou o `x-cron-token`.

- **Notas fiscais e avisos ao cliente:** o próprio Asaas pode emitir a nota fiscal de serviço e enviar lembretes por e-mail, SMS ou WhatsApp. Configure isso no painel do Asaas.
- **Banco que já existia antes desta versão:** rode `supabase/migracoes/2026-12-gateway-pagamento.sql` no SQL Editor. Ele acrescenta as colunas e a tabela de eventos.

---

## 6.7 Equipe, tarefas e administradoras

**Atualizando um banco que já existia:** rode
`supabase/migracoes/2026-12-equipe-administradora.sql` no SQL Editor (pode
rodar mais de uma vez). Quem instala do zero já recebe tudo pelo `schema.sql`.

**Colaboradores e rotinas**

1. Em *Equipe e tarefas → Colaboradores*, cadastre a equipe.
2. Para o colaborador marcar as tarefas pelo celular, ele cria conta no app e
   entra com o código de convite como **Portaria** ou **Funcionário(a)**. Depois
   que você aprovar, ligue o login dele ao cadastro (campo *Login no app*).
3. Em *Rotinas*, use **Usar rotinas prontas** ou crie as suas. Cada rotina
   aparece sozinha na agenda dos dias certos; não é preciso criar uma por dia.
4. Tarefa avulsa (ex.: trocar uma lâmpada): botão **Tarefa avulsa**, ou
   **Criar tarefa para a equipe** dentro de uma ocorrência.

Regras garantidas pelo banco: só a gestão cria e edita colaboradores, rotinas
e tarefas; a equipe (gestão, portaria, funcionários) registra execuções;
moradores não veem nada do módulo; não dá para registrar um dia que ainda não
chegou; tarefa com foto obrigatória não fecha sem foto; "não feita" exige
justificativa; cada rotina tem um único registro por dia.

**Administradora**

- A administradora cria a conta dela no app e escolhe **Sou administradora**
  no primeiro acesso. Ela cai no **portal** (`#/adm`).
- Condomínio novo: *Carteira → Cadastrar condomínio* (14 dias de teste
  grátis, como no cadastro feito pelo síndico).
- Condomínio que já usa o app: o síndico vai em *Gestão → Administradora* e
  digita o código que a administradora vê em *Dados e código*. Só síndico ou
  subsíndico vincula; síndico ou dono/gerente da administradora desvincula.
- Quem está na equipe da administradora vira membro "Administradora" (gestão)
  de cada condomínio da carteira, automaticamente: entra quando alguém é
  adicionado ou um condomínio é vinculado, e sai quando é removido ou o vínculo
  é desfeito. Isso é feito por gatilhos no banco.
- A assinatura continua sendo **por condomínio** (cada um tem o seu plano). Para
  vender à administradora com desconto de volume, ajuste o valor de cada
  condomínio em *Administração do app → Clientes*. Lá aparece "via
  *nome da administradora*" ao lado de cada condomínio da carteira.

---

## 6.8 Tutoriais em vídeo

São 14 vídeos curtos, entre 45 s e 1min30, narrados em português, que mostram cada
função do app passo a passo. Eles estão em `public/tutoriais/`.

Onde aparecem:
- no menu de quem entrou, em **Tutoriais em vídeo**. Em "Para você" ficam os vídeos do papel da pessoa: morador, síndico, equipe, administradora ou dono;
- no portal da administradora e no painel do prestador;
- numa página pública em `#/tutoriais`, com link na tela de entrada.

Cada vídeo tem capítulos clicáveis e legendas.

Os vídeos são gravados automaticamente a partir do modo demonstração, e a voz é
sintética, gerada no próprio computador. Quando uma tela mudar, rode de novo
`node tutoriais/gravador.cjs`. O passo a passo está em [`tutoriais/README.md`](tutoriais/README.md).

## 6.9 Jogos do condomínio

O menu **Jogos** tem cinco jogos rápidos, de 1 a 3 minutos cada. Todos são sobre problemas
reais de quem mora em condomínio, e cada resposta ensina algo prático:

| Jogo | O que ensina |
|---|---|
| 🧠 Quiz do Bom Vizinho | Barulho, garagem, pets, obras, mudança, assembleia. Cada resposta mostra qual função do app ajuda |
| ♻️ Coleta Certa | Separação do lixo contra o relógio, incluindo descarte especial (óleo, pilha, lâmpada, remédio) |
| 🔍 Detetive da Economia | Achar desperdício de água e luz no apartamento e nas áreas comuns, o que reduz a taxa do condomínio |
| 🕊️ Mediador de Conflitos | Escolher como agir em 7 conflitos clássicos, com um medidor de "harmonia do prédio" |
| 🧩 Memória das Soluções | Jogo da memória que liga cada problema à solução no app |

Há também cinco **passatempos**, para distrair e fazer o morador voltar todo dia:

| Passatempo | Mecânica |
|---|---|
| 🔤 Palavra do Dia | Uma palavra de 5 letras por dia, a mesma para todo o prédio, com 6 tentativas. Tem sequência de dias 🔥 e um atalho na tela inicial |
| 🔎 Caça-Palavras do Condomínio | Grade 10×10 nova a cada partida, com 8 palavras do condomínio |
| 💡 Apaga-Luz | Reflexo: apagar luzes esquecidas sem incomodar quem está em casa, antes que "a conta" estoure |
| 🚰 Encanador do Prédio | Girar canos para levar a água da caixa d'água ao apartamento, em 3 níveis gerados na hora |
| 📦 Portaria Express | Arcade: pegar encomendas com o carrinho e desviar do entulho |

O ranking do condomínio soma o melhor resultado de cada morador em cada jogo, no
mês ou desde sempre. Há também 10 selos para conquistar. No fim de cada jogo, um
botão posta um desafio no chat geral.

As pontuações ficam na tabela `jogo_partidas` (`supabase/migracoes/2026-12-jogos.sql`):
- cada pessoa só registra as próprias partidas;
- só os vizinhos do mesmo condomínio veem o ranking;
- a pontuação não pode ser alterada depois de registrada.

## 6.10 Minha pasta (contas, agenda e documentos do morador)

Cada pessoa tem uma pasta **privada** no menu **Minha pasta**:

- **Contas da casa:** condomínio, água, luz, gás, internet, celular/TV, IPTU, aluguel, seguro. Cada conta tem valor, vencimento, código de barras ou PIX copia e cola (copia com um toque), boleto anexado e situação: *vence em N dias*, *vence hoje*, *vencida há N dias* ou *paga em DD/MM*. Ao **marcar como paga** dá para anexar o comprovante; se a conta é fixa, a do mês seguinte é criada sozinha. Navegação por mês, com o total a pagar, o total pago e as vencidas.
- **Documentos:** planta do imóvel, escritura, contratos, documentos pessoais (RG, CNH), veículo, garantias e notas, manuais, seguros, saúde e pet. PDF ou foto, com validade opcional e aviso 30 dias antes de vencer.
- **Lembrete no Início** quando há conta vencida ou vencendo em até 3 dias.

**Privacidade:** as tabelas `minhas_contas` e `meus_documentos` só têm política para o próprio dono (`user_id = auth.uid()`). Síndico, administradora e equipe da plataforma não leem. Os arquivos vão para o bucket **`privado`** (não público), na pasta do usuário, e o app abre cada um com um link assinado que vale 5 minutos.

- **Agenda:** compromissos pessoais (consulta, técnico, entrega, aniversário) com horário ou dia inteiro, local e lembrete, junto com os vencimentos das contas. No Início aparece o aviso dos compromissos de hoje e amanhã.

### Ligação com o Google Agenda (nos dois sentidos)

Na aba **Agenda**, o morador toca em **Conectar com Google** e autoriza. A partir daí:

- o que ele marca no app vai para o Google Agenda dele, já com o lembrete, e o celular avisa pelo app do Google;
- os vencimentos das contas também vão (dia inteiro, aviso às 9h da véspera; ficam verdes quando pagas);
- o que ele marca, muda ou apaga no Google aparece, muda ou some no app;
- editar ou excluir no app também edita ou exclui no Google.

A sincronização roda ao abrir a agenda, depois de cada alteração e a cada 15 minutos pelo agendamento. Sem a conexão ativada, cada compromisso tem o botão **Adicionar ao Google**, que não precisa de configuração.

**Como ativar (uma vez, pelo dono do app):**

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto e ative a **Google Calendar API**.
2. Em **Tela de consentimento OAuth**, escolha *Externo* e preencha nome, e-mail e domínio do app. Adicione os escopos `openid`, `email` e `.../auth/calendar.events`.
3. Em **Credenciais → Criar ID do cliente OAuth → Aplicativo da Web**, coloque em *URIs de redirecionamento autorizados*: `https://<PROJETO>.supabase.co/functions/v1/google-agenda`.
4. Grave os secrets e publique a função:
   ```bash
   supabase secrets set GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... GOOGLE_CRON_TOKEN=$(openssl rand -hex 24) APP_URL=https://seu-app.com.br
   supabase functions deploy google-agenda --no-verify-jwt
   ```
   O `--no-verify-jwt` é necessário porque o retorno do Google chega sem login. As ações do app conferem o usuário dentro da função.
5. Agende a sincronização a cada 15 minutos (SQL no fim de `supabase/migracoes/2026-12-minha-agenda.sql`, com `pg_cron` e `pg_net`).

Enquanto o app estiver em **modo de teste** no Google, só os e-mails cadastrados como *usuários de teste* (até 100) conseguem conectar. Para liberar a todos, peça a **verificação do app** ao Google (o escopo de agenda é "sensível"; leva alguns dias e pede página de privacidade).

**Segurança:** o token do Google fica na tabela `google_conexoes`, e o navegador não tem permissão de ler essa coluna. Só a Edge Function usa o token. Desconectar revoga o acesso no Google.

Testes da sincronização (sem rede, Google simulado): `deno test --allow-env supabase/functions/_shared/google_agenda_test.ts`.

Instalação em um projeto já existente: rode `supabase/migracoes/2026-12-minha-pasta.sql` e depois `supabase/migracoes/2026-12-minha-agenda.sql` no SQL Editor (já está no `schema.sql` para instalações novas).

## 6.11 Dependentes, fotos e reconhecimento facial

No **Meu perfil**, o morador cadastra os **dependentes**: cônjuge, filhos, pais, funcionária da casa etc. Para cada um informa nome, parentesco, nascimento (a idade é calculada), documento, telefone, se mora na unidade, se **a portaria pode liberar a entrada sem avisar** e **observações importantes** (alergia, necessidade especial, horário da funcionária, quem pode buscar a criança).

**Foto e reconhecimento facial (opcionais):**

- O morador pode cadastrar a própria foto ("Você na portaria") e a de cada dependente, tirada na hora pela câmera do celular. A foto é reduzida para 800 px.
- O **reconhecimento facial** é uma autorização à parte, com caixa própria e data registrada. Rosto é dado biométrico sensível (LGPD, art. 11). Para menores, a autorização é dada pelo responsável legal (art. 14). Retirar a autorização é um clique.
- Situação de cada pessoa: *aguardando cadastro na portaria*, depois *reconhecimento facial ativo*, e *será removido do equipamento* quando a autorização é retirada. Quem é apagado do app já cadastrado no equipamento entra na lista "remover".

**Consulta de moradores** (menu da equipe: gestão, portaria e funcionários):

- *Consulta:* busca por unidade ou nome, com o titular e os dependentes de cada unidade, fotos, quem tem entrada liberada, telefone e observações.
- *Reconhecimento facial:* fila de quem autorizou. **Baixar foto** já vem com o nome do arquivo `UNIDADE - Nome.jpg`; depois **Já cadastrei**. Quem retirou a autorização ou saiu do app aparece em **Já removi**.

Hoje o cadastro no equipamento é feito pela portaria, com a foto baixada. A integração automática depende da marca do leitor facial do condomínio (Control iD, Intelbras, Hikvision…): cada uma tem a sua API, e dá para acrescentar uma Edge Function que envia e remove as pessoas sozinha.

**Privacidade:** dependentes, identificação e fotos ficam visíveis só para o titular e para a equipe do condomínio. Os vizinhos não veem. As fotos ficam no bucket privado `rostos` e abrem com link assinado de 5 minutos; a equipe só abre fotos de pessoas do próprio condomínio. Só a equipe muda a situação do cadastro facial (função `marcar_facial`); o morador não consegue marcar como cadastrado.

Instalação em um projeto já existente: rode `supabase/migracoes/2026-12-dependentes.sql`.

## 7. Estrutura

```
condominio-app/
├── supabase/
│   ├── schema.sql                     ← banco, regras de acesso, gatilhos
│   ├── migracoes/                     ← atualizações para bancos já existentes
│   └── functions/
│       ├── whatsapp-notify/index.ts   ← envia avisos ao WhatsApp
│       ├── whatsapp-webhook/index.ts  ← recebe respostas e status de leitura
│       ├── cobranca/index.ts          ← emite/consulta/cancela cobranças no Asaas
│       ├── cobranca-webhook/index.ts  ← baixa automática quando o cliente paga
│       └── _shared/asaas.ts           ← cliente da API do Asaas (+ testes)
├── src/
│   ├── App.jsx                        ← login, menu, navegação por papel
│   ├── lib/
│   │   ├── backend.js                 ← escolhe Supabase ou demonstração
│   │   ├── supabaseBackend.js
│   │   ├── demoBackend.js             ← dados de exemplo no navegador
│   │   ├── rotinas.js                 ← regras das rotinas, modelos prontos
│   │   ├── hooks.js, util.js, contexto.js
│   ├── components/ui.jsx
│   └── pages/                         ← Inicio, Agenda, Chat, Cameras, Prestadores,
│       │                                 PainelPrestador, Ocorrencias, Gestao, Planos,
│       │                                 EquipeTarefas, Documentos…
│       ├── adm/PortalAdministradora.jsx ← portal da administradora (carteira)
│       └── admin/                     ← Painel, Clientes, Financeiro, Vendas,
│                                         AdminPlanos, Equipe (dono do app)
├── docs/plano-de-vendas.md            ← estratégia comercial
└── public/                            ← ícone, manifest e service worker (PWA)
```

---

## 8. Próximos passos sugeridos

Do checklist, ainda não implementado nesta primeira versão:

- **Financeiro do condomínio**: boletos/PIX das taxas, inadimplência, contas a pagar, prestação de contas mensal (é a próxima peça para a administradora fazer tudo pelo app).
- **Equipe**: ponto eletrônico, escala 12x36 com folgas automáticas, férias e controle de EPI.
- **Assinatura recorrente no cartão** (débito automático mensal no Asaas) e outros gateways (Mercado Pago, Iugu, Stripe) usando o mesmo formato de `_shared/asaas.ts`.
- **Portaria**: visitantes pré-autorizados (QR Code), encomendas, livro de ocorrências.
- **Assembleia virtual**: convocação, pauta, votação on-line e ata.
- **Notificações push** no celular (além do WhatsApp).
- Exclusão de conta pelo próprio usuário (LGPD) e exportação dos dados pessoais.
- App nas lojas (Android/iOS) empacotando este PWA com Capacitor.
