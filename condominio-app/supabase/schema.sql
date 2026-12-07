-- =====================================================================
-- Condomínio Fácil — banco de dados (Supabase / PostgreSQL)
-- Rode este arquivo inteiro no SQL Editor do Supabase (New query → Run).
--
-- Segurança: o login usa o Supabase Auth (senhas com hash bcrypt, sessão
-- por token JWT). TODA tabela tem Row Level Security: o banco só entrega
-- a cada usuário o que o papel dele no condomínio permite, mesmo que
-- alguém tente acessar a API diretamente, fora do app.
-- =====================================================================

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

create table if not exists condominios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  endereco text,
  cnpj text,
  codigo_convite text not null unique default upper(substr(md5(random()::text), 1, 8)),
  criado_em timestamptz not null default now()
);

-- Dados visíveis a quem divide condomínio com a pessoa (nome, foto).
create table if not exists perfis (
  id uuid primary key references auth.users on delete cascade,
  nome text not null,
  tipo text not null default 'pessoa' check (tipo in ('pessoa', 'prestador')),
  avatar_url text,
  criado_em timestamptz not null default now()
);

-- Dados pessoais (LGPD): só a própria pessoa e a gestão do condomínio veem.
create table if not exists perfis_privados (
  id uuid primary key references perfis on delete cascade,
  email text,
  whatsapp text,                       -- só dígitos, com DDI: 5511999998888
  whatsapp_optin boolean not null default false,
  atualizado_em timestamptz not null default now()
);

create table if not exists membros (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  user_id uuid not null references perfis on delete cascade,
  papel text not null default 'morador' check (papel in
    ('sindico', 'subsindico', 'administradora', 'conselheiro', 'morador', 'inquilino', 'porteiro', 'funcionario')),
  bloco text,
  unidade text,
  status text not null default 'pendente' check (status in ('pendente', 'ativo', 'bloqueado')),
  criado_em timestamptz not null default now(),
  unique (condominio_id, user_id)
);

create table if not exists comunicados (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  autor_id uuid not null default auth.uid() references perfis,
  titulo text not null,
  corpo text not null,
  fixado boolean not null default false,
  criado_em timestamptz not null default now()
);

create table if not exists areas (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  nome text not null,
  descricao text,
  regras text,
  capacidade int,
  exige_aprovacao boolean not null default false,
  antecedencia_min_horas int not null default 0,
  duracao_max_horas int not null default 6,
  ativa boolean not null default true,
  cor text not null default '#0f766e'
);

create table if not exists reservas (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  area_id uuid not null references areas on delete cascade,
  user_id uuid not null default auth.uid() references perfis,
  inicio timestamptz not null,
  fim timestamptz not null,
  status text not null default 'pendente' check (status in ('pendente', 'confirmada', 'recusada', 'cancelada')),
  observacao text,
  criado_em timestamptz not null default now(),
  check (fim > inicio),
  -- Impede duas reservas ativas no mesmo espaço e horário.
  constraint reservas_sem_conflito exclude using gist (
    area_id with =, tstzrange(inicio, fim) with &&
  ) where (status in ('pendente', 'confirmada'))
);

-- Agenda de serviços nas áreas comuns (limpeza, manutenção, dedetização...).
-- Serviços recorrentes são gravados como uma linha por ocorrência, ligadas
-- pelo mesmo serie_id, para cada uma poder ser concluída/cancelada à parte.
create table if not exists servicos (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  area_id uuid references areas on delete set null,
  serie_id uuid,
  titulo text not null,
  tipo text not null default 'manutencao' check (tipo in
    ('limpeza', 'manutencao', 'dedetizacao', 'inspecao', 'jardinagem', 'obra', 'outro')),
  inicio timestamptz not null,
  fim timestamptz not null,
  recorrencia text not null default 'nenhuma' check (recorrencia in
    ('nenhuma', 'semanal', 'quinzenal', 'mensal', 'trimestral', 'semestral', 'anual')),
  responsavel text,
  prestador_id uuid,
  bloqueia_area boolean not null default true,
  status text not null default 'agendado' check (status in ('agendado', 'concluido', 'cancelado')),
  observacao text,
  criado_por uuid default auth.uid() references perfis,
  criado_em timestamptz not null default now(),
  check (fim > inicio)
);

create table if not exists conversas (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  tipo text not null check (tipo in ('geral', 'grupo', 'direta')),
  titulo text,
  criado_por uuid references perfis,
  criado_em timestamptz not null default now()
);

create table if not exists conversa_membros (
  conversa_id uuid not null references conversas on delete cascade,
  user_id uuid not null references perfis on delete cascade,
  ultimo_lido_em timestamptz not null default 'epoch',
  primary key (conversa_id, user_id)
);

create table if not exists mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references conversas on delete cascade,
  condominio_id uuid not null references condominios on delete cascade,
  autor_id uuid not null default auth.uid() references perfis,
  texto text not null check (length(texto) between 1 and 4000),
  origem text not null default 'app' check (origem in ('app', 'whatsapp')),
  notificar_whatsapp boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists mensagens_conversa_idx on mensagens (conversa_id, criado_em);

-- Registro de cada envio para o WhatsApp (gravado só pelas Edge Functions).
create table if not exists whatsapp_envios (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid references condominios on delete cascade,
  conversa_id uuid references conversas on delete set null,
  mensagem_id uuid references mensagens on delete set null,
  comunicado_id uuid references comunicados on delete set null,
  destinatario_id uuid references perfis on delete set null,
  telefone text,
  wamid text,                          -- id da mensagem no WhatsApp
  status text not null,                -- enviado | erro | simulado
  erro text,
  criado_em timestamptz not null default now()
);
create index if not exists whatsapp_envios_wamid_idx on whatsapp_envios (wamid);

create table if not exists cameras (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  nome text not null,
  local text,
  tipo text not null default 'hls' check (tipo in ('hls', 'mjpeg', 'imagem', 'embed')),
  url text not null,
  visivel_moradores boolean not null default false,
  ativa boolean not null default true,
  ordem int not null default 0
);

-- Prestadores são globais: o mesmo profissional atende vários condomínios.
-- user_id preenchido = o prestador tem conta própria; vazio = foi indicado
-- por um morador (criado_por) e ainda não reivindicou o perfil.
create table if not exists prestadores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references perfis on delete cascade,
  nome text not null,
  categoria text not null,
  descricao text,
  whatsapp text,
  email text,
  cidade text,
  foto_url text,
  criado_por uuid default auth.uid() references perfis on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists prestador_trabalhos (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references prestadores on delete cascade,
  titulo text not null,
  descricao text,
  foto_url text,
  criado_em timestamptz not null default now()
);

create table if not exists prestador_horarios (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references prestadores on delete cascade,
  inicio timestamptz not null,
  fim timestamptz not null,
  status text not null default 'livre' check (status in ('livre', 'solicitado', 'confirmado')),
  solicitado_por uuid references perfis on delete set null,
  condominio_id uuid references condominios on delete set null,
  observacao text,
  check (fim > inicio)
);

create table if not exists avaliacoes (
  id uuid primary key default gen_random_uuid(),
  prestador_id uuid not null references prestadores on delete cascade,
  user_id uuid not null default auth.uid() references perfis on delete cascade,
  condominio_id uuid references condominios on delete set null,
  nota int not null check (nota between 1 and 5),
  comentario text,
  criado_em timestamptz not null default now(),
  unique (prestador_id, user_id)
);

create table if not exists ocorrencias (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  user_id uuid not null default auth.uid() references perfis,
  categoria text not null default 'outro',
  titulo text not null,
  descricao text,
  foto_url text,
  status text not null default 'aberta' check (status in ('aberta', 'em_andamento', 'resolvida')),
  resposta text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);


-- =====================================================================
-- PLATAFORMA — venda do app para vários condomínios (SaaS)
-- Planos, assinaturas, faturas, equipe da plataforma e funil de vendas.
-- =====================================================================

create table if not exists planos (
  id text primary key,
  nome text not null,
  descricao text,
  preco_mensal numeric(10, 2) not null,
  limite_unidades int,                 -- null = ilimitado
  limite_cameras int,                  -- 0 = sem câmeras; null = ilimitado
  limite_whatsapp_mes int,             -- 0 = sem WhatsApp; null = ilimitado
  destaque boolean not null default false,
  ativo boolean not null default true,
  ordem int not null default 0
);

insert into planos (id, nome, descricao, preco_mensal, limite_unidades, limite_cameras, limite_whatsapp_mes, destaque, ordem) values
  ('essencial', 'Essencial', 'Para condomínios pequenos se organizarem: agenda, chat, comunicados, ocorrências e prestadores.', 149, 60, 0, 0, false, 1),
  ('profissional', 'Profissional', 'O mais escolhido: tudo do Essencial + avisos no WhatsApp e câmeras.', 299, 200, 8, 1000, true, 2),
  ('premium', 'Premium', 'Para condomínios grandes e síndicos profissionais: limites ampliados e câmeras ilimitadas.', 549, 500, null, 5000, false, 3)
on conflict (id) do nothing;

create table if not exists assinaturas (
  condominio_id uuid primary key references condominios on delete cascade,
  plano_id text not null references planos,
  status text not null default 'teste' check (status in ('teste', 'ativa', 'inadimplente', 'suspensa', 'cancelada')),
  teste_ate timestamptz,
  valor_mensal numeric(10, 2) not null default 0,   -- valor negociado (pode ter desconto)
  ciclo text not null default 'mensal' check (ciclo in ('mensal', 'anual')),
  dia_vencimento int not null default 10 check (dia_vencimento between 1 and 28),
  responsavel_nome text,
  responsavel_email text,
  responsavel_telefone text,
  documento text,                                   -- CNPJ do condomínio (obrigatório para emitir cobrança)
  gateway_cliente_id text,                          -- id do cliente no gateway de pagamento (Asaas: cus_…)
  origem text,                                      -- site, indicação, administradora parceira…
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  cancelado_em timestamptz
);

create table if not exists faturas (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  competencia date not null,                        -- 1º dia do mês de referência
  valor numeric(10, 2) not null,
  vencimento date not null,
  status text not null default 'aberta' check (status in ('aberta', 'paga', 'vencida', 'cancelada', 'estornada')),
  pago_em timestamptz,
  forma_pagamento text,
  valor_pago numeric(10, 2),
  link_pagamento text,                              -- página de pagamento (boleto, PIX ou cartão)
  gateway text,                                     -- 'asaas' quando emitida pelo gateway
  gateway_id text unique,                           -- id da cobrança no gateway (Asaas: pay_…)
  boleto_url text,
  pix_copia_cola text,
  observacao text,
  criado_em timestamptz not null default now(),
  unique (condominio_id, competencia)
);

-- Avisos recebidos do gateway (webhook). A chave impede processar o mesmo evento duas vezes.
create table if not exists gateway_eventos (
  id text primary key,
  evento text not null,
  gateway_id text,
  payload jsonb,
  recebido_em timestamptz not null default now()
);

create table if not exists admins_plataforma (
  user_id uuid primary key references perfis on delete cascade,
  papel text not null default 'suporte' check (papel in ('dono', 'vendas', 'suporte')),
  criado_em timestamptz not null default now()
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  nome_condominio text not null,
  contato_nome text,
  cargo text,                                       -- síndico, administradora, conselheiro…
  telefone text,
  email text,
  cidade text,
  unidades int,
  origem text not null default 'manual',            -- site, indicação, administradora, evento…
  etapa text not null default 'novo' check (etapa in ('novo', 'contato', 'demonstracao', 'proposta', 'fechado', 'perdido')),
  plano_interesse text references planos,
  valor_estimado numeric(10, 2),
  proximo_contato date,
  motivo_perda text,
  observacoes text,
  responsavel_id uuid references perfis on delete set null,
  condominio_id uuid references condominios on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- O condomínio só funciona com assinatura ativa, inadimplente (carência)
-- ou em período de teste ainda válido.
create or replace function assinatura_liberada(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select a.status in ('ativa', 'inadimplente') or (a.status = 'teste' and a.teste_ate > now())
    from assinaturas a where a.condominio_id = c), false);
$$;

create or replace function sou_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins_plataforma where user_id = auth.uid());
$$;

create or replace function sou_admin_dono() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins_plataforma where user_id = auth.uid() and papel = 'dono');
$$;

create or replace function unidades_em_uso(c uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(distinct lower(coalesce(bloco, '') || '/' || unidade))::int from membros
    where condominio_id = c and status = 'ativo' and unidade is not null
      and papel not in ('porteiro', 'funcionario', 'administradora');
$$;

create or replace function limites_plano(c uuid) returns planos
language sql stable security definer set search_path = public as $$
  select p.* from assinaturas a join planos p on p.id = a.plano_id where a.condominio_id = c;
$$;

create or replace function plano_tem_cameras(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select l.limite_cameras is null or l.limite_cameras > 0 from limites_plano(c) l where l.id is not null), false);
$$;

-- ---------------------------------------------------------------------
-- Funções auxiliares de permissão (usadas nas políticas abaixo)
-- ---------------------------------------------------------------------

create or replace function sou_membro(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros
    where condominio_id = c and user_id = auth.uid() and status = 'ativo')
    and assinatura_liberada(c);
$$;

create or replace function tenho_vinculo(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where condominio_id = c and user_id = auth.uid());
$$;

create or replace function sou_gestor(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros
    where condominio_id = c and user_id = auth.uid() and status = 'ativo'
      and papel in ('sindico', 'subsindico', 'administradora'))
    and assinatura_liberada(c);
$$;

-- Gestão sem depender da assinatura: para ver plano e faturas mesmo bloqueado.
create or replace function sou_gestor_conta(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros
    where condominio_id = c and user_id = auth.uid() and status = 'ativo'
      and papel in ('sindico', 'subsindico', 'administradora'));
$$;

-- Equipe = gestão + portaria + funcionários (acesso a todas as câmeras).
create or replace function sou_equipe(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros
    where condominio_id = c and user_id = auth.uid() and status = 'ativo'
      and papel in ('sindico', 'subsindico', 'administradora', 'porteiro', 'funcionario'))
    and assinatura_liberada(c);
$$;

create or replace function compartilha_condominio(outro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros eu join membros ele using (condominio_id)
    where eu.user_id = auth.uid() and eu.status = 'ativo' and ele.user_id = outro);
$$;

create or replace function sou_gestor_de(outro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros eu join membros ele using (condominio_id)
    where eu.user_id = auth.uid() and eu.status = 'ativo'
      and eu.papel in ('sindico', 'subsindico', 'administradora')
      and ele.user_id = outro);
$$;

create or replace function posso_ver_conversa(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversas c
    where c.id = cid and sou_membro(c.condominio_id)
      and (c.tipo = 'geral' or exists (
        select 1 from conversa_membros cm where cm.conversa_id = c.id and cm.user_id = auth.uid())));
$$;

create or replace function sou_dono_prestador(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from prestadores p where p.id = pid
    and (p.user_id = auth.uid() or (p.user_id is null and p.criado_por = auth.uid())));
$$;

-- O prestador vê nome/contato/endereço de quem pediu horário com ele
-- (o morador consente ao fazer o pedido).
create or replace function pediu_meu_horario(pessoa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from prestador_horarios h join prestadores p on p.id = h.prestador_id
    where h.solicitado_por = pessoa and p.user_id = auth.uid());
$$;

create or replace function condominio_do_meu_horario(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from prestador_horarios h join prestadores p on p.id = h.prestador_id
    where h.condominio_id = c and h.solicitado_por is not null and p.user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Cadastro: ao criar a conta no Supabase Auth, cria o perfil
-- ---------------------------------------------------------------------

create or replace function novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_tipo text := case when meta->>'tipo' = 'prestador' then 'prestador' else 'pessoa' end;
  v_whats text := nullif(regexp_replace(coalesce(meta->>'whatsapp', ''), '\D', '', 'g'), '');
begin
  if length(v_whats) <= 11 then v_whats := '55' || v_whats; end if;  -- DDI do Brasil
  insert into perfis (id, nome, tipo)
    values (new.id, coalesce(nullif(meta->>'nome', ''), split_part(new.email, '@', 1)), v_tipo);
  insert into perfis_privados (id, email, whatsapp, whatsapp_optin)
    values (new.id, new.email, v_whats, coalesce((meta->>'whatsapp_optin')::boolean, false));
  if v_tipo = 'prestador' then
    insert into prestadores (user_id, nome, categoria, whatsapp, email, cidade, criado_por)
      values (new.id, coalesce(nullif(meta->>'nome', ''), new.email),
              coalesce(nullif(meta->>'categoria', ''), 'Outros'), v_whats, new.email,
              meta->>'cidade', new.id);
  end if;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function novo_usuario();

-- ---------------------------------------------------------------------
-- Ações (RPC) — operações que precisam de regras além do RLS
-- ---------------------------------------------------------------------

create or replace function criar_condominio(p_nome text, p_endereco text, p_bloco text, p_unidade text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome do condomínio.'; end if;
  insert into condominios (nome, endereco) values (trim(p_nome), p_endereco) returning id into v_id;
  insert into membros (condominio_id, user_id, papel, bloco, unidade, status)
    values (v_id, auth.uid(), 'sindico', p_bloco, p_unidade, 'ativo');
  insert into conversas (condominio_id, tipo, titulo, criado_por)
    values (v_id, 'geral', 'Geral do condomínio', auth.uid());
  -- Teste grátis de 14 dias no plano Profissional.
  insert into assinaturas (condominio_id, plano_id, status, teste_ate, valor_mensal, origem, responsavel_email)
    select v_id, 'profissional', 'teste', now() + interval '14 days', p.preco_mensal, 'cadastro no app',
           (select email from perfis_privados where id = auth.uid())
    from planos p where p.id = 'profissional';
  return v_id;
end $$;

create or replace function entrar_condominio(p_codigo text, p_papel text, p_bloco text, p_unidade text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  select id into v_id from condominios where codigo_convite = upper(trim(p_codigo));
  if v_id is null then raise exception 'Código de convite inválido.'; end if;
  if p_papel not in ('morador', 'inquilino', 'porteiro', 'funcionario', 'conselheiro', 'administradora', 'subsindico', 'sindico') then
    raise exception 'Papel inválido.';
  end if;
  insert into membros (condominio_id, user_id, papel, bloco, unidade, status)
    values (v_id, auth.uid(), p_papel, p_bloco, p_unidade, 'pendente')
    on conflict (condominio_id, user_id) do nothing;
  return v_id;
end $$;

create or replace function abrir_conversa_direta(p_condominio uuid, p_outro uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not sou_membro(p_condominio) then raise exception 'Sem acesso a este condomínio.'; end if;
  if p_outro = auth.uid() then raise exception 'Escolha outra pessoa.'; end if;
  if not exists (select 1 from membros where condominio_id = p_condominio and user_id = p_outro and status = 'ativo') then
    raise exception 'Essa pessoa não é membro ativo do condomínio.';
  end if;
  select c.id into v_id from conversas c
    where c.condominio_id = p_condominio and c.tipo = 'direta'
      and exists (select 1 from conversa_membros where conversa_id = c.id and user_id = auth.uid())
      and exists (select 1 from conversa_membros where conversa_id = c.id and user_id = p_outro)
    limit 1;
  if v_id is null then
    insert into conversas (condominio_id, tipo, criado_por) values (p_condominio, 'direta', auth.uid())
      returning id into v_id;
    insert into conversa_membros (conversa_id, user_id) values (v_id, auth.uid()), (v_id, p_outro);
  end if;
  return v_id;
end $$;

create or replace function criar_grupo(p_condominio uuid, p_titulo text, p_membros uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not sou_gestor(p_condominio) then raise exception 'Só a gestão pode criar grupos.'; end if;
  insert into conversas (condominio_id, tipo, titulo, criado_por)
    values (p_condominio, 'grupo', p_titulo, auth.uid()) returning id into v_id;
  insert into conversa_membros (conversa_id, user_id)
    select v_id, m.user_id from membros m
    where m.condominio_id = p_condominio and m.status = 'ativo'
      and (m.user_id = any (p_membros) or m.user_id = auth.uid())
    on conflict do nothing;
  return v_id;
end $$;

create or replace function marcar_lida(p_conversa uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not posso_ver_conversa(p_conversa) then return; end if;
  insert into conversa_membros (conversa_id, user_id, ultimo_lido_em)
    values (p_conversa, auth.uid(), now())
    on conflict (conversa_id, user_id) do update set ultimo_lido_em = now();
end $$;

create or replace function solicitar_horario(p_horario uuid, p_condominio uuid, p_obs text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_condominio is not null and not sou_membro(p_condominio) then raise exception 'Sem acesso.'; end if;
  update prestador_horarios
    set status = 'solicitado', solicitado_por = auth.uid(), condominio_id = p_condominio, observacao = p_obs
    where id = p_horario and status = 'livre' and inicio > now();
  if not found then raise exception 'Esse horário não está mais disponível.'; end if;
end $$;

create or replace function cancelar_solicitacao(p_horario uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update prestador_horarios
    set status = 'livre', solicitado_por = null, condominio_id = null, observacao = null
    where id = p_horario and solicitado_por = auth.uid();
end $$;

-- ---------------------------------------------------------------------
-- Regras de negócio (gatilhos)
-- ---------------------------------------------------------------------

-- Reservas: valida antecedência, duração, bloqueio por serviço e define o
-- status inicial (pendente se o espaço exige aprovação do síndico).
create or replace function validar_reserva() returns trigger
language plpgsql security definer set search_path = public as $$
declare a areas;
begin
  select * into a from areas where id = new.area_id;
  if a.id is null or a.condominio_id <> new.condominio_id then raise exception 'Espaço inválido.'; end if;

  if tg_op = 'INSERT' then
    if not a.ativa then raise exception 'Este espaço está indisponível para reservas.'; end if;
    if new.inicio < now() + make_interval(hours => a.antecedencia_min_horas) then
      raise exception 'Reserve com pelo menos % h de antecedência.', a.antecedencia_min_horas;
    end if;
    if new.fim - new.inicio > make_interval(hours => a.duracao_max_horas) then
      raise exception 'Duração máxima neste espaço: % h.', a.duracao_max_horas;
    end if;
    new.status := case when a.exige_aprovacao then 'pendente' else 'confirmada' end;
    new.user_id := auth.uid();
  elsif tg_op = 'UPDATE' and not sou_gestor(new.condominio_id) then
    -- Morador só pode cancelar a própria reserva; nada mais.
    if new.status <> 'cancelada' or new.inicio <> old.inicio or new.fim <> old.fim
       or new.area_id <> old.area_id or new.user_id <> old.user_id then
      raise exception 'Você só pode cancelar a sua reserva.';
    end if;
  end if;

  if new.status in ('pendente', 'confirmada') and exists (
    select 1 from servicos s where s.area_id = new.area_id and s.bloqueia_area
      and s.status = 'agendado' and tstzrange(s.inicio, s.fim) && tstzrange(new.inicio, new.fim)) then
    raise exception 'Há um serviço agendado neste espaço nesse horário.';
  end if;
  return new;
end $$;

drop trigger if exists reservas_validar on reservas;
create trigger reservas_validar before insert or update on reservas
  for each row execute function validar_reserva();

-- Ocorrências: só a gestão muda status/resposta.
create or replace function validar_ocorrencia() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not sou_gestor(new.condominio_id) and
     (new.status is distinct from old.status or new.resposta is distinct from old.resposta) then
    raise exception 'Só a gestão pode alterar o andamento.';
  end if;
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists ocorrencias_validar on ocorrencias;
create trigger ocorrencias_validar before update on ocorrencias
  for each row execute function validar_ocorrencia();

-- Membros: ninguém altera o próprio papel/status (evita autopromoção).
create or replace function validar_membro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id = auth.uid() and (new.papel <> old.papel or new.status <> old.status) then
    raise exception 'Você não pode alterar o seu próprio papel ou status.';
  end if;
  return new;
end $$;

drop trigger if exists membros_validar on membros;
create trigger membros_validar before update on membros
  for each row execute function validar_membro();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table condominios enable row level security;
alter table perfis enable row level security;
alter table perfis_privados enable row level security;
alter table membros enable row level security;
alter table comunicados enable row level security;
alter table areas enable row level security;
alter table reservas enable row level security;
alter table servicos enable row level security;
alter table conversas enable row level security;
alter table conversa_membros enable row level security;
alter table mensagens enable row level security;
alter table whatsapp_envios enable row level security;
alter table cameras enable row level security;
alter table prestadores enable row level security;
alter table prestador_trabalhos enable row level security;
alter table prestador_horarios enable row level security;
alter table avaliacoes enable row level security;
alter table ocorrencias enable row level security;

create policy "ver condomínio" on condominios for select to authenticated
  using (tenho_vinculo(id) or condominio_do_meu_horario(id));
create policy "gestão edita condomínio" on condominios for update to authenticated
  using (sou_gestor(id)) with check (sou_gestor(id));

create policy "ver perfis" on perfis for select to authenticated
  using (id = auth.uid() or tipo = 'prestador' or compartilha_condominio(id) or pediu_meu_horario(id));
create policy "editar meu perfil" on perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and tipo = (select p.tipo from perfis p where p.id = auth.uid()));

create policy "ver dados privados" on perfis_privados for select to authenticated
  using (id = auth.uid() or sou_gestor_de(id) or pediu_meu_horario(id));
create policy "editar meus dados privados" on perfis_privados for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "ver membros" on membros for select to authenticated
  using (user_id = auth.uid() or sou_membro(condominio_id));
create policy "gestão edita membros" on membros for update to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));
create policy "sair ou remover membro" on membros for delete to authenticated
  using (user_id = auth.uid() or sou_gestor(condominio_id));

create policy "ver comunicados" on comunicados for select to authenticated using (sou_membro(condominio_id));
create policy "gestão publica comunicados" on comunicados for insert to authenticated
  with check (sou_gestor(condominio_id) and autor_id = auth.uid());
create policy "gestão edita comunicados" on comunicados for update to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));
create policy "gestão apaga comunicados" on comunicados for delete to authenticated using (sou_gestor(condominio_id));

create policy "ver áreas" on areas for select to authenticated using (sou_membro(condominio_id));
create policy "gestão cria áreas" on areas for insert to authenticated with check (sou_gestor(condominio_id));
create policy "gestão edita áreas" on areas for update to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));
create policy "gestão apaga áreas" on areas for delete to authenticated using (sou_gestor(condominio_id));

create policy "ver reservas" on reservas for select to authenticated using (sou_membro(condominio_id));
create policy "membro reserva" on reservas for insert to authenticated
  with check (sou_membro(condominio_id) and user_id = auth.uid());
create policy "dono ou gestão altera reserva" on reservas for update to authenticated
  using (user_id = auth.uid() or sou_gestor(condominio_id))
  with check (user_id = auth.uid() or sou_gestor(condominio_id));
create policy "gestão apaga reserva" on reservas for delete to authenticated using (sou_gestor(condominio_id));

create policy "ver serviços" on servicos for select to authenticated using (sou_membro(condominio_id));
create policy "gestão agenda serviços" on servicos for insert to authenticated with check (sou_gestor(condominio_id));
create policy "equipe atualiza serviços" on servicos for update to authenticated
  using (sou_equipe(condominio_id)) with check (sou_equipe(condominio_id));
create policy "gestão apaga serviços" on servicos for delete to authenticated using (sou_gestor(condominio_id));

create policy "ver conversas" on conversas for select to authenticated using (posso_ver_conversa(id));
create policy "gestão renomeia grupos" on conversas for update to authenticated
  using (sou_gestor(condominio_id) and tipo = 'grupo') with check (sou_gestor(condominio_id));
create policy "gestão apaga grupos" on conversas for delete to authenticated
  using (sou_gestor(condominio_id) and tipo = 'grupo');

create policy "ver participantes" on conversa_membros for select to authenticated using (posso_ver_conversa(conversa_id));

create policy "ler mensagens" on mensagens for select to authenticated using (posso_ver_conversa(conversa_id));
create policy "enviar mensagem" on mensagens for insert to authenticated
  with check (autor_id = auth.uid() and origem = 'app' and posso_ver_conversa(conversa_id)
    and condominio_id = (select c.condominio_id from conversas c where c.id = conversa_id));
create policy "apagar mensagem" on mensagens for delete to authenticated
  using (autor_id = auth.uid() or sou_gestor(condominio_id));

create policy "gestão vê envios" on whatsapp_envios for select to authenticated using (sou_gestor(condominio_id));

create policy "ver câmeras" on cameras for select to authenticated
  using (plano_tem_cameras(condominio_id)
    and (sou_equipe(condominio_id) or (visivel_moradores and ativa and sou_membro(condominio_id))));
create policy "gestão cria câmeras" on cameras for insert to authenticated with check (sou_gestor(condominio_id));
create policy "gestão edita câmeras" on cameras for update to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));
create policy "gestão apaga câmeras" on cameras for delete to authenticated using (sou_gestor(condominio_id));

create policy "ver prestadores" on prestadores for select to authenticated using (true);
create policy "indicar prestador" on prestadores for insert to authenticated
  with check (user_id is null and criado_por = auth.uid());
create policy "dono edita prestador" on prestadores for update to authenticated
  using (user_id = auth.uid() or (user_id is null and criado_por = auth.uid()))
  with check (user_id = auth.uid() or (user_id is null and criado_por = auth.uid()));
create policy "dono apaga prestador indicado" on prestadores for delete to authenticated
  using (user_id is null and criado_por = auth.uid());

create policy "ver trabalhos" on prestador_trabalhos for select to authenticated using (true);
create policy "dono publica trabalho" on prestador_trabalhos for insert to authenticated with check (sou_dono_prestador(prestador_id));
create policy "dono edita trabalho" on prestador_trabalhos for update to authenticated
  using (sou_dono_prestador(prestador_id)) with check (sou_dono_prestador(prestador_id));
create policy "dono apaga trabalho" on prestador_trabalhos for delete to authenticated using (sou_dono_prestador(prestador_id));

create policy "ver horários" on prestador_horarios for select to authenticated using (true);
create policy "dono cria horário" on prestador_horarios for insert to authenticated with check (sou_dono_prestador(prestador_id));
create policy "dono edita horário" on prestador_horarios for update to authenticated
  using (sou_dono_prestador(prestador_id)) with check (sou_dono_prestador(prestador_id));
create policy "dono apaga horário" on prestador_horarios for delete to authenticated using (sou_dono_prestador(prestador_id));

create policy "ver avaliações" on avaliacoes for select to authenticated using (true);
create policy "avaliar" on avaliacoes for insert to authenticated
  with check (user_id = auth.uid() and (condominio_id is null or sou_membro(condominio_id)));
create policy "editar minha avaliação" on avaliacoes for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "apagar minha avaliação" on avaliacoes for delete to authenticated using (user_id = auth.uid());

create policy "ver ocorrências" on ocorrencias for select to authenticated
  using (user_id = auth.uid() or sou_gestor(condominio_id));
create policy "abrir ocorrência" on ocorrencias for insert to authenticated
  with check (user_id = auth.uid() and sou_membro(condominio_id));
create policy "atualizar ocorrência" on ocorrencias for update to authenticated
  using (user_id = auth.uid() or sou_gestor(condominio_id))
  with check (user_id = auth.uid() or sou_gestor(condominio_id));
create policy "gestão apaga ocorrência" on ocorrencias for delete to authenticated using (sou_gestor(condominio_id));

-- ---------------------------------------------------------------------
-- Plataforma: limites do plano, painel do administrador e vendas
-- ---------------------------------------------------------------------

-- O que o app precisa saber sobre o plano (qualquer membro pode consultar).
create or replace function situacao_condominio(p_condominio uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a assinaturas; p planos;
begin
  if not (tenho_vinculo(p_condominio) or sou_admin()) then raise exception 'Sem acesso.'; end if;
  select * into a from assinaturas where condominio_id = p_condominio;
  select * into p from planos where id = a.plano_id;
  return jsonb_build_object(
    'status', coalesce(a.status, 'sem_assinatura'),
    'liberado', assinatura_liberada(p_condominio),
    'teste_ate', a.teste_ate,
    'plano_id', p.id, 'plano_nome', p.nome,
    'limite_unidades', p.limite_unidades, 'limite_cameras', p.limite_cameras,
    'limite_whatsapp_mes', p.limite_whatsapp_mes,
    'unidades_em_uso', unidades_em_uso(p_condominio),
    'whatsapp_mes', (select count(*) from whatsapp_envios w where w.condominio_id = p_condominio
                       and w.status <> 'erro' and w.criado_em >= date_trunc('month', now())));
end $$;

-- Limite de unidades do plano ao aprovar moradores.
create or replace function validar_limite_unidades() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; chave text;
begin
  if new.status <> 'ativo' or new.unidade is null or new.papel in ('porteiro', 'funcionario', 'administradora') then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'ativo' and old.unidade is not distinct from new.unidade
     and old.bloco is not distinct from new.bloco then return new; end if;
  select limite_unidades into lim from limites_plano(new.condominio_id);
  if lim is null then return new; end if;
  chave := lower(coalesce(new.bloco, '') || '/' || new.unidade);
  if exists (select 1 from membros where condominio_id = new.condominio_id and status = 'ativo' and id <> new.id
               and lower(coalesce(bloco, '') || '/' || unidade) = chave) then return new; end if;
  if unidades_em_uso(new.condominio_id) >= lim then
    raise exception 'Limite de % unidades do plano atingido. Faça upgrade do plano para aprovar mais unidades.', lim;
  end if;
  return new;
end $$;

drop trigger if exists membros_limite on membros;
create trigger membros_limite before insert or update on membros
  for each row execute function validar_limite_unidades();

create or replace function validar_limite_cameras() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int;
begin
  select limite_cameras into lim from limites_plano(new.condominio_id);
  if lim = 0 then raise exception 'O plano atual não inclui câmeras. Faça upgrade para o Profissional.'; end if;
  if lim is not null and (select count(*) from cameras where condominio_id = new.condominio_id) >= lim then
    raise exception 'Limite de % câmeras do plano atingido.', lim;
  end if;
  return new;
end $$;

drop trigger if exists cameras_limite on cameras;
create trigger cameras_limite before insert on cameras
  for each row execute function validar_limite_cameras();

-- Fatura paga: se não houver outra vencida, a assinatura volta a "ativa".
create or replace function apos_pagar_fatura() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paga' and old.status <> 'paga' then
    update assinaturas set status = 'ativa', atualizado_em = now()
      where condominio_id = new.condominio_id and status in ('inadimplente', 'suspensa')
        and not exists (select 1 from faturas f where f.condominio_id = new.condominio_id and f.status = 'vencida' and f.id <> new.id);
  end if;
  return new;
end $$;

drop trigger if exists faturas_pagamento on faturas;
create trigger faturas_pagamento after update on faturas
  for each row execute function apos_pagar_fatura();

-- Administrador cria um condomínio vendido (o síndico entra depois com o código).
create or replace function admin_criar_condominio(
  p_nome text, p_endereco text, p_plano text, p_status text, p_valor numeric, p_teste_dias int,
  p_responsavel_nome text, p_responsavel_email text, p_responsavel_telefone text, p_origem text, p_lead uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v condominios;
begin
  if not sou_admin() then raise exception 'Apenas administradores da plataforma.'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome do condomínio.'; end if;
  insert into condominios (nome, endereco) values (trim(p_nome), p_endereco) returning * into v;
  insert into conversas (condominio_id, tipo, titulo) values (v.id, 'geral', 'Geral do condomínio');
  insert into assinaturas (condominio_id, plano_id, status, teste_ate, valor_mensal, responsavel_nome,
                           responsavel_email, responsavel_telefone, origem)
    values (v.id, p_plano, coalesce(p_status, 'teste'),
            case when coalesce(p_status, 'teste') = 'teste' then now() + make_interval(days => coalesce(p_teste_dias, 14)) end,
            coalesce(p_valor, (select preco_mensal from planos where id = p_plano)),
            p_responsavel_nome, p_responsavel_email, p_responsavel_telefone, p_origem);
  if p_lead is not null then
    update leads set etapa = 'fechado', condominio_id = v.id, atualizado_em = now() where id = p_lead;
  end if;
  return jsonb_build_object('id', v.id, 'codigo_convite', v.codigo_convite);
end $$;

-- Números de uso por condomínio, sem expor conteúdo (mensagens, câmeras).
create or replace function admin_metricas()
returns table (condominio_id uuid, membros_ativos int, pendentes int, unidades int,
               mensagens_30d int, reservas_30d int, ocorrencias_abertas int, whatsapp_mes int, ultima_atividade timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not sou_admin() then raise exception 'Apenas administradores da plataforma.'; end if;
  return query
  select c.id,
    (select count(*) from membros m where m.condominio_id = c.id and m.status = 'ativo')::int,
    (select count(*) from membros m where m.condominio_id = c.id and m.status = 'pendente')::int,
    unidades_em_uso(c.id),
    (select count(*) from mensagens x where x.condominio_id = c.id and x.criado_em > now() - interval '30 days')::int,
    (select count(*) from reservas x where x.condominio_id = c.id and x.criado_em > now() - interval '30 days')::int,
    (select count(*) from ocorrencias x where x.condominio_id = c.id and x.status <> 'resolvida')::int,
    (select count(*) from whatsapp_envios x where x.condominio_id = c.id and x.status <> 'erro' and x.criado_em >= date_trunc('month', now()))::int,
    greatest((select max(criado_em) from mensagens x where x.condominio_id = c.id),
             (select max(criado_em) from reservas x where x.condominio_id = c.id),
             (select max(criado_em) from ocorrencias x where x.condominio_id = c.id))
  from condominios c;
end $$;

-- Gera as faturas do mês para assinaturas pagas (não duplica). Pode ser agendada com pg_cron.
create or replace function gerar_faturas(p_competencia date) returns int
language plpgsql security definer set search_path = public as $$
declare comp date := date_trunc('month', p_competencia)::date; n int;
begin
  -- sem usuário (auth.uid() nulo) = chamada do pg_cron/SQL Editor, que já roda como postgres
  if auth.uid() is not null and not sou_admin() then raise exception 'Apenas administradores da plataforma.'; end if;
  insert into faturas (condominio_id, competencia, valor, vencimento)
    select a.condominio_id, comp,
           case when a.ciclo = 'anual' then a.valor_mensal * 10 else a.valor_mensal end,
           comp + (a.dia_vencimento - 1)
    from assinaturas a
    where a.status in ('ativa', 'inadimplente') and a.valor_mensal > 0
      and (a.ciclo = 'mensal' or extract(month from a.criado_em) = extract(month from comp))
  on conflict (condominio_id, competencia) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Marca faturas vencidas e assinaturas inadimplentes (carência de 5 dias).
-- Pode ser agendada diariamente com pg_cron.
create or replace function atualizar_inadimplencia() returns jsonb
language plpgsql security definer set search_path = public as $$
declare f int; a int;
begin
  if auth.uid() is not null and not sou_admin() then raise exception 'Apenas administradores da plataforma.'; end if;
  update faturas set status = 'vencida' where status = 'aberta' and vencimento < current_date;
  get diagnostics f = row_count;
  update assinaturas s set status = 'inadimplente', atualizado_em = now()
    where s.status = 'ativa' and exists (select 1 from faturas x where x.condominio_id = s.condominio_id
      and x.status = 'vencida' and x.vencimento < current_date - 5);
  get diagnostics a = row_count;
  return jsonb_build_object('faturas_vencidas', f, 'assinaturas_inadimplentes', a);
end $$;

create or replace function admin_adicionar(p_email text, p_papel text) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not sou_admin_dono() then raise exception 'Apenas o dono da plataforma.'; end if;
  select id into v from auth.users where lower(email) = lower(trim(p_email));
  if v is null then raise exception 'Essa pessoa precisa criar uma conta no app primeiro.'; end if;
  insert into admins_plataforma (user_id, papel) values (v, p_papel)
    on conflict (user_id) do update set papel = excluded.papel;
end $$;

-- Formulário "Quero conhecer" da página de planos (não exige login).
create or replace function solicitar_contato(p_nome text, p_condominio text, p_telefone text, p_email text,
  p_cidade text, p_unidades int, p_cargo text, p_plano text, p_mensagem text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(p_condominio), '') = '' or (coalesce(trim(p_telefone), '') = '' and coalesce(trim(p_email), '') = '') then
    raise exception 'Informe o condomínio e um telefone ou e-mail.';
  end if;
  if exists (select 1 from leads where (telefone = p_telefone or email = p_email) and criado_em > now() - interval '1 hour') then
    return; -- já recebido há pouco (evita duplicados/spam)
  end if;
  insert into leads (nome_condominio, contato_nome, telefone, email, cidade, unidades, cargo, plano_interesse, origem, observacoes)
    values (left(trim(p_condominio), 120), left(p_nome, 120), left(p_telefone, 30), left(p_email, 120), left(p_cidade, 80),
            p_unidades, left(p_cargo, 60), nullif(p_plano, ''), 'site', left(p_mensagem, 1000));
end $$;

alter table planos enable row level security;
alter table assinaturas enable row level security;
alter table faturas enable row level security;
alter table admins_plataforma enable row level security;
alter table leads enable row level security;
alter table gateway_eventos enable row level security;

-- Bancos criados antes da integração com o gateway: acrescenta o que faltar.
alter table assinaturas add column if not exists gateway_cliente_id text;
alter table faturas add column if not exists valor_pago numeric(10, 2);
alter table faturas add column if not exists gateway text;
alter table faturas add column if not exists gateway_id text unique;
alter table faturas add column if not exists boleto_url text;
alter table faturas add column if not exists pix_copia_cola text;
alter table faturas drop constraint if exists faturas_status_check;
alter table faturas add constraint faturas_status_check
  check (status in ('aberta', 'paga', 'vencida', 'cancelada', 'estornada'));

create policy "planos são públicos" on planos for select to anon, authenticated using (true);
create policy "dono edita planos" on planos for all to authenticated using (sou_admin_dono()) with check (sou_admin_dono());

create policy "ver assinatura" on assinaturas for select to authenticated using (sou_admin() or sou_gestor_conta(condominio_id));
create policy "admin gerencia assinaturas" on assinaturas for all to authenticated using (sou_admin()) with check (sou_admin());

drop policy if exists "admin vê eventos do gateway" on gateway_eventos;
create policy "admin vê eventos do gateway" on gateway_eventos for select to authenticated using (sou_admin());
create policy "ver faturas" on faturas for select to authenticated using (sou_admin() or sou_gestor_conta(condominio_id));
create policy "admin gerencia faturas" on faturas for all to authenticated using (sou_admin()) with check (sou_admin());

create policy "ver equipe da plataforma" on admins_plataforma for select to authenticated using (sou_admin());
create policy "dono gerencia equipe" on admins_plataforma for all to authenticated using (sou_admin_dono()) with check (sou_admin_dono());

create policy "admin gerencia leads" on leads for all to authenticated using (sou_admin()) with check (sou_admin());

-- Suporte da plataforma: cadastros e contatos, mas NUNCA mensagens, câmeras ou reservas.
create policy "admin vê condomínios" on condominios for select to authenticated using (sou_admin());
create policy "admin edita condomínios" on condominios for update to authenticated using (sou_admin()) with check (sou_admin());
create policy "dono apaga condomínios" on condominios for delete to authenticated using (sou_admin_dono());
create policy "admin vê membros" on membros for select to authenticated using (sou_admin());
create policy "admin edita membros" on membros for update to authenticated using (sou_admin()) with check (sou_admin());
create policy "admin remove membros" on membros for delete to authenticated using (sou_admin());
create policy "admin vê perfis" on perfis for select to authenticated using (sou_admin());
create policy "admin vê contatos" on perfis_privados for select to authenticated using (sou_admin());

revoke execute on function situacao_condominio, admin_criar_condominio, admin_metricas, gerar_faturas,
  atualizar_inadimplencia, admin_adicionar, solicitar_contato from public;
grant execute on function situacao_condominio, admin_criar_condominio, admin_metricas, gerar_faturas,
  atualizar_inadimplencia, admin_adicionar to authenticated;
grant execute on function solicitar_contato to anon, authenticated;

-- Para virar o DONO da plataforma, depois de criar sua conta no app, rode:
--   insert into admins_plataforma (user_id, papel)
--     select id, 'dono' from auth.users where email = 'seu@email.com';

-- Funções RPC: só usuários logados podem chamar.
revoke execute on function criar_condominio, entrar_condominio, abrir_conversa_direta, criar_grupo,
  marcar_lida, solicitar_horario, cancelar_solicitacao from public, anon;
grant execute on function criar_condominio, entrar_condominio, abrir_conversa_direta, criar_grupo,
  marcar_lida, solicitar_horario, cancelar_solicitacao to authenticated;

-- ---------------------------------------------------------------------
-- Tempo real (chat e agenda atualizam sozinhos)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table mensagens, reservas, servicos, comunicados;

-- ---------------------------------------------------------------------
-- Arquivos (fotos de ocorrências e de trabalhos dos prestadores).
-- Cada usuário só grava dentro da pasta com o próprio id.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('arquivos', 'arquivos', true)
  on conflict (id) do nothing;

create policy "enviar arquivos na minha pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "apagar meus arquivos" on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = auth.uid()::text);


-- =====================================================================
-- Colaboradores, rotinas de tarefas, administradora e documentos
-- (o mesmo conteúdo de supabase/migracoes/2026-12-equipe-administradora.sql)
-- =====================================================================
-- ---------------------------------------------------------------------
-- 1. Colaboradores do condomínio, rotinas e tarefas
-- ---------------------------------------------------------------------

create table if not exists colaboradores (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  nome text not null,
  funcao text not null default 'outro' check (funcao in
    ('porteiro', 'zelador', 'faxineiro', 'jardineiro', 'manutencao', 'vigia', 'recepcionista', 'piscineiro', 'outro')),
  vinculo text not null default 'proprio' check (vinculo in ('proprio', 'terceirizado')),
  empresa text,
  telefone text,
  turno text,                                  -- ex.: "Manhã", "12x36 noturno"
  dias_semana int[] not null default '{1,2,3,4,5}',  -- 0 = domingo … 6 = sábado
  hora_inicio time,
  hora_fim time,
  user_id uuid references perfis on delete set null,  -- login no app (opcional)
  ativo boolean not null default true,
  observacoes text,
  criado_em timestamptz not null default now()
);
create index if not exists colaboradores_condo on colaboradores (condominio_id);

-- Rotina = tarefa que se repete (limpar o hall todo dia, ronda às 22h…).
create table if not exists rotinas (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  titulo text not null,
  descricao text,
  local text,
  colaborador_id uuid references colaboradores on delete set null,
  frequencia text not null default 'diaria' check (frequencia in ('diaria', 'semanal', 'mensal')),
  dias_semana int[] not null default '{1,2,3,4,5}',  -- usado na frequência semanal
  dia_mes int check (dia_mes between 1 and 31),      -- usado na frequência mensal
  horario time,
  duracao_min int,
  checklist text[] not null default '{}',
  exige_foto boolean not null default false,
  ativa boolean not null default true,
  inicio date not null default current_date,
  criado_em timestamptz not null default now()
);
create index if not exists rotinas_condo on rotinas (condominio_id);

-- Tarefa avulsa (acontece uma vez).
create table if not exists tarefas (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  titulo text not null,
  descricao text,
  local text,
  colaborador_id uuid references colaboradores on delete set null,
  data date not null,
  horario time,
  prioridade text not null default 'normal' check (prioridade in ('baixa', 'normal', 'alta')),
  checklist text[] not null default '{}',
  exige_foto boolean not null default false,
  ocorrencia_id uuid references ocorrencias on delete set null,
  criado_por uuid references perfis on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists tarefas_condo_data on tarefas (condominio_id, data);

-- Registro de execução (o "feito" do colaborador), com foto e checklist.
create table if not exists tarefa_execucoes (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  rotina_id uuid references rotinas on delete cascade,
  tarefa_id uuid references tarefas on delete cascade,
  data date not null,
  status text not null default 'feita' check (status in ('feita', 'nao_feita')),
  colaborador_id uuid references colaboradores on delete set null,
  feito_por uuid references perfis on delete set null,
  feito_em timestamptz not null default now(),
  observacao text,
  foto_url text,
  checklist jsonb not null default '[]',
  check ((rotina_id is null) <> (tarefa_id is null)),
  unique (rotina_id, data),
  unique (tarefa_id)
);
create index if not exists execucoes_condo_data on tarefa_execucoes (condominio_id, data);

-- A rotina acontece nesse dia? (mesma regra do app: src/lib/rotinas.js)
create or replace function rotina_ocorre(r rotinas, d date) returns boolean
language sql immutable as $$
  select r.ativa and d >= r.inicio and case r.frequencia
    when 'diaria' then true
    when 'semanal' then extract(dow from d)::int = any (r.dias_semana)
    when 'mensal' then extract(day from d)::int = least(coalesce(r.dia_mes, 1),
      extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int)
    else false end;
$$;

create or replace function hoje_br() returns date
language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- Tarefas que ficaram sem registro nos últimos N dias (rotinas) + avulsas vencidas.
create or replace function tarefas_atrasadas(c uuid, dias int default 7) returns int
language sql stable security definer set search_path = public as $$
  select (
    (select count(*) from rotinas r
       cross join generate_series(hoje_br() - dias, hoje_br() - 1, interval '1 day') g(d)
       where r.condominio_id = c and rotina_ocorre(r, g.d::date)
         and not exists (select 1 from tarefa_execucoes e where e.rotina_id = r.id and e.data = g.d::date))
  + (select count(*) from tarefas t
       where t.condominio_id = c and t.data < hoje_br()
         and not exists (select 1 from tarefa_execucoes e where e.tarefa_id = t.id))
  )::int;
$$;

create or replace function validar_execucao() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_condo uuid; v_foto boolean;
begin
  if new.rotina_id is not null then
    select condominio_id, exige_foto into v_condo, v_foto from rotinas where id = new.rotina_id;
  else
    select condominio_id, exige_foto into v_condo, v_foto from tarefas where id = new.tarefa_id;
  end if;
  if v_condo is null or v_condo <> new.condominio_id then raise exception 'Tarefa inválida.'; end if;
  if new.data > hoje_br() then raise exception 'Não dá para registrar uma tarefa de um dia que ainda não chegou.'; end if;
  if new.status = 'feita' and v_foto and coalesce(new.foto_url, '') = '' then
    raise exception 'Esta tarefa exige uma foto para ser concluída.';
  end if;
  if new.status = 'nao_feita' and coalesce(trim(new.observacao), '') = '' then
    raise exception 'Explique por que a tarefa não foi feita.';
  end if;
  if tg_op = 'INSERT' then
    new.feito_por := auth.uid();
    new.feito_em := now();
  end if;
  return new;
end $$;

drop trigger if exists execucoes_validar on tarefa_execucoes;
create trigger execucoes_validar before insert or update on tarefa_execucoes
  for each row execute function validar_execucao();

alter table colaboradores enable row level security;
alter table rotinas enable row level security;
alter table tarefas enable row level security;
alter table tarefa_execucoes enable row level security;

-- Moradores não veem a equipe; portaria e funcionários veem (e registram).
drop policy if exists "equipe vê colaboradores" on colaboradores;
drop policy if exists "gestão cuida dos colaboradores" on colaboradores;
create policy "equipe vê colaboradores" on colaboradores for select to authenticated using (sou_equipe(condominio_id));
create policy "gestão cuida dos colaboradores" on colaboradores for all to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));

drop policy if exists "equipe vê rotinas" on rotinas;
drop policy if exists "gestão cuida das rotinas" on rotinas;
create policy "equipe vê rotinas" on rotinas for select to authenticated using (sou_equipe(condominio_id));
create policy "gestão cuida das rotinas" on rotinas for all to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));

drop policy if exists "equipe vê tarefas" on tarefas;
drop policy if exists "gestão cuida das tarefas" on tarefas;
create policy "equipe vê tarefas" on tarefas for select to authenticated using (sou_equipe(condominio_id));
create policy "gestão cuida das tarefas" on tarefas for all to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));

drop policy if exists "equipe vê execuções" on tarefa_execucoes;
drop policy if exists "equipe registra execução" on tarefa_execucoes;
drop policy if exists "autor ou gestão corrige execução" on tarefa_execucoes;
drop policy if exists "autor ou gestão desfaz execução" on tarefa_execucoes;
create policy "equipe vê execuções" on tarefa_execucoes for select to authenticated using (sou_equipe(condominio_id));
create policy "equipe registra execução" on tarefa_execucoes for insert to authenticated with check (sou_equipe(condominio_id));
create policy "autor ou gestão corrige execução" on tarefa_execucoes for update to authenticated
  using (sou_gestor(condominio_id) or (feito_por = auth.uid() and sou_equipe(condominio_id)))
  with check (sou_gestor(condominio_id) or (feito_por = auth.uid() and sou_equipe(condominio_id)));
create policy "autor ou gestão desfaz execução" on tarefa_execucoes for delete to authenticated
  using (sou_gestor(condominio_id) or (feito_por = auth.uid() and sou_equipe(condominio_id)));

-- Tempo real: a gestão vê na hora quando a equipe marca uma tarefa.
do $$ begin
  alter publication supabase_realtime add table tarefa_execucoes, tarefas;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 2. Administradora de condomínios (carteira de vários condomínios)
-- ---------------------------------------------------------------------

create table if not exists administradoras (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cnpj text,
  email text,
  telefone text,
  codigo text not null unique default upper(substr(md5(random()::text), 1, 8)),
  criado_em timestamptz not null default now()
);

create table if not exists administradora_membros (
  id uuid primary key default gen_random_uuid(),
  administradora_id uuid not null references administradoras on delete cascade,
  user_id uuid not null references perfis on delete cascade,
  papel text not null default 'assistente' check (papel in ('dono', 'gerente', 'assistente')),
  criado_em timestamptz not null default now(),
  unique (administradora_id, user_id)
);

alter table condominios add column if not exists administradora_id uuid references administradoras on delete set null;
-- Vínculos criados automaticamente para a equipe da administradora.
alter table membros add column if not exists via_administradora boolean not null default false;

-- Documentos e vencimentos (AVCB, seguro, contratos, laudos, atas…).
create table if not exists documentos (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  titulo text not null,
  categoria text not null default 'outro' check (categoria in
    ('avcb', 'seguro', 'contrato', 'laudo', 'convencao', 'regimento', 'ata', 'licenca', 'outro')),
  arquivo_url text,
  validade date,
  publico boolean not null default false,       -- moradores podem ver
  observacoes text,
  criado_por uuid references perfis on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists documentos_condo on documentos (condominio_id);

create or replace function papel_na_administradora(a uuid) returns text
language sql stable security definer set search_path = public as $$
  select papel from administradora_membros where administradora_id = a and user_id = auth.uid();
$$;

create or replace function administradora_do_meu_condominio(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from condominios c join membros m on m.condominio_id = c.id
    where c.administradora_id = a and m.user_id = auth.uid() and m.status = 'ativo');
$$;

create or replace function mesma_administradora(outro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from administradora_membros eu join administradora_membros ele using (administradora_id)
    where eu.user_id = auth.uid() and ele.user_id = outro);
$$;

-- Equipe da administradora vira gestão ("administradora") de cada condomínio
-- da carteira. Assim todas as telas e permissões de gestão já funcionam.
create or replace function sincronizar_administradora(c uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_adm uuid;
begin
  select administradora_id into v_adm from condominios where id = c;
  delete from membros m where m.condominio_id = c and m.via_administradora
    and (v_adm is null or not exists (select 1 from administradora_membros am
      where am.administradora_id = v_adm and am.user_id = m.user_id));
  if v_adm is not null then
    insert into membros (condominio_id, user_id, papel, status, via_administradora)
      select c, am.user_id, 'administradora', 'ativo', true
      from administradora_membros am where am.administradora_id = v_adm
      on conflict (condominio_id, user_id) do nothing;
  end if;
end $$;

create or replace function condominio_trocou_administradora() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform sincronizar_administradora(new.id);
  return null;
end $$;

drop trigger if exists condominios_administradora on condominios;
create trigger condominios_administradora after insert or update of administradora_id on condominios
  for each row execute function condominio_trocou_administradora();

create or replace function equipe_administradora_mudou() returns trigger
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  for c in select id from condominios where administradora_id = coalesce(new.administradora_id, old.administradora_id) loop
    perform sincronizar_administradora(c);
  end loop;
  return null;
end $$;

drop trigger if exists administradora_membros_sync on administradora_membros;
create trigger administradora_membros_sync after insert or delete on administradora_membros
  for each row execute function equipe_administradora_mudou();

-- Só os RPCs abaixo trocam a administradora de um condomínio (com código).
create or replace function validar_condominio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.administradora_id is distinct from (case when tg_op = 'UPDATE' then old.administradora_id end)
     and coalesce(current_setting('app.vinculo_adm', true), '') <> '1' and not sou_admin() then
    raise exception 'Para trocar a administradora, use o código de vínculo dela.';
  end if;
  return new;
end $$;

drop trigger if exists condominios_validar on condominios;
create trigger condominios_validar before insert or update on condominios
  for each row execute function validar_condominio();

create or replace function criar_administradora(p_nome text, p_cnpj text, p_telefone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome da administradora.'; end if;
  insert into administradoras (nome, cnpj, telefone, email)
    values (trim(p_nome), nullif(trim(p_cnpj), ''), nullif(trim(p_telefone), ''),
            (select email from perfis_privados where id = auth.uid()))
    returning id into v_id;
  insert into administradora_membros (administradora_id, user_id, papel) values (v_id, auth.uid(), 'dono');
  return v_id;
end $$;

create or replace function administradora_adicionar(p_adm uuid, p_email text, p_papel text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_meu text := papel_na_administradora(p_adm);
begin
  if v_meu is null or v_meu = 'assistente' then raise exception 'Só o dono ou um gerente adiciona pessoas.'; end if;
  if p_papel not in ('gerente', 'assistente', 'dono') then raise exception 'Papel inválido.'; end if;
  if p_papel <> 'assistente' and v_meu <> 'dono' then raise exception 'Só o dono define gerentes e donos.'; end if;
  select id into v_user from perfis_privados where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'Essa pessoa precisa criar uma conta no app primeiro.'; end if;
  if v_user = auth.uid() then raise exception 'Você já faz parte da equipe.'; end if;
  insert into administradora_membros (administradora_id, user_id, papel) values (p_adm, v_user, p_papel)
    on conflict (administradora_id, user_id) do update set papel = excluded.papel;
end $$;

create or replace function vincular_administradora(p_condominio uuid, p_codigo text)
returns text language plpgsql security definer set search_path = public as $$
declare v_adm administradoras;
begin
  if not exists (select 1 from membros where condominio_id = p_condominio and user_id = auth.uid()
      and status = 'ativo' and papel in ('sindico', 'subsindico')) then
    raise exception 'Só o síndico ou subsíndico vincula a administradora.';
  end if;
  select * into v_adm from administradoras where codigo = upper(trim(p_codigo));
  if v_adm.id is null then raise exception 'Código da administradora inválido.'; end if;
  perform set_config('app.vinculo_adm', '1', true);
  update condominios set administradora_id = v_adm.id where id = p_condominio;
  perform set_config('app.vinculo_adm', '', true);
  return v_adm.nome;
end $$;

create or replace function desvincular_administradora(p_condominio uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_adm uuid;
begin
  select administradora_id into v_adm from condominios where id = p_condominio;
  if v_adm is null then return; end if;
  if not exists (select 1 from membros where condominio_id = p_condominio and user_id = auth.uid()
        and status = 'ativo' and papel in ('sindico', 'subsindico') and not via_administradora)
     and coalesce(papel_na_administradora(v_adm), 'assistente') not in ('dono', 'gerente') then
    raise exception 'Só o síndico ou o dono/gerente da administradora pode desfazer o vínculo.';
  end if;
  perform set_config('app.vinculo_adm', '1', true);
  update condominios set administradora_id = null where id = p_condominio;
  perform set_config('app.vinculo_adm', '', true);
end $$;

-- A administradora cadastra um condomínio novo (teste grátis de 14 dias).
create or replace function criar_condominio_administradora(p_adm uuid, p_nome text, p_endereco text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if coalesce(papel_na_administradora(p_adm), 'assistente') not in ('dono', 'gerente') then
    raise exception 'Só o dono ou um gerente cadastra condomínios.';
  end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome do condomínio.'; end if;
  perform set_config('app.vinculo_adm', '1', true);
  insert into condominios (nome, endereco, administradora_id) values (trim(p_nome), p_endereco, p_adm)
    returning id into v_id;
  perform set_config('app.vinculo_adm', '', true);
  insert into conversas (condominio_id, tipo, titulo, criado_por)
    values (v_id, 'geral', 'Geral do condomínio', auth.uid());
  insert into assinaturas (condominio_id, plano_id, status, teste_ate, valor_mensal, origem, responsavel_nome, responsavel_email)
    select v_id, 'profissional', 'teste', now() + interval '14 days', p.preco_mensal, 'administradora',
           (select nome from administradoras where id = p_adm), (select email from administradoras where id = p_adm)
    from planos p where p.id = 'profissional';
  return v_id;
end $$;

-- Painel da carteira: um resumo por condomínio, mesmo com acesso pausado.
create or replace function painel_administradora(p_adm uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if papel_na_administradora(p_adm) is null then raise exception 'Sem acesso a esta administradora.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'nome', c.nome, 'endereco', c.endereco, 'codigo_convite', c.codigo_convite,
      'status', coalesce(a.status, 'sem_assinatura'), 'teste_ate', a.teste_ate, 'plano_nome', p.nome,
      'liberado', assinatura_liberada(c.id), 'unidades', unidades_em_uso(c.id),
      'sindico', (select pf.nome from membros m join perfis pf on pf.id = m.user_id
                   where m.condominio_id = c.id and m.papel = 'sindico' and m.status = 'ativo' limit 1),
      'cadastros_pendentes', (select count(*) from membros m where m.condominio_id = c.id and m.status = 'pendente'),
      'reservas_pendentes', (select count(*) from reservas r where r.condominio_id = c.id and r.status = 'pendente' and r.inicio > now()),
      'ocorrencias_abertas', (select count(*) from ocorrencias o where o.condominio_id = c.id and o.status <> 'resolvida'),
      'tarefas_atrasadas', tarefas_atrasadas(c.id, 7),
      'docs_vencidos', (select count(*) from documentos d where d.condominio_id = c.id and d.validade < hoje_br()),
      'docs_vencendo', (select count(*) from documentos d where d.condominio_id = c.id and d.validade between hoje_br() and hoje_br() + 60),
      'servicos_7d', (select count(*) from servicos s where s.condominio_id = c.id and s.status = 'agendado'
                       and s.inicio between now() and now() + interval '7 days')
    ) order by c.nome)
    from condominios c
    left join assinaturas a on a.condominio_id = c.id
    left join planos p on p.id = a.plano_id
    where c.administradora_id = p_adm), '[]'::jsonb);
end $$;

-- Mesmo comunicado em vários condomínios da carteira de uma vez.
create or replace function comunicado_em_massa(p_adm uuid, p_condominios uuid[], p_titulo text, p_corpo text)
returns uuid[] language plpgsql security definer set search_path = public as $$
declare v_ids uuid[];
begin
  if papel_na_administradora(p_adm) is null then raise exception 'Sem acesso a esta administradora.'; end if;
  if coalesce(trim(p_titulo), '') = '' or coalesce(trim(p_corpo), '') = '' then raise exception 'Preencha título e texto.'; end if;
  with novos as (
    insert into comunicados (condominio_id, autor_id, titulo, corpo)
      select c.id, auth.uid(), trim(p_titulo), p_corpo from condominios c
      where c.administradora_id = p_adm and c.id = any (p_condominios) and assinatura_liberada(c.id)
      returning id)
  select array_agg(id) into v_ids from novos;
  return coalesce(v_ids, '{}');
end $$;

alter table administradoras enable row level security;
alter table administradora_membros enable row level security;
alter table documentos enable row level security;

drop policy if exists "ver administradora" on administradoras;
drop policy if exists "dono ou gerente edita administradora" on administradoras;
drop policy if exists "admin da plataforma vê administradoras" on administradoras;
create policy "ver administradora" on administradoras for select to authenticated
  using (papel_na_administradora(id) is not null or administradora_do_meu_condominio(id));
create policy "dono ou gerente edita administradora" on administradoras for update to authenticated
  using (papel_na_administradora(id) in ('dono', 'gerente')) with check (papel_na_administradora(id) in ('dono', 'gerente'));
create policy "admin da plataforma vê administradoras" on administradoras for select to authenticated using (sou_admin());

drop policy if exists "ver equipe da administradora" on administradora_membros;
drop policy if exists "dono muda papéis" on administradora_membros;
drop policy if exists "dono remove ou pessoa sai" on administradora_membros;
create policy "ver equipe da administradora" on administradora_membros for select to authenticated
  using (user_id = auth.uid() or papel_na_administradora(administradora_id) is not null);
create policy "dono muda papéis" on administradora_membros for update to authenticated
  using (papel_na_administradora(administradora_id) = 'dono' and user_id <> auth.uid())
  with check (papel_na_administradora(administradora_id) = 'dono');
create policy "dono remove ou pessoa sai" on administradora_membros for delete to authenticated
  using ((papel_na_administradora(administradora_id) = 'dono' and user_id <> auth.uid())
         or (user_id = auth.uid() and papel <> 'dono'));

drop policy if exists "colegas da administradora se veem" on perfis;
create policy "colegas da administradora se veem" on perfis for select to authenticated using (mesma_administradora(id));

drop policy if exists "ver documentos" on documentos;
drop policy if exists "gestão cuida dos documentos" on documentos;
create policy "ver documentos" on documentos for select to authenticated
  using (sou_gestor(condominio_id) or (publico and sou_membro(condominio_id)));
create policy "gestão cuida dos documentos" on documentos for all to authenticated
  using (sou_gestor(condominio_id)) with check (sou_gestor(condominio_id));

revoke execute on function criar_administradora, administradora_adicionar, vincular_administradora,
  desvincular_administradora, criar_condominio_administradora, painel_administradora, comunicado_em_massa,
  tarefas_atrasadas, sincronizar_administradora from public, anon;
grant execute on function criar_administradora, administradora_adicionar, vincular_administradora,
  desvincular_administradora, criar_condominio_administradora, painel_administradora, comunicado_em_massa
  to authenticated;

-- =====================================================================
-- Jogos do condomínio: partidas e ranking (idempotente)
-- Cada partida guarda a pontuação de um morador num jogo. O ranking do
-- condomínio soma o melhor resultado de cada pessoa em cada jogo.
-- =====================================================================
create table if not exists jogo_partidas (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  user_id uuid not null references perfis on delete cascade default auth.uid(),
  jogo text not null,
  pontos int not null check (pontos between 0 and 300),
  acertos int check (acertos >= 0),
  total int check (total >= 0),
  criado_em timestamptz not null default now()
);
create index if not exists jogo_partidas_condo on jogo_partidas (condominio_id, criado_em desc);
-- Jogos educativos + passatempos (a lista cresce: recria a regra sempre com todos).
alter table jogo_partidas drop constraint if exists jogo_partidas_jogo_check;
alter table jogo_partidas add constraint jogo_partidas_jogo_check check (jogo in
  ('quiz', 'lixo', 'desperdicio', 'conflitos', 'memoria',
   'palavra', 'cacapalavras', 'apagaluz', 'encanador', 'portaria'));

alter table jogo_partidas enable row level security;
drop policy if exists "vizinhos veem o ranking" on jogo_partidas;
drop policy if exists "registro a minha partida" on jogo_partidas;
drop policy if exists "apago a minha partida" on jogo_partidas;
create policy "vizinhos veem o ranking" on jogo_partidas for select to authenticated
  using (sou_membro(condominio_id));
create policy "registro a minha partida" on jogo_partidas for insert to authenticated
  with check (user_id = auth.uid() and sou_membro(condominio_id));
create policy "apago a minha partida" on jogo_partidas for delete to authenticated
  using (user_id = auth.uid());
-- Sem update: pontuação registrada não muda.

-- =====================================================================
-- Minha pasta: contas da casa e documentos pessoais do morador (idempotente)
-- PRIVADO: só o próprio dono vê. Nem síndico, nem administradora, nem a
-- equipe da plataforma têm política de leitura nestas tabelas.
-- =====================================================================
create table if not exists minhas_contas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references perfis on delete cascade default auth.uid(),
  tipo text not null default 'outro' check (tipo in
    ('condominio', 'agua', 'luz', 'gas', 'internet', 'iptu', 'aluguel', 'seguro', 'celular', 'outro')),
  descricao text,
  valor numeric(12, 2) check (valor is null or valor >= 0),
  vencimento date not null,
  pago_em date,
  codigo text,                 -- linha digitável do boleto ou PIX copia e cola
  boleto_url text,             -- arquivo no bucket privado ("privado:<caminho>")
  comprovante_url text,
  recorrente boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists minhas_contas_dono on minhas_contas (user_id, vencimento);

create table if not exists meus_documentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references perfis on delete cascade default auth.uid(),
  titulo text not null,
  categoria text not null default 'outro' check (categoria in
    ('planta', 'escritura', 'contrato', 'pessoal', 'veiculo', 'garantia', 'manual', 'seguro', 'saude', 'pet', 'outro')),
  arquivo_url text,
  validade date,
  observacoes text,
  criado_em timestamptz not null default now()
);
create index if not exists meus_documentos_dono on meus_documentos (user_id);

alter table minhas_contas enable row level security;
alter table meus_documentos enable row level security;
drop policy if exists "só eu vejo as minhas contas" on minhas_contas;
drop policy if exists "só eu vejo os meus documentos" on meus_documentos;
create policy "só eu vejo as minhas contas" on minhas_contas for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "só eu vejo os meus documentos" on meus_documentos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Arquivos privados (boletos, comprovantes, documentos): bucket NÃO público.
-- O app abre cada arquivo com um link assinado que vale poucos minutos.
insert into storage.buckets (id, name, public) values ('privado', 'privado', false)
  on conflict (id) do update set public = false;
drop policy if exists "ler meus arquivos privados" on storage.objects;
drop policy if exists "enviar meus arquivos privados" on storage.objects;
drop policy if exists "apagar meus arquivos privados" on storage.objects;
create policy "ler meus arquivos privados" on storage.objects for select to authenticated
  using (bucket_id = 'privado' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "enviar meus arquivos privados" on storage.objects for insert to authenticated
  with check (bucket_id = 'privado' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "apagar meus arquivos privados" on storage.objects for delete to authenticated
  using (bucket_id = 'privado' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- Minha agenda (dentro da Minha pasta) + sincronização com o Google Agenda
-- (idempotente). PRIVADO: só o dono vê os compromissos.
-- =====================================================================
create table if not exists meus_compromissos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references perfis on delete cascade default auth.uid(),
  titulo text not null,
  inicio timestamptz not null,
  fim timestamptz,
  dia_todo boolean not null default false,
  local text,
  observacoes text,
  lembrete_min int default 60 check (lembrete_min is null or lembrete_min between 0 and 40320),
  origem text not null default 'app' check (origem in ('app', 'google')),
  google_event_id text,
  pendente_google boolean not null default true,  -- precisa ser enviado/atualizado no Google
  atualizado_em timestamptz not null default now(),
  criado_em timestamptz not null default now()
);
create index if not exists meus_compromissos_dono on meus_compromissos (user_id, inicio);
create unique index if not exists meus_compromissos_google on meus_compromissos (user_id, google_event_id) where google_event_id is not null;

-- As contas da Minha pasta também vão para o Google (dia do vencimento).
alter table minhas_contas add column if not exists google_event_id text;
alter table minhas_contas add column if not exists pendente_google boolean not null default true;

alter table meus_compromissos enable row level security;
drop policy if exists "só eu vejo os meus compromissos" on meus_compromissos;
create policy "só eu vejo os meus compromissos" on meus_compromissos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Toda alteração feita pelo app marca o item para ir ao Google.
-- A Edge Function (service_role, auth.uid() nulo) é quem desmarca.
create or replace function marcar_pendente_google() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then
    new.pendente_google := true;
    if tg_table_name = 'meus_compromissos' then new.atualizado_em := now(); end if;
  end if;
  return new;
end $$;
drop trigger if exists compromisso_pendente_google on meus_compromissos;
create trigger compromisso_pendente_google before insert or update on meus_compromissos
  for each row execute function marcar_pendente_google();
drop trigger if exists conta_pendente_google on minhas_contas;
create trigger conta_pendente_google before insert or update on minhas_contas
  for each row execute function marcar_pendente_google();

-- Conexão com o Google. O refresh_token NUNCA é legível pelo navegador:
-- o app só enxerga e-mail e datas (permissão por coluna).
create table if not exists google_conexoes (
  user_id uuid primary key references perfis on delete cascade,
  email text,
  refresh_token text not null,
  calendario text not null default 'primary',
  conectado_em timestamptz not null default now(),
  ultimo_sync timestamptz,
  erro text
);
alter table google_conexoes enable row level security;
drop policy if exists "vejo a minha conexão google" on google_conexoes;
create policy "vejo a minha conexão google" on google_conexoes for select to authenticated using (user_id = auth.uid());
revoke all on google_conexoes from anon, authenticated;
grant select (user_id, email, calendario, conectado_em, ultimo_sync, erro) on google_conexoes to authenticated;
-- inclusão, troca e remoção só pela Edge Function "google-agenda" (service_role).

-- Agendamento sugerido (a cada 15 min), depois de publicar a função:
--   select cron.schedule('google-agenda', '*/15 * * * *', $$
--     select net.http_post(url := 'https://<PROJETO>.supabase.co/functions/v1/google-agenda',
--       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', '<GOOGLE_CRON_TOKEN>'),
--       body := '{"acao":"sincronizar_todos"}'::jsonb) $$);

-- =====================================================================
-- Dependentes do morador (idempotente)
-- O titular cadastra; gestão e portaria (equipe) consultam para liberar a
-- entrada e em emergências. Vizinhos não veem.
-- =====================================================================
create table if not exists dependentes (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  user_id uuid not null references perfis on delete cascade default auth.uid(),  -- titular
  nome text not null check (length(trim(nome)) > 0),
  parentesco text not null default 'outro' check (parentesco in
    ('conjuge', 'filho', 'enteado', 'pai_mae', 'irmao', 'avo', 'neto', 'outro_parente', 'empregado', 'outro')),
  nascimento date,
  documento text,
  telefone text,
  mora_no_imovel boolean not null default true,
  acesso_livre boolean not null default true,   -- portaria libera sem precisar avisar
  observacoes text,                            -- ex.: alergia, necessidade especial, contato de emergência
  criado_em timestamptz not null default now()
);
create index if not exists dependentes_titular on dependentes (condominio_id, user_id);

alter table dependentes enable row level security;
drop policy if exists "titular e equipe veem dependentes" on dependentes;
drop policy if exists "titular cadastra dependentes" on dependentes;
drop policy if exists "titular altera dependentes" on dependentes;
drop policy if exists "titular remove dependentes" on dependentes;
create policy "titular e equipe veem dependentes" on dependentes for select to authenticated
  using (user_id = auth.uid() or sou_equipe(condominio_id));
create policy "titular cadastra dependentes" on dependentes for insert to authenticated
  with check (user_id = auth.uid() and sou_membro(condominio_id));
create policy "titular altera dependentes" on dependentes for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and sou_membro(condominio_id));
create policy "titular remove dependentes" on dependentes for delete to authenticated
  using (user_id = auth.uid() or sou_gestor(condominio_id));

-- ---------------------------------------------------------------------
-- Foto e reconhecimento facial (opcionais)
-- Rosto é dado biométrico sensível (LGPD art. 11): só com autorização
-- específica, registrada com data; para menores, do responsável (art. 14).
-- facial_status: nao → pendente (autorizou, falta cadastrar no equipamento)
--   → cadastrado → remover (retirou a autorização ou trocou de situação) → nao
-- ---------------------------------------------------------------------
alter table dependentes add column if not exists foto_url text;
alter table dependentes add column if not exists facial_autorizado boolean not null default false;
alter table dependentes add column if not exists facial_autorizado_em timestamptz;
alter table dependentes add column if not exists facial_status text not null default 'nao';
alter table dependentes drop constraint if exists dependentes_facial_status_check;
alter table dependentes add constraint dependentes_facial_status_check check (facial_status in ('nao', 'pendente', 'cadastrado', 'remover'));

-- Identificação do próprio titular na portaria (foto e reconhecimento facial).
create table if not exists identificacao_titular (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  user_id uuid not null references perfis on delete cascade default auth.uid(),
  foto_url text,
  facial_autorizado boolean not null default false,
  facial_autorizado_em timestamptz,
  facial_status text not null default 'nao' check (facial_status in ('nao', 'pendente', 'cadastrado', 'remover')),
  atualizado_em timestamptz not null default now(),
  unique (condominio_id, user_id)
);
alter table identificacao_titular enable row level security;
drop policy if exists "titular e equipe veem identificação" on identificacao_titular;
drop policy if exists "titular cria identificação" on identificacao_titular;
drop policy if exists "titular altera identificação" on identificacao_titular;
drop policy if exists "titular remove identificação" on identificacao_titular;
create policy "titular e equipe veem identificação" on identificacao_titular for select to authenticated
  using (user_id = auth.uid() or sou_equipe(condominio_id));
create policy "titular cria identificação" on identificacao_titular for insert to authenticated
  with check (user_id = auth.uid() and sou_membro(condominio_id));
create policy "titular altera identificação" on identificacao_titular for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "titular remove identificação" on identificacao_titular for delete to authenticated
  using (user_id = auth.uid());

-- Pessoas já cadastradas no equipamento que saíram do app: a portaria precisa apagar lá.
create table if not exists facial_remocoes (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references condominios on delete cascade,
  nome text not null,
  unidade text,
  criado_em timestamptz not null default now(),
  resolvido_em timestamptz
);
alter table facial_remocoes enable row level security;
drop policy if exists "equipe vê remoções faciais" on facial_remocoes;
drop policy if exists "equipe resolve remoções faciais" on facial_remocoes;
create policy "equipe vê remoções faciais" on facial_remocoes for select to authenticated using (sou_equipe(condominio_id));
create policy "equipe resolve remoções faciais" on facial_remocoes for update to authenticated
  using (sou_equipe(condominio_id)) with check (sou_equipe(condominio_id));

-- A situação acompanha a autorização e a foto; o morador não consegue
-- "marcar como cadastrado" (só a equipe, pela função marcar_facial).
create or replace function facial_acompanha_autorizacao() returns trigger language plpgsql as $$
declare antes text := case when tg_op = 'UPDATE' then old.facial_status else 'nao' end;
begin
  if tg_op = 'UPDATE' and current_setting('app.facial_equipe', true) = '1' then return new; end if;
  new.facial_status := antes;
  if new.facial_autorizado and new.foto_url is not null then
    if tg_op = 'INSERT' or not old.facial_autorizado then new.facial_autorizado_em := now(); end if;
    if antes in ('nao', 'remover') or (tg_op = 'UPDATE' and old.foto_url is distinct from new.foto_url) then
      new.facial_status := 'pendente';
    end if;
  else
    new.facial_autorizado := false;
    new.facial_autorizado_em := null;
    new.facial_status := case when antes in ('cadastrado', 'remover') then 'remover' else 'nao' end;
  end if;
  if tg_table_name = 'identificacao_titular' then new.atualizado_em := now(); end if;
  return new;
end $$;
drop trigger if exists dependente_facial on dependentes;
create trigger dependente_facial before insert or update on dependentes
  for each row execute function facial_acompanha_autorizacao();
drop trigger if exists titular_facial on identificacao_titular;
create trigger titular_facial before insert or update on identificacao_titular
  for each row execute function facial_acompanha_autorizacao();

-- Dependente apagado que estava no equipamento: fica o aviso para a portaria remover.
create or replace function dependente_removido_facial() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.facial_status in ('cadastrado', 'remover') then
    insert into facial_remocoes (condominio_id, nome, unidade)
    select old.condominio_id, old.nome, nullif(concat_ws('-', m.bloco, m.unidade), '')
      from (select 1) x left join membros m on m.condominio_id = old.condominio_id and m.user_id = old.user_id limit 1;
  end if;
  return old;
end $$;
drop trigger if exists dependente_removido on dependentes;
create trigger dependente_removido after delete on dependentes
  for each row execute function dependente_removido_facial();

-- Equipe marca: pendente → cadastrado (cadastrou no equipamento) ou remover → nao (apagou de lá).
create or replace function marcar_facial(p_tipo text, p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid; atual text;
begin
  if p_tipo = 'dependente' then select condominio_id, facial_status into c, atual from dependentes where id = p_id;
  elsif p_tipo = 'titular' then select condominio_id, facial_status into c, atual from identificacao_titular where id = p_id;
  else raise exception 'Tipo inválido'; end if;
  if c is null or not sou_equipe(c) then raise exception 'Sem permissão.'; end if;
  if not ((atual = 'pendente' and p_status = 'cadastrado') or (atual = 'remover' and p_status = 'nao') or (atual = 'cadastrado' and p_status = 'pendente')) then
    raise exception 'Mudança de situação não permitida (% → %).', atual, p_status;
  end if;
  perform set_config('app.facial_equipe', '1', true);
  if p_tipo = 'dependente' then update dependentes set facial_status = p_status where id = p_id;
  else update identificacao_titular set facial_status = p_status where id = p_id; end if;
  perform set_config('app.facial_equipe', '', true);
end $$;
revoke execute on function marcar_facial from public, anon;
grant execute on function marcar_facial to authenticated;

-- Fotos de identificação: bucket privado "rostos". O dono envia na própria pasta;
-- a equipe do condomínio só abre as fotos de quem está cadastrado lá.
insert into storage.buckets (id, name, public) values ('rostos', 'rostos', false)
  on conflict (id) do update set public = false;
drop policy if exists "ver fotos de identificação" on storage.objects;
drop policy if exists "enviar minhas fotos de identificação" on storage.objects;
drop policy if exists "apagar minhas fotos de identificação" on storage.objects;
create policy "ver fotos de identificação" on storage.objects for select to authenticated
  using (bucket_id = 'rostos' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.dependentes d where d.foto_url = 'rostos:' || name and public.sou_equipe(d.condominio_id))
    or exists (select 1 from public.identificacao_titular t where t.foto_url = 'rostos:' || name and public.sou_equipe(t.condominio_id))));
create policy "enviar minhas fotos de identificação" on storage.objects for insert to authenticated
  with check (bucket_id = 'rostos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "apagar minhas fotos de identificação" on storage.objects for delete to authenticated
  using (bucket_id = 'rostos' and (storage.foldername(name))[1] = auth.uid()::text);
