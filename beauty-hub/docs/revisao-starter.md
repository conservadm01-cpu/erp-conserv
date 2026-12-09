# Revisão do starter recebido (beauty-hub-codigo-fases.zip)

O pacote original foi usado como referência de domínio, mas as migrations não foram aproveitadas diretamente pelos motivos abaixo.

## Problemas que impediam o uso

1. **A migration 0003 não executa.** Ela usa `create table if not exists` para tabelas que a 0001 já cria com colunas diferentes (`purchase_orders`, `contacts`, `sales_orders`, `salon_services`, `appointments`, `warehouses`, `inventory_lots`…). As tabelas são ignoradas e as políticas seguintes referenciam colunas inexistentes (`organization_id`, `salon_organization_id`), causando erro.
2. **Catálogos e auditoria duplicados:** `modules` × `module_catalog`, `audit_logs` × `audit_events`, `salons` × `salon_profiles`, `professionals` × `salon_professionals`.
3. **Preços divergentes:** `lib/modules.ts` tinha preços fixos (R$ 249/649/449/1.490) e o pacote Start com BH09, enquanto o SQL tinha preços zerados e Start sem BH09.
4. **README citava `start_beauty_trial`, que não existia.**

## Falhas de segurança corrigidas

| Starter | Risco | Correção |
|---|---|---|
| `subscriptions` com política de UPDATE para administradores do cliente | O cliente podia mudar o próprio status para `active`, estender o teste ou zerar a mensalidade | Sem escrita direta; mudanças só por funções |
| `add_subscription_module(sub, módulo, preço)` com preço informado pelo cliente | Contratar qualquer módulo por R$ 0 | Preço vem do catálogo; exige módulo lançado e preço aprovado |
| Teste gratuito reiniciável após expirar/cancelar | Testes infinitos | Uma vez por organização, exige CNPJ, CNPJ travado após o uso |
| Políticas `for all` por simples associação | Um “visualizador” podia excluir marcas e produtos | Permissão por papel e ação (RBAC no banco) |
| Nenhuma política de criação de organização/usuários | Onboarding impossível sem acesso de administrador do banco | `create_organization`, convites e aceite |
| `audit_events` com INSERT liberado ao cliente | Auditoria forjável | Auditoria somente por gatilhos; cliente só lê |
| Papel `platform_superadmin` dentro dos vínculos da empresa | Mistura de plataforma e cliente | Tabela própria `platform_admins`, sem acesso a dados operacionais |
| Funções expostas ao papel `anon` (padrão do Supabase) | Chamadas não autenticadas | `revoke` explícito de `anon`/`public` |
| Controladora sem regra de escopo | Acesso indefinido | Concessão pela filha com nível, recursos e validade |

## O que foi mantido

Os conceitos de domínio (organizações, marcas, relação marca × salão, produtos, custos, listas de preço, fiscal versionado, estoque por lote, CRM, salões, agenda, pedidos e comissões) serão reaproveitados, fase a fase, com a mesma base de segurança das Fases 0 e 1.
