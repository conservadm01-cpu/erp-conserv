# Perfis e permissões — Fase 1

Fonte da verdade: tabela `role_permissions` (migration da Fase 0). A tela **Usuários e permissões** exibe a matriz atual lida do banco.

| Perfil | Empresas | Usuários | Acesso da controladora | Licença | Auditoria | Marcas |
|---|---|---|---|---|---|---|
| Proprietário | visualizar, cadastrar, editar, excluir, aprovar | todas | todas | visualizar, editar, aprovar | visualizar | todas |
| Administrador | visualizar, cadastrar, editar | visualizar, cadastrar, editar, excluir | visualizar, cadastrar, editar, excluir | visualizar, editar | visualizar | todas |
| Financeiro | visualizar | visualizar | — | visualizar | visualizar | visualizar |
| Gerente comercial | visualizar | visualizar | — | — | — | visualizar, editar |
| Gerente do salão | visualizar, editar | visualizar | — | — | — | visualizar |
| Representante, Compras, Estoque, Profissional, Atendimento, Visualizador | visualizar | — | — | — | — | visualizar |

## Regras adicionais

- **Hierarquia:** só o proprietário atribui o papel de proprietário. Os demais só atribuem e gerenciam papéis abaixo do seu.
- **Ninguém altera o próprio papel/status** nem remove o próprio acesso.
- **Sempre há um proprietário ativo** (gatilho no banco).
- **Escopo por marca:** usuário com acesso restrito vê apenas as marcas atribuídas e não cadastra novas marcas.
- **Controladora:** acessa empresa filha somente com concessão ativa; com nível “leitura” não altera nada; com “gestão” altera dados operacionais, mas nunca usuários, concessões ou licença da filha.
- **Plataforma Beauty Hub:** gerencia catálogo, preços e contratos; não lê marcas, usuários nem dados operacionais dos clientes.
- **Módulo não licenciado:** dados existentes continuam visíveis; cadastro e edição bloqueados.
