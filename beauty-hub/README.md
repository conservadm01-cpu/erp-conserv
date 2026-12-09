# Beauty Hub

Plataforma SaaS multiempresa e multimarcas para marcas de cosméticos, controladoras, salões parceiros e e-commerce Home Care.

**Stack:** Next.js 16 (App Router) · TypeScript · Supabase (PostgreSQL + Auth + RLS) · Vercel · GitHub.

> Este diretório é independente do app de confecção que está na raiz do repositório. Na Vercel, crie um projeto separado com **Root Directory = `beauty-hub`**.

## Situação das fases

| Fase | Escopo | Situação |
|---|---|---|
| 0 | Fundação técnica, segurança, multiempresa, licenciamento | **Entregue** (ver critérios em [docs/fases.md](docs/fases.md)) |
| 1 | BH01 Controladoria e empresas · BH02 Marcas | **Entregue** |
| 2 | BH03 Produtos e ficha técnica · BH04 Custos e precificação | Próxima |
| 3–7 | BH05–BH16 | Planejadas |

Uma fase só é considerada concluída quando banco, regras, telas, permissões, testes e documentação estão prontos — não apenas as telas. Os critérios de cada fase estão em [docs/fases.md](docs/fases.md).

## Estrutura

```
beauty-hub/
├── app/                         Telas (Next.js App Router)
│   ├── login/                   Entrar / criar conta
│   ├── auth/callback/           Retorno de confirmação de e-mail e convites
│   ├── app/                     Seleção de organização e convites pendentes
│   ├── app/nova-empresa/        Cadastro de organização (ou empresa filha: ?parent=ID)
│   ├── app/[orgId]/             Área da organização
│   │   ├── empresa/             BH01 – dados da empresa / controladoria e empresas vinculadas
│   │   ├── marcas/              BH02 – marcas e identidade visual
│   │   ├── usuarios/            Usuários, convites, papéis e escopo por marca
│   │   ├── controladora/        Concessão de acesso à controladora
│   │   ├── licenca/             Pacote, teste gratuito, módulos e limites
│   │   └── auditoria/           Trilha de auditoria
│   ├── backoffice/              Equipe Beauty Hub: preços, pacotes, limites, contratos
│   └── api/invitations/send/    Envio de e-mail de convite (servidor)
├── components/                  Componentes de interface
├── lib/                         Supabase, validações, permissões, licenças, formatação
├── proxy.ts                     Renovação de sessão e proteção de rotas
├── supabase/
│   ├── config.jsonc             Supabase local (CLI)
│   └── migrations/              Migrations SQL versionadas (aplicar em ordem)
├── tests/
│   ├── unit/                    Testes de regras do frontend (Vitest)
│   ├── db/                      Testes de banco: RLS, isolamento, licenças (Vitest + PostgreSQL)
│   └── e2e/                     Fluxo completo no navegador (Playwright + Supabase local)
└── docs/                        Arquitetura, permissões, fases e revisão do starter
```

## Instalação local

Requisitos: Node.js 20+, Docker (para o Supabase local) e Git.

```bash
cd beauty-hub
npm install
npx supabase start          # sobe Postgres, Auth e API locais e aplica as migrations
```

O comando mostra `API_URL`, `PUBLISHABLE_KEY` e `SECRET_KEY`. Crie `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY>
SUPABASE_SECRET_KEY=<SECRET_KEY>     # opcional: envio de e-mail de convite
```

```bash
npm run dev                 # http://localhost:3000
```

E-mails locais (confirmação, convites) ficam em http://127.0.0.1:54324 (Mailpit).

### Primeiro acesso

1. Em `/login`, crie uma conta.
2. Cadastre a organização (com CNPJ válido — numérico ou alfanumérico).
3. Em **Licença e módulos**, escolha o pacote e inicie o **teste gratuito de 7 dias**.
4. Cadastre marcas e convide a equipe.

Para liberar o **backoffice** (preços, pacotes, ativação de contratos) a um usuário, execute no SQL Editor:

```sql
insert into public.platform_admins(user_id, display_name)
select id, 'Equipe Beauty Hub' from auth.users where email = 'seu@email.com';
```

## Supabase em produção

1. Crie o projeto no Supabase.
2. Aplique as migrations, em ordem:
   - com a CLI: `npx supabase link --project-ref <ref>` e `npx supabase db push`; ou
   - no SQL Editor, executando cada arquivo de `supabase/migrations/` na ordem do nome.
3. **Authentication → Providers → Email:** mantenha *Confirm email* ativado. O aceite de convite exige e-mail confirmado.
4. **Authentication → URL Configuration:** `Site URL` = domínio da Vercel; inclua `https://SEU_DOMINIO/auth/callback` em *Redirect URLs*.
5. Agende `select public.refresh_subscription_statuses();` diariamente (pg_cron) para marcar testes e contratos vencidos. O bloqueio de módulos já acontece em tempo real; a rotina apenas atualiza o status exibido.

## Deploy na Vercel

1. **Add New → Project**, importe o repositório.
2. **Root Directory:** `beauty-hub`. Framework: Next.js (detectado).
3. Variáveis de ambiente:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (opcional, **sem** prefixo `NEXT_PUBLIC_`; usada apenas no servidor para enviar convites)
4. Deploy.

## Testes

```bash
npm run typecheck                 # TypeScript
npm test                          # testes unitários
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/postgres npm run test:db
```

`test:db` cria um banco `beauty_hub_test` **novo** no servidor informado, aplica um simulador mínimo do Supabase (`tests/db/supabase-shim.sql`) e todas as migrations, e executa 40 cenários com usuários distintos: isolamento entre empresas, escalonamento de papéis, limites contratados, teste gratuito, controladora, auditoria e backoffice. Use um PostgreSQL local ou de CI — nunca o banco de produção.

Fluxo completo no navegador (requer Supabase local, `npm run build && npm start` e Playwright):

```bash
E2E_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:e2e
```

## Regras preservadas

- Cada empresa e marca tem seus próprios dados e permissões (RLS no banco).
- A controladora acessa empresas filhas **somente** com concessão da própria empresa, com nível (leitura/gestão), escopo e validade.
- Módulos contratados individualmente ou em pacotes; o acesso é verificado no banco (`has_module_access`).
- Teste gratuito de 7 dias, uma vez por organização, exige CNPJ.
- Contrato anual (12 meses) com cobrança mensal — garantido por constraints.
- Sem comissão sobre vendas do e-commerce: `transaction_fee_rate` é obrigatoriamente 0.
- Preços configuráveis no backoffice; ativação paga e venda avulsa exigem preço aprovado.
- Motor tributário: será versionado na Fase 3 e exige validação contábil antes do uso fiscal real.

Detalhes em [docs/arquitetura.md](docs/arquitetura.md) e [docs/permissoes.md](docs/permissoes.md).

## Pendências conhecidas (fora do escopo das Fases 0 e 1)

- Integração com gateway de pagamento (cobrança mensal, webhooks, inadimplência automática). Até lá, a ativação do contrato é feita no backoffice.
- Aceite eletrônico do contrato anual.
- Upload de logos (hoje: URL https).
- Agendamento automático de `refresh_subscription_statuses` (pg_cron) no projeto de produção.
