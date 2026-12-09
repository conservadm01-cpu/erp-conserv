# Arquitetura — Fases 0 e 1

## Camadas

```
Navegador (Next.js, chave pública)
   │  supabase-js com a sessão do usuário
   ▼
Supabase API (PostgREST)  ──►  PostgreSQL
                                 ├─ RLS em todas as tabelas
                                 ├─ funções de negócio (SECURITY DEFINER)
                                 ├─ gatilhos de integridade, limites e auditoria
                                 └─ constraints da política comercial
Servidor Next.js (rota /api/invitations/send)
   └─ chave secreta usada SOMENTE para enviar e-mail de convite
```

A barreira de segurança é o banco. A interface esconde ações por conveniência, mas qualquer chamada direta à API passa pelas mesmas políticas RLS e funções.

## Modelo multiempresa

| Tabela | Papel |
|---|---|
| `organizations` | Controladora, empresa de marca, salão, fornecedor, distribuidor. Hierarquia de 2 níveis (controladora → empresas). |
| `organization_members` | Vínculo usuário × organização, com papel, status e flag `all_brands`. |
| `member_brand_scopes` | Marcas específicas para usuários com acesso restrito. |
| `organization_invitations` | Convites por e-mail, válidos por 7 dias. |
| `controller_access_grants` | Acesso concedido pela empresa filha à controladora (leitura/gestão, recursos, validade). |
| `brands` | Marcas com identidade visual, pertencentes a uma empresa de marca ou à controladora. |
| `permission_resources`, `role_permissions` | Matriz RBAC no banco (recurso × ação × papel). |
| `audit_logs` | Auditoria imutável gravada por gatilhos. |
| `platform_admins` | Equipe Beauty Hub (backoffice). Não acessa dados operacionais. |

## Funções de autorização

| Função | Uso |
|---|---|
| `has_direct_org_permission(org, recurso, ação)` | Permissão por vínculo direto. Usada em operações sensíveis (usuários, licença, concessões). |
| `has_org_permission(org, recurso, ação)` | Vínculo direto **ou** concessão ativa à controladora. Usada nas políticas RLS. |
| `has_brand_permission_in(org, marca, recurso, ação)` | Permissão + escopo por marca. |
| `has_module_access(org, 'BHxx')` | Licença vigente (própria ou da controladora) com o módulo ativo. |
| `can_assign_role(org, novo, atual)` | Impede atribuir/gerir papéis iguais ou superiores ao próprio. |

Regras da controladora: pelo caminho da concessão, escrita só com nível **gestão**, e nunca sobre `members`, `controller_access` ou `licensing`. A controladora não consegue se autoconceder acesso: a concessão exige vínculo direto de administrador na empresa filha.

## Licenciamento

| Tabela | Papel |
|---|---|
| `modules` | Catálogo BH01–BH16. `is_core` (BH01 sempre disponível), `is_released` (módulo lançado), `price_approved`, `monthly_price` (avulso). |
| `plans`, `plan_modules`, `plan_limits` | Pacotes, composição e limites. `contract_months = 12`, `trial_days = 7`, `transaction_fee_rate = 0` por constraint. |
| `subscriptions` | Uma assinatura “viva” por organização. Assinatura da controladora cobre as filhas (`covers_child_organizations`). |
| `subscription_modules` | Módulos do pacote e avulsos, com preço registrado. |
| `license_limits` | Limites copiados do pacote no início do teste. |
| `billing_invoices` | Estrutura para faturas (idempotência por `provider_invoice_id`). Preenchida na integração com gateway. |
| `subscription_events` | Histórico comercial. |

Operações do cliente: `start_plan_trial`, `request_module_addon` (preço do catálogo), `cancel_module_addon` (em contrato ativo, vale até o fim dos 12 meses).
Operações da plataforma: `platform_activate_subscription` (exige preço aprovado), `platform_set_subscription_status`, `refresh_subscription_statuses`.

Ciclo de vida:

```
(sem assinatura) ─start_plan_trial─► trialing ─(7 dias)─► expired
                                        │                     │
                                        └─platform_activate───┴─► active (12 meses, cobrança mensal)
active ─► past_due ─(tolerância)─► suspended
active ─► canceled / expired (fim da vigência)
```

Quando a licença não está vigente, os dados continuam legíveis, mas as escritas dos módulos ficam bloqueadas.

## Limites contratados (aplicados no banco)

- `users`: usuários ativos distintos + convites pendentes no escopo da assinatura.
- `brands`: marcas ativas no escopo da assinatura.
- `child_organizations`: empresas vinculadas à controladora.

## Como as próximas fases se encaixam

Cada nova fase:
1. cria uma migration `YYYYMMDDHHMMSS_faseN_*.sql`;
2. registra seus recursos em `permission_resources` e a matriz em `role_permissions`;
3. protege suas tabelas com `has_org_permission`/`has_brand_permission` **e** `has_module_access(org, 'BHxx')` nas escritas;
4. liga a auditoria com `audit_row_change('<coluna da organização>')`;
5. marca o módulo como `is_released = true` ao concluir;
6. adiciona testes de isolamento em `tests/db/`.
