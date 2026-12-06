# Plano de vendas — Condomínio Fácil

> Documento de trabalho. Números marcados com **(premissa)** são estimativas
> para planejar: troque pelos seus dados reais assim que tiver os primeiros
> clientes. Preços de terceiros (Meta, Supabase, gateways) mudam: confira a
> tabela atual antes de fechar a sua margem.

---

## 1. Resumo

**O quê:** app (web + celular, sem loja) que organiza a vida do condomínio.
Inclui:

- reservas das áreas comuns sem conflito;
- agenda de manutenções obrigatórias;
- chat do condomínio com avisos que chegam no WhatsApp;
- câmeras;
- ocorrências;
- prestadores indicados pelos vizinhos.

**Para quem compra:**

- síndicos (moradores ou profissionais);
- administradoras de condomínio.

**Para quem usa:**

- moradores;
- portaria e funcionários;
- prestadores de serviço.

**Modelo:** assinatura mensal por condomínio (SaaS). Há 14 dias de teste grátis e não há fidelidade.

**Meta do 1º ano (premissa):** ~90 condomínios pagantes e ~R$ 26 mil de receita recorrente mensal (MRR) no mês 12. Veja a seção 10.

---

## 2. Problema e proposta de valor

| Dor do síndico | Como o app resolve |
|---|---|
| Reservas no caderno ou no WhatsApp, briga por data | Agenda com regras (antecedência, duração, aprovação) e **bloqueio automático de conflito** |
| Esquecer manutenção obrigatória (caixa d'água, elevador, extintor, SPDA) e responder por isso | Modelos do checklist com **repetição automática** na agenda de serviços |
| Grupo de WhatsApp caótico, aviso importante se perde | Comunicados oficiais + **aviso que chega no WhatsApp** de cada morador; a resposta volta para o app |
| "Ninguém me avisou" | Histórico de quem recebeu e leu |
| Câmeras só no DVR da portaria | Câmeras no celular do síndico; moradores veem só as liberadas |
| Morador pede indicação de eletricista toda semana | Mural de prestadores avaliados pelos vizinhos |
| Reclamação solta no corredor | Ocorrências com foto, andamento e resposta |
| Controle de quem é morador | Cadastro com código de convite + **aprovação do síndico** |
| "Não sei se o zelador fez a ronda / limpou a garagem" | **Rotinas da equipe** com checklist e foto; o colaborador marca no celular e o síndico vê o % de cumprimento |
| AVCB ou seguro vencido descoberto tarde demais | **Documentos com alerta de vencimento** 60 dias antes |
| Administradora com 30 prédios, cada um num grupo de WhatsApp | **Portal da administradora**: a carteira inteira numa tela, comunicado em massa e vencimentos de todos os prédios |

**Frase de posicionamento:**

> "O app que organiza a vida do seu condomínio. Reservas sem conflito, avisos que chegam no WhatsApp e manutenção em dia. Teste grátis por 14 dias."

**Diferenciais para repetir em toda conversa:**

1. **WhatsApp de verdade:** usa a API oficial da Meta. O morador não precisa abrir o app para receber o aviso.
2. **Simples:** funciona no navegador do celular e não precisa de loja. O síndico configura em uma tarde.
3. **Manutenção obrigatória pronta:** os modelos do checklist protegem o síndico de responsabilidade civil.
4. **Preço por condomínio, não por unidade:** fica previsível para o orçamento.
5. **Segurança:**
   - senhas criptografadas;
   - regras de acesso aplicadas no banco de dados;
   - a equipe do app não lê conversas nem câmeras (LGPD).

---

## 3. Mercado-alvo

### 3.1 Perfis de cliente (ICP)

| Perfil | Quem decide | Tamanho ideal | Plano provável | Ciclo de venda |
|---|---|---|---|---|
| **A. Condomínio de síndico morador** | Síndico + conselho | 30–150 unidades | Essencial / Profissional | 1–4 semanas (pode precisar de assembleia) |
| **B. Síndico profissional** | O próprio síndico (cuida de 3–15 condomínios) | 60–300 unidades | Profissional / Premium | 1–2 semanas; depois expande para a carteira dele |
| **C. Administradora** | Sócio / gerente de condomínios | carteira de 10–200 condomínios | Administradoras (volume) + **portal da carteira** | 1–3 meses |

**Comece por B (síndico profissional).** Ele decide sozinho e sente a dor em vários prédios ao mesmo tempo. Cada venda pode virar 5 ou 10 condomínios. O perfil C traz volume, mas demora mais: trabalhe-o em paralelo a partir do mês 3.

### 3.2 Onde estão

- **Síndicos profissionais:**
  - associações e cursos de síndico (Secovi regional, escolas de síndicos);
  - grupos de LinkedIn e Facebook de síndicos;
  - Instagram (#sindicoprofissional).
- **Administradoras:**
  - Google Maps ("administradora de condomínio" + cidade);
  - sindicatos patronais (Secovi).
- **Condomínios:**
  - indicação de moradores;
  - porteiros e zeladores;
  - empresas de terceirização de portaria e limpeza (parceiras).

### 3.3 Concorrência

Há aplicativos de condomínio consolidados no mercado. Muitos são vendidos junto com sistemas de administradora. Antes de cada proposta, levante na região:

- preço;
- se há cobrança por unidade;
- se há fidelidade;
- se o WhatsApp é oficial ou só um link;
- se o app exige instalação pela loja.

**Não use preços de concorrente sem confirmar.**

Como se diferenciar:

- **Preço fixo por faixa** em vez de por unidade.
- **Sem fidelidade** e teste sem cartão.
- **WhatsApp integrado nos dois sentidos.**
- **Foco no síndico** (agenda de manutenção, aprovação de moradores), não só no morador.
- Atendimento próximo, pelo WhatsApp do dono, nos primeiros meses. Essa vantagem de empresa pequena deve ser explorada.

---

## 4. Planos e preços

Estes são os valores já cadastrados no app. O dono edita em *Administração → Planos e preços*.

| Plano | Mensal | Anual (10×) | Unidades | Câmeras | Avisos WhatsApp/mês | Para quem |
|---|---|---|---|---|---|---|
| **Essencial** | R$ 149 | R$ 1.490 | até 60 | — | — | prédio pequeno que quer se organizar |
| **Profissional** ★ | R$ 299 | R$ 2.990 | até 200 | 8 | 1.000 | maioria dos condomínios |
| **Premium** | R$ 549 | R$ 5.490 | até 500 | ilimitado | 5.000 | condomínio-clube, síndico profissional |
| **Administradoras** | sob consulta | — | — | — | — | a partir de 5 condomínios |

### Regras comerciais

- **Teste:** 14 dias no Profissional, sem cartão. Depois disso o app bloqueia, mas os dados ficam guardados.
- **Anual:** paga 10 mensalidades e leva 12 ("2 meses grátis"). Use para fechar objeção de preço e reduzir cancelamento.
- **Administradoras (tabela de volume, premissa):**

  | Condomínios | Desconto |
  |---|---|
  | 5–9 | 10% |
  | 10–29 | 20% |
  | 30 ou mais | 30% |

  A administradora pode **revender** com margem própria ou repassar o custo na taxa de administração.
  O **portal da administradora** vem incluso: carteira com pendências de cada prédio, agenda consolidada, comunicado em massa, documentos e vencimentos de todos os condomínios e equipe própria (dono, gerente, assistente). É o argumento principal com esse público: "sua equipe para de caçar informação em 30 grupos de WhatsApp".
- **Desconto máximo do vendedor:** 15% no 1º ano, ou 1 mês grátis. Acima disso, só o dono aprova.
- **Implantação:** grátis. Para Premium e administradoras, ofereça treinamento por vídeo de 1 h incluso.
- **Acima do limite de unidades:** suba de plano. O app bloqueia a aprovação de novos moradores e avisa o síndico.

### Por que esse preço

- R$ 299 por 100 unidades dá **R$ 2,99 por unidade por mês**. É menos que um cafezinho por apartamento e cabe no rateio sem assembleia em muitos condomínios.
- Use esse argumento: "custa menos de R$ 3 por apartamento".

---

## 5. Custos e economia por cliente

### 5.1 Custos fixos mensais (premissa)

| Item | Início (até ~30 clientes) | Com ~100 clientes |
|---|---|---|
| Supabase (banco, login, arquivos) | plano Pro ≈ US$ 25 + uso | US$ 25 + uso de armazenamento/banda (≈ US$ 50–100) |
| Hospedagem do site (Vercel ou similar) | grátis / ≈ US$ 20 | ≈ US$ 20 |
| Domínio + e-mail profissional | ≈ R$ 50 | ≈ R$ 50 |
| Número de WhatsApp Business (Meta) | sem mensalidade; paga por mensagem | — |
| Contador / MEI ou ME | R$ 0–400 | R$ 400–800 |
| **Total aproximado** | **R$ 400–800** | **R$ 1.200–2.000** |

### 5.2 Custos variáveis por cliente (premissa)

- **WhatsApp:**
  - A Meta cobra por mensagem de modelo ("utility"), com preço por país.
  - Com a cota do Profissional (1.000 avisos) usada inteira, o custo fica tipicamente na faixa de dezenas de reais por mês.
  - **Confira a tabela de preços da Meta para o Brasil** e ajuste a cota se precisar.
  - Respostas do morador dentro de 24 h não geram custo de modelo.
- **Gateway de pagamento:**
  - boleto ou PIX custa em geral de R$ 1 a R$ 4 por cobrança;
  - cartão custa em geral de 3% a 5%.
- **Suporte:** cerca de 30 min por cliente por mês depois da implantação (premissa).

### 5.3 Contas de referência

| Indicador | Valor (premissa) |
|---|---|
| Ticket médio | R$ 280/mês (mix Essencial/Profissional/Premium) |
| Custo variável por cliente | ≈ R$ 40/mês (WhatsApp + gateway + armazenamento) |
| **Margem de contribuição** | ≈ R$ 240/mês (≈ 85%) |
| Ponto de equilíbrio dos custos fixos | **4 a 8 clientes** |
| Cancelamento (churn) mensal alvo | ≤ 2% |
| Vida média do cliente com 2% de churn | ~50 meses |
| **LTV** (valor do cliente na vida) | 240 × 50 ≈ **R$ 12.000** |
| **CAC máximo saudável** (LTV ÷ 3) | ≈ **R$ 4.000** por cliente |
| Retorno do CAC alvo | < 12 meses |

**Conclusão:** cada condomínio fechado vale muito. Gastar até R$ 1.000–1.500 para fechar um (comissão + anúncio + tempo) ainda é um ótimo negócio.

---

## 6. Canais de aquisição

Os canais estão em ordem de prioridade.

| # | Canal | Como fazer | Custo | Meta (premissa) |
|---|---|---|---|---|
| 1 | **Síndicos profissionais (venda direta)** | Lista de 100 síndicos da cidade (LinkedIn, Instagram, indicação). Abordagem por WhatsApp/ligação + demonstração de 20 min. Oferta: 1º condomínio grátis por 30 dias. | tempo | 20 abordagens/semana → 4 demos → 1–2 fechamentos |
| 2 | **Parceria com administradoras** | Programa de parceiro: **20% de comissão recorrente** enquanto o cliente pagar (ou desconto de volume para revenda). Material pronto: apresentação + vídeo + link da página de planos. | comissão | 2 parceiros ativos até o mês 6 |
| 3 | **Indicação** | Síndico que indica outro condomínio que fecha ganha **1 mês grátis** (o indicado também). Peça indicação no 30º dia de uso, quando o cliente já está satisfeito. | 1 mensalidade | 20% dos novos clientes |
| 4 | **Instagram + conteúdo** | 3 posts/semana: "checklist do síndico", prazos de manutenção obrigatória, modelos de comunicado, antes/depois de reservas. Link para `#/planos`. | tempo / R$ 300–1.000 em anúncio | 30 contatos/mês do site |
| 5 | **Google (busca local)** | Perfil da empresa no Google + anúncio em "app para condomínio [cidade]", "sistema reserva salão de festas". | R$ 500–1.500/mês a partir do mês 4 | CAC < R$ 800 |
| 6 | **Parceiros de serviço** | Empresas de portaria, limpeza, manutenção de elevador e dedetização indicam o app; em troca, aparecem destacadas no mural de prestadores. | permuta | 1–2 parceiros |
| 7 | **Moradores** | O próprio app: o morador vê o valor, sugere no grupo, e o "Quero no meu prédio" vira lead. | zero | orgânico |

**Página de captação:** `seudominio.com.br/#/planos`. O formulário "Quero uma demonstração" cai direto no funil (*Administração → Vendas*) com a origem *site*.

---

## 7. Funil e roteiro de vendas

O funil no app (*Vendas*) tem estas etapas. As dicas abaixo aparecem no topo de cada coluna.

### 7.1 Novo contato → responder em até 1 hora

Velocidade fecha venda: quem responde primeiro tem muito mais chance de converter.

Mensagem de abertura (WhatsApp):

> Olá, {nome}! Aqui é {seu nome}, do Condomínio Fácil. Vi que você se interessou pelo app para o {condomínio}. Para eu te mostrar o que faz sentido: quantas unidades são e qual a maior dor hoje? Reservas, comunicação com os moradores ou controle das manutenções?

**Qualifique (BANT simplificado):**

- **Unidades:** define o plano.
- **Dor principal:** é o que você vai mostrar na demonstração.
- **Quem decide:** síndico sozinho, conselho ou assembleia.
- **Quando:** mandato acabando? Assembleia marcada?

### 7.2 Em conversa → marcar demonstração de 20 minutos

> Que tal eu te mostrar em 20 minutos, por vídeo, com o nome do seu condomínio já configurado? Tenho {dia} às {hora} ou {dia} às {hora}.

Antes da demonstração:

1. Crie o condomínio em teste (*Clientes → Novo cliente*, status "teste").
2. Cadastre 2 ou 3 espaços com os nomes reais (salão, churrasqueira).

### 7.3 Demonstração → mostrar a dor dele primeiro

Roteiro (20 min):

1. **(2 min)** Confirme a dor: "Você me disse que o problema é X, certo?"
2. **(8 min)** Mostre **só o que resolve essa dor**:
   - **Reservas:** tente reservar uma data ocupada e veja o bloqueio.
   - **Comunicação:** publique um comunicado com WhatsApp e mostre a mensagem chegando no seu celular.
   - **Manutenção:** aplique o modelo "Limpeza da caixa d'água — semestral".
   - **Equipe:** aplique as rotinas prontas e mostre o zelador marcando uma tarefa com foto no celular.
   - **Administradora:** abra o portal e mostre a carteira com os alertas de cada prédio e um comunicado em massa.
3. **(4 min)** Mostre a visão do morador no celular: simples, sem instalar nada.
4. **(3 min)** Segurança:
   - aprovação de moradores;
   - cada um vê só o que pode;
   - a gente não lê as conversas.
5. **(3 min)** Próximo passo: "Deixei seu condomínio pronto. Você tem 14 dias grátis. Posso te mandar o código de convite para os moradores agora?"

**Regra de ouro:** a demonstração termina com o teste ativo e o código de convite enviado. Não termina com "vou pensar".

### 7.4 Proposta enviada → retornar em 2 dias

Mande pelo WhatsApp:

- plano recomendado;
- valor mensal e anual;
- link da página de planos;
- um resumo de 3 linhas com a dor e a solução.

Agende o retorno no campo **Próximo contato**. O painel avisa quando atrasar.

Acompanhe o teste:

| Dia do teste | Ação |
|---|---|
| 3º dia | "Já conseguiu mandar o convite? Quantos moradores entraram?" |
| 7º dia | Veja o uso em *Clientes → Uso*. Se está baixo, ofereça ajuda para cadastrar os espaços. |
| 12º dia | "Seu teste acaba em 2 dias; quer seguir no Profissional ou prefere o anual com 2 meses grátis?" |

### 7.5 Fechado (ganho)

1. Arraste o cartão para **Fechado**. O app oferece criar ou ativar o cliente.
2. Marque a assinatura como **ativa** e defina o dia do vencimento.
3. Envie a mensagem de boas-vindas (botão pronto em *Clientes → Dados e convite*).
4. Peça uma indicação no 30º dia.

### 7.6 Perdido

Registre o motivo nas observações (preço, timing, concorrente, assembleia negou). Recontate em 90 dias. Muitos voltam na troca de síndico.

### 7.7 Objeções frequentes

| Objeção | Resposta |
|---|---|
| "Está caro." | "Dá menos de R$ 3 por apartamento. Quanto custa uma briga por reserva ou uma multa por manutenção vencida? E no anual você ganha 2 meses." Se persistir, ofereça o Essencial. |
| "Os moradores não vão usar." | "Por isso o aviso chega no WhatsApp: quem não abre o app recebe do mesmo jeito. E o morador não precisa instalar nada." |
| "Já temos grupo de WhatsApp." | "O grupo continua para conversa. O app é o canal oficial: comunicado que não se perde, reserva com regra e registro de quem leu." |
| "Preciso levar para a assembleia." | "Muitos síndicos aprovam como despesa ordinária, por ser menos de R$ 3 por unidade. Se precisar, eu preparo um resumo de uma página para a assembleia e você usa o teste para mostrar funcionando." |
| "A administradora já tem um app." | "Ótimo. Ele faz reservas com bloqueio, aviso no WhatsApp e agenda de manutenção? Use os 14 dias e compare." Ou apresente o programa de parceiro à administradora. |
| "E a segurança dos dados?" | "Senha criptografada, cada pessoa vê só o que o papel permite (regra no banco de dados) e a equipe do app não acessa conversas nem câmeras. Seguimos a LGPD." |
| "Tem fidelidade?" | "Não. Se não gostar, cancela. Os dados ficam guardados se quiser voltar." |
| "Vou pensar." | "Claro. Enquanto pensa, deixo seu teste ativo: é grátis e sem cartão. Te chamo na {data} para ver o que achou?" |

---

## 8. Implantação e sucesso do cliente

O objetivo é que, **em 7 dias, mais de 50% das unidades tenham entrado**. Condomínio com adesão alta não cancela.

| Quando | O quê | Quem |
|---|---|---|
| Dia 0 | Condomínio criado, espaços e regras cadastrados (ou feito junto na demonstração) | vendas |
| Dia 0 | Mensagem de boas-vindas com código de convite e texto pronto para o grupo de moradores | vendas |
| Dia 1–3 | Síndico divulga: grupo de WhatsApp, cartaz no elevador com QR Code (sugestão: gerar o QR do link + código) | síndico |
| Dia 3 | Checagem: quantos entraram? Ajuda para aprovar cadastros pendentes | suporte |
| Dia 7 | Aplicar modelos de manutenção obrigatória, cadastrar câmeras (se o plano tiver) | suporte + síndico |
| Dia 30 | Conversa de satisfação + pedido de indicação | vendas |
| Mensal | Painel → "O que fazer hoje" lista clientes **sem uso há 14 dias** (risco de cancelamento): ligar | suporte |

**Sinais de risco** (o app já mostra no painel):

- sem atividade há 14 dias;
- poucos usuários ativos;
- fatura vencida;
- teste expirado sem conversão.

---

## 9. Cobrança

### Como funciona (já integrado ao app, com o Asaas)

1. **Dia 1 do mês:** o agendamento gera as faturas e emite as cobranças no Asaas. Também dá para fazer à mão em *Financeiro → Gerar faturas do mês → Emitir cobranças*.
2. **O síndico recebe a cobrança.**
   - O Asaas envia por e-mail, SMS ou WhatsApp, conforme a configuração da sua conta.
   - Ela também aparece no app, em *Gestão → Plano e assinatura*, com os botões **Pagar** e **PIX**.
   - O síndico escolhe pagar por boleto, PIX ou cartão.
3. **Pagou:** o Asaas avisa o app, a fatura vira **paga** sozinha e, se o cliente estava inadimplente ou suspenso, a assinatura volta a ficar **ativa**.
4. **Não pagou:**
   - **No vencimento:** a fatura fica **vencida**.
   - **5 dias depois:** o cliente vira **inadimplente**. O condomínio continua usando o app, mas vê um aviso.
   - **Suspender:** é uma decisão sua, na tela do cliente. Antes, use o botão de WhatsApp da fatura, que já leva o link de pagamento.
5. **Pagamento por fora**, como uma transferência: use **Pago** na fatura que ainda não foi emitida, ou cancele a cobrança e registre o pagamento.

O passo a passo técnico está no README, seção 6.6. Para cada condomínio, é obrigatório ter o **CNPJ** cadastrado.

### Por que o Asaas

| Gateway | Destaque |
|---|---|
| **Asaas** (integrado) | Boleto, PIX e cartão numa única página de pagamento. Régua de cobrança por e-mail, SMS e WhatsApp. Emissão de nota fiscal. Sandbox para testar. |
| Mercado Pago | Marca conhecida, assinaturas e PIX |
| Iugu | Focado em SaaS recorrente, faturas e split |
| Stripe | Cartão internacional e assinaturas |

**Antes de escolher:**

- Compare as taxas atuais de cada gateway.
- Confirme com o contador o regime tributário (Simples Nacional, anexo de software) e se a nota fiscal será emitida pelo Asaas ou pela prefeitura.
- Os outros gateways podem ser integrados depois, no mesmo formato.

---

## 10. Projeção de 12 meses (premissa)

**Premissas:**

- ticket médio de R$ 280;
- churn de 2% ao mês;
- novos clientes crescendo conforme os canais amadurecem.

| Mês | Novos | Cancelados | Clientes | MRR | Receita acumulada |
|---|---|---|---|---|---|
| 1 | 2 | 0 | 2 | R$ 560 | R$ 560 |
| 2 | 3 | 0 | 5 | R$ 1.400 | R$ 1.960 |
| 3 | 4 | 0 | 9 | R$ 2.520 | R$ 4.480 |
| 4 | 5 | 0 | 14 | R$ 3.920 | R$ 8.400 |
| 5 | 6 | 0 | 20 | R$ 5.600 | R$ 14.000 |
| 6 | 8 | 0 | 28 | R$ 7.840 | R$ 21.840 |
| 7 | 10 | 1 | 37 | R$ 10.360 | R$ 32.200 |
| 8 | 10 | 1 | 46 | R$ 12.880 | R$ 45.080 |
| 9 | 12 | 1 | 57 | R$ 15.960 | R$ 61.040 |
| 10 | 12 | 1 | 68 | R$ 19.040 | R$ 80.080 |
| 11 | 14 | 1 | 81 | R$ 22.680 | R$ 102.760 |
| 12 | 15 | 2 | 94 | R$ 26.320 | R$ 129.080 |

**Leitura:**

- Os custos fixos se pagam entre o mês 2 e o mês 3.
- O salto a partir do mês 7 depende de **parceria com administradoras** e indicação. Se elas não vierem, o ritmo realista fica em 4 a 6 novos por mês, com cerca de 50 clientes no mês 12.
- **Cenário conservador:** metade dos novos clientes, ou seja, cerca de 47 clientes e R$ 13 mil de MRR.
- **Cenário otimista:** fechar 1 administradora com 30 condomínios.

**Atividade de vendas necessária (premissa de conversão):**

- Abordagem → demonstração: 20%.
- Demonstração → teste ativo: 80%.
- Teste → pagante: 40%.

Para 10 novos clientes por mês: cerca de **31 testes**, cerca de **39 demonstrações** e cerca de **195 abordagens** por mês. Isso dá umas 10 abordagens por dia útil.

---

## 11. Metas e indicadores (o painel do app já mostra)

| Indicador | Onde ver | Meta |
|---|---|---|
| MRR / ARR | Painel | crescer ≥ 15%/mês no 1º ano |
| Clientes pagantes / em teste | Painel | — |
| Conversão do teste | Vendas (fechados ÷ testes) | ≥ 40% |
| Conversão do funil | Painel → Funil de vendas | ≥ 25% dos contatos qualificados |
| Tempo de 1ª resposta ao lead | Vendas (próximo contato) | < 1 h |
| Retornos atrasados | Vendas | 0 |
| Cancelamento (30 dias) | Painel | ≤ 2%/mês |
| Inadimplência | Painel / Financeiro | ≤ 5% do MRR |
| Adesão (usuários ativos ÷ unidades) | Clientes → Uso | ≥ 50% em 30 dias |
| Clientes sem uso há 14 dias | Painel → O que fazer hoje | ligar no mesmo dia |

**Rotina semanal (1 h, segunda-feira):**

1. Revisar o painel.
2. Limpar o funil (mover ou perder cartões parados há mais de 14 dias).
3. Ligar para os clientes em risco.
4. Definir a meta de abordagens da semana.

---

## 12. Equipe e comissão

| Fase | Equipe | Remuneração sugerida (premissa) |
|---|---|---|
| Meses 1–6 | Você (vendas + suporte) | — |
| A partir de ~30 clientes | 1 vendedor(a) (papel *vendas* no app) | fixo baixo + **1ª mensalidade integral + 10% recorrente por 12 meses** |
| A partir de ~60 clientes | 1 pessoa de suporte/implantação (papel *suporte*) | fixo + bônus por adesão (> 50% das unidades) e churn baixo |
| Parceiros (administradoras, síndicos profissionais) | — | **20% recorrente** enquanto o cliente pagar |

A comissão só é paga após o **1º pagamento** do cliente.

---

## 13. Contrato, LGPD e confiança

- **Termos de uso e contrato de assinatura**, com revisão de um advogado. Devem cobrir:
  - objeto;
  - planos e limites;
  - ausência de fidelidade e aviso de cancelamento de 30 dias;
  - reajuste anual por índice (IPCA);
  - inadimplência (aviso após 5 dias, suspensão após 15 dias, premissa);
  - limitação de responsabilidade, especialmente para câmeras, que são transmitidas do DVR do condomínio;
  - foro.
- **LGPD:**
  - O **condomínio é o controlador** dos dados dos moradores. **Você é o operador.** Isso deve estar no contrato (cláusula de tratamento de dados).
  - Política de privacidade publicada e link na página de planos.
  - Dados mínimos: nome, e-mail, WhatsApp (com opt-in para avisos) e unidade.
  - Equipe da plataforma sem acesso a conversas, câmeras ou reservas. Isso já está garantido pelas regras do banco.
  - Pedido de exclusão e exportação de dados atendidos em até 15 dias. Recurso de autoatendimento no roadmap.
  - Backups do Supabase ativos e senha forte na conta de administração (ative a verificação em duas etapas).
- **WhatsApp:**
  - Use apenas modelos aprovados pela Meta e só para moradores que deram opt-in. Isso já está no cadastro.
  - Não use o número de avisos para marketing.

---

## 14. Plano de ação — primeiros 90 dias

| Semana | Ação |
|---|---|
| 1 | Publicar o app (Supabase + Vercel), comprar domínio, configurar `VITE_WHATSAPP_VENDAS`, criar seu usuário dono. Ativar o WhatsApp Business na Meta e aprovar o modelo `aviso_condominio`. |
| 1–2 | Implantar em **2 ou 3 condomínios piloto** (o seu, de amigos ou síndicos conhecidos) com 3 meses grátis em troca de depoimento e feedback. |
| 2 | Abrir empresa (MEI ou ME, conforme o contador), conta PJ, gateway de pagamento, termos de uso e política de privacidade. |
| 3–4 | Montar a lista de 100 síndicos profissionais e 30 administradoras da cidade. Criar o Instagram com 9 posts iniciais. Gravar o vídeo de demonstração de 3 min. |
| 4–8 | Prospecção diária (10 abordagens/dia útil). Meta: 5 clientes pagantes até a semana 8. |
| 6 | Lançar o programa de indicação (1 mês grátis) e o de parceiros (20% recorrente). |
| 8–12 | Primeira reunião com 5 administradoras, demonstrando o portal da carteira (conta de teste "Administradora"). Ativar anúncio no Google se o CAC orgânico estiver ok. Pôr o Asaas em produção com o agendamento mensal (README, seção 6.6). |
| 12 | Revisar este plano com os números reais: preço, conversão, churn e canal que mais trouxe clientes. |
