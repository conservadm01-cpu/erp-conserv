# Plano de fases e critérios de conclusão

Uma fase só é concluída quando **todos** os itens abaixo estão atendidos — telas prontas não bastam.

**Critérios gerais (todas as fases):** migration versionada aplicando do zero · RLS em todas as tabelas novas · permissões por papel registradas no banco · verificação de módulo licenciado nas escritas · auditoria ligada · testes de banco de isolamento entre empresas e de permissões negativas · telas com validação · build e typecheck sem erros · documentação de instalação e teste.

| Fase | Módulos | Situação |
|---|---|---|
| 0 | Base: segurança, multiempresa, RBAC, auditoria, licenciamento | ✅ Concluída |
| 1 | BH01 Controladoria e empresas · BH02 Marcas | ✅ Concluída |
| 2 | BH03 Produtos e ficha técnica · BH04 Custos e precificação | Próxima |
| 3 | BH05 Fiscal · BH06 Compras e fornecedores · BH07 Estoque e lotes | Planejada |
| 4 | BH08 CRM · BH09 Vendas e representantes · BH10 Financeiro | Planejada |
| 5 | BH11 Salões · BH12 Agenda e profissionais | Planejada |
| 6 | BH13 Pedidos profissionais · BH14 E-commerce Home Care | Planejada |
| 7 | BH15 Marketplace e comissões · BH16 BI e IA | Planejada |

## Fase 0 — entregue

- [x] Organizações com hierarquia controladora → empresas; CNPJ numérico e alfanumérico validado no banco.
- [x] Vínculos, papéis e matriz RBAC no banco; funções de autorização.
- [x] Acesso da controladora por concessão (nível, recursos, validade), sem autoconcessão.
- [x] Auditoria imutável por gatilhos.
- [x] Catálogo de 16 módulos, 4 pacotes, limites por pacote.
- [x] Teste de 7 dias (uma vez por organização, exige CNPJ, CNPJ travado depois).
- [x] Contrato de 12 meses com cobrança mensal; 0% sobre vendas — por constraint.
- [x] Cliente não altera assinatura/preço/status; avulso pelo preço de catálogo, só para módulo lançado e com preço aprovado.
- [x] Backoffice da plataforma sem acesso a dados operacionais.
- [x] Testes: 40 cenários de banco + 10 unitários + fluxo de navegador.

## Fase 1 — entregue

- [x] BH01: cadastro e edição da organização; empresas vinculadas com limite contratado; visão consolidada da controladora.
- [x] Usuários: convites por e-mail (com envio pelo Supabase Auth), aceite com e-mail confirmado, papéis, status, escopo por marca, limite de usuários.
- [x] Concessão/revogação de acesso à controladora e histórico.
- [x] BH02: marcas com identidade visual (cores, logo, site), modelo de venda, status; bloqueio sem licença; limite de marcas.
- [x] Licença: escolha de pacote, teste, módulos, avulsos, limites.
- [x] Auditoria consultável na interface.

## Pendências registradas para fases seguintes

- Gateway de pagamento, faturas mensais e webhooks idempotentes (estrutura `billing_invoices` pronta).
- Aceite eletrônico do contrato anual.
- Upload de arquivos (logos) no Supabase Storage.
- Portal público do salão com identidade própria (Fase 5).
- Motor tributário versionado com validação contábil (Fase 3).
