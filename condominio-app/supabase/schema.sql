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

-- ---------------------------------------------------------------------
-- Funções auxiliares de permissão (usadas nas políticas abaixo)
-- ---------------------------------------------------------------------

create or replace function sou_membro(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros
    where condominio_id = c and user_id = auth.uid() and status = 'ativo');
$$;

create or replace function tenho_vinculo(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where condominio_id = c and user_id = auth.uid());
$$;

create or replace function sou_gestor(c uuid) returns boolean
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
      and papel in ('sindico', 'subsindico', 'administradora', 'porteiro', 'funcionario'));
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
  using (sou_equipe(condominio_id) or (visivel_moradores and ativa and sou_membro(condominio_id)));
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
