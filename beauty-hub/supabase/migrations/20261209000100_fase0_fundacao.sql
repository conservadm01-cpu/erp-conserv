-- =============================================================================
-- BEAUTY HUB | Fase 0 — Fundação técnica, segurança e arquitetura multiempresa
-- Migration 1/3. Requer Supabase (schema auth, papéis anon/authenticated).
--
-- Princípios:
--   * Isolamento por organização garantido por RLS (não pelo frontend).
--   * Permissões por papel (RBAC) armazenadas no banco: role_permissions.
--   * A controladora NÃO herda acesso às empresas filhas: o acesso depende de
--     uma concessão explícita (controller_access_grants), com escopo e validade,
--     autorizada pela própria empresa filha.
--   * Administradores da plataforma Beauty Hub não acessam dados operacionais
--     dos clientes; atuam apenas no catálogo comercial e nas assinaturas.
--   * Toda alteração relevante gera trilha de auditoria imutável.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.organization_type as enum
  ('controller','brand_company','salon','supplier','distributor');
create type public.tax_regime as enum
  ('simples_nacional','lucro_presumido','lucro_real','mei','other');
create type public.member_role as enum
  ('org_owner','org_admin','finance','sales_manager','sales_rep','buyer',
   'inventory','salon_manager','professional','customer_support','viewer');
create type public.record_status as enum ('active','inactive','blocked','pending');
create type public.permission_action as enum ('read','create','update','delete','approve');
create type public.controller_access_level as enum ('read','manage');

-- -----------------------------------------------------------------------------
-- Utilitários
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Normaliza CNPJ (numérico ou alfanumérico): remove pontuação e converte para maiúsculas.
create or replace function public.normalize_cnpj(v text)
returns text language sql immutable as $$
  select nullif(upper(regexp_replace(coalesce(v,''), '[^0-9A-Za-z]', '', 'g')), '')
$$;

-- Valida CNPJ numérico e alfanumérico (IN RFB nº 2.229/2024, vigente desde jul/2026):
-- 12 posições [0-9A-Z] + 2 dígitos verificadores numéricos; valor do caractere = ASCII - 48.
create or replace function public.is_valid_cnpj(v text)
returns boolean language plpgsql immutable as $$
declare
  c text := public.normalize_cnpj(v);
  w1 int[] := array[5,4,3,2,9,8,7,6,5,4,3,2];
  w2 int[] := array[6,5,4,3,2,9,8,7,6,5,4,3,2];
  s int; r int; d1 int; d2 int; i int;
begin
  if c is null or c !~ '^[0-9A-Z]{12}[0-9]{2}$' or c ~ '^(.)\1{13}$' then
    return false;
  end if;
  s := 0;
  for i in 1..12 loop s := s + (ascii(substr(c,i,1)) - 48) * w1[i]; end loop;
  r := s % 11; d1 := case when r < 2 then 0 else 11 - r end;
  s := 0;
  for i in 1..13 loop s := s + (ascii(substr(c,i,1)) - 48) * w2[i]; end loop;
  r := s % 11; d2 := case when r < 2 then 0 else 11 - r end;
  return substr(c,13,1)::int = d1 and substr(c,14,1)::int = d2;
end $$;

-- -----------------------------------------------------------------------------
-- Administradores da plataforma (equipe Beauty Hub)
-- Cadastro somente via SQL Editor/service role.
-- -----------------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Organizações: controladora, empresas de marca, salões, fornecedores, distribuidores
-- Hierarquia de 2 níveis: controladora -> empresas.
-- -----------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  parent_organization_id uuid references public.organizations(id) on delete restrict,
  organization_type public.organization_type not null,
  legal_name text not null check (length(btrim(legal_name)) between 2 and 200),
  trade_name text check (trade_name is null or length(trade_name) <= 200),
  cnpj text check (cnpj is null or public.is_valid_cnpj(cnpj)),
  tax_regime public.tax_regime,
  state_registration text,
  municipal_registration text,
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  country_code char(2) not null default 'BR',
  state char(2) check (state is null or state ~ '^[A-Z]{2}$'),
  city text,
  status public.record_status not null default 'active',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_organization_id is null or parent_organization_id <> id)
);
create unique index organizations_cnpj_unique on public.organizations(cnpj) where cnpj is not null;
create index organizations_parent_idx on public.organizations(parent_organization_id);

-- -----------------------------------------------------------------------------
-- Vínculos usuário x organização
-- -----------------------------------------------------------------------------
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null,
  status public.record_status not null default 'active',
  -- false = o usuário só acessa as marcas listadas em member_brand_scopes (Fase 1)
  all_brands boolean not null default true,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members(user_id) where status = 'active';

-- -----------------------------------------------------------------------------
-- RBAC: recursos e matriz papel x recurso x ação
-- Novas fases acrescentam recursos (ex.: products, purchases, stock...).
-- -----------------------------------------------------------------------------
create table public.permission_resources (
  code text primary key check (code ~ '^[a-z_]+$'),
  name text not null,
  module_code text,
  sort_order integer not null default 100
);

create table public.role_permissions (
  role public.member_role not null,
  resource text not null references public.permission_resources(code) on delete cascade,
  action public.permission_action not null,
  primary key (role, resource, action)
);

-- -----------------------------------------------------------------------------
-- Acesso da controladora às empresas filhas (concedido pela empresa filha)
-- -----------------------------------------------------------------------------
create table public.controller_access_grants (
  id uuid primary key default gen_random_uuid(),
  controller_organization_id uuid not null references public.organizations(id) on delete cascade,
  target_organization_id uuid not null references public.organizations(id) on delete cascade,
  access_level public.controller_access_level not null default 'read',
  resources text[],            -- null = todos os recursos
  status text not null default 'active' check (status in ('active','revoked')),
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  reason text,
  granted_by uuid references auth.users(id) on delete set null,
  revoked_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (controller_organization_id <> target_organization_id),
  check (valid_until is null or valid_until > valid_from)
);
create unique index controller_access_grants_active_unique
  on public.controller_access_grants(controller_organization_id, target_organization_id)
  where status = 'active';

-- -----------------------------------------------------------------------------
-- Auditoria imutável (escrita apenas por gatilhos/funções do servidor)
-- organization_id sem FK para preservar o histórico após exclusões.
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid,
  actor_user_id uuid,
  action text not null,
  entity_table text not null,
  entity_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_created_idx on public.audit_logs(organization_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Funções de autorização (SECURITY DEFINER evita recursão de RLS)
-- -----------------------------------------------------------------------------
create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.platform_admins a
    where a.user_id = auth.uid() and a.is_active
  )
$$;

create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org and m.user_id = auth.uid() and m.status = 'active'
  )
$$;

create or replace function public.member_role_in(target_org uuid)
returns public.member_role language sql stable security definer set search_path = public as $$
  select m.role from public.organization_members m
  where m.organization_id = target_org and m.user_id = auth.uid() and m.status = 'active'
$$;

-- Hierarquia de papéis para impedir escalonamento de privilégio.
create or replace function public.role_rank(r public.member_role)
returns integer language sql immutable as $$
  select case r
    when 'org_owner' then 100
    when 'org_admin' then 80
    when 'finance' then 50
    when 'sales_manager' then 50
    when 'salon_manager' then 50
    when 'viewer' then 10
    else 30
  end
$$;

-- Permissão por vínculo direto com a organização.
create or replace function public.has_direct_org_permission(
  target_org uuid, p_resource text, p_action public.permission_action)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    join public.role_permissions rp on rp.role = m.role
    where m.organization_id = target_org
      and m.user_id = auth.uid()
      and m.status = 'active'
      and rp.resource = p_resource
      and rp.action = p_action
      and (p_action = 'read' or o.status in ('active','pending'))
  )
$$;

-- Permissão efetiva: vínculo direto OU concessão ativa da empresa filha à controladora.
-- Pelo caminho da controladora, membros/concessões/licença são somente leitura
-- (a controladora não pode se autoconceder privilégios dentro da filha).
create or replace function public.has_org_permission(
  target_org uuid, p_resource text, p_action public.permission_action)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.has_direct_org_permission(target_org, p_resource, p_action)
    or exists (
      select 1
      from public.controller_access_grants g
      join public.organizations t
        on t.id = g.target_organization_id
       and t.parent_organization_id = g.controller_organization_id
      join public.organization_members m
        on m.organization_id = g.controller_organization_id
       and m.user_id = auth.uid()
       and m.status = 'active'
      join public.role_permissions rp
        on rp.role = m.role and rp.resource = p_resource and rp.action = p_action
      where g.target_organization_id = target_org
        and g.status = 'active'
        and g.valid_from <= now()
        and (g.valid_until is null or g.valid_until > now())
        and (g.resources is null or p_resource = any (g.resources))
        and (p_action = 'read' or (
              g.access_level = 'manage'
              and t.status in ('active','pending')
              and p_resource not in ('members','controller_access','licensing')))
    )
  )
$$;

-- -----------------------------------------------------------------------------
-- Auditoria
-- -----------------------------------------------------------------------------
create or replace function public.write_audit(
  p_org uuid, p_action text, p_table text, p_entity uuid, p_old jsonb, p_new jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs(organization_id, actor_user_id, action, entity_table, entity_id, old_data, new_data)
  values (p_org, auth.uid(), p_action, p_table, p_entity, p_old, p_new)
$$;

-- Gatilho genérico. TG_ARGV[0] = nome da coluna que identifica a organização.
create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  rec jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_logs(organization_id, actor_user_id, action, entity_table, entity_id, old_data, new_data)
  values (
    nullif(rec ->> tg_argv[0], '')::uuid,
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    nullif(rec ->> 'id', '')::uuid,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

-- -----------------------------------------------------------------------------
-- Regras de integridade das organizações
-- -----------------------------------------------------------------------------
create or replace function public.organizations_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare parent public.organizations%rowtype;
begin
  new.cnpj := public.normalize_cnpj(new.cnpj);
  new.state := nullif(upper(btrim(coalesce(new.state,''))), '');
  new.legal_name := btrim(new.legal_name);

  if new.parent_organization_id is not null then
    select * into parent from public.organizations where id = new.parent_organization_id;
    if parent.id is null then
      raise exception 'Organização controladora não encontrada.';
    end if;
    if parent.organization_type <> 'controller' then
      raise exception 'Somente uma controladora pode ter empresas vinculadas.';
    end if;
    if parent.parent_organization_id is not null then
      raise exception 'A controladora não pode estar vinculada a outra controladora.';
    end if;
    if new.organization_type = 'controller' then
      raise exception 'Uma controladora não pode ser filha de outra organização.';
    end if;
  end if;

  if tg_op = 'UPDATE' and not public.is_platform_admin() and auth.uid() is not null then
    if new.organization_type is distinct from old.organization_type
       or new.parent_organization_id is distinct from old.parent_organization_id
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Tipo, vínculo com a controladora e autoria da organização não podem ser alterados.';
    end if;
    if (new.status = 'blocked') is distinct from (old.status = 'blocked') then
      raise exception 'O bloqueio de organizações é realizado apenas pela plataforma Beauty Hub.';
    end if;
  end if;
  return new;
end $$;

create trigger organizations_guard before insert or update on public.organizations
  for each row execute function public.organizations_guard();
create trigger organizations_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();
create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function public.audit_row_change('id');

-- Impede que a organização fique sem proprietário ativo.
create or replace function public.organization_members_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'org_owner' and old.status = 'active'
     and (new.role <> 'org_owner' or new.status <> 'active') then
    if not exists (
      select 1 from public.organization_members m
      where m.organization_id = old.organization_id and m.id <> old.id
        and m.role = 'org_owner' and m.status = 'active'
    ) then
      raise exception 'A organização precisa manter ao menos um proprietário ativo.';
    end if;
  end if;
  if new.organization_id <> old.organization_id or new.user_id <> old.user_id then
    raise exception 'Organização e usuário do vínculo não podem ser alterados.';
  end if;
  return new;
end $$;

create trigger organization_members_guard before update on public.organization_members
  for each row execute function public.organization_members_guard();
create trigger organization_members_updated_at before update on public.organization_members
  for each row execute function public.set_updated_at();
create trigger organization_members_audit after insert or update or delete on public.organization_members
  for each row execute function public.audit_row_change('organization_id');
create trigger controller_access_grants_audit after insert or update or delete on public.controller_access_grants
  for each row execute function public.audit_row_change('target_organization_id');

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.platform_admins enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.permission_resources enable row level security;
alter table public.role_permissions enable row level security;
alter table public.controller_access_grants enable row level security;
alter table public.audit_logs enable row level security;

create policy platform_admins_read_own on public.platform_admins
  for select to authenticated using (user_id = auth.uid());

-- Criação de organizações apenas pela função create_organization (Fase 1).
create policy organizations_read on public.organizations
  for select to authenticated
  using (public.has_org_permission(id, 'organizations', 'read') or public.is_platform_admin());
create policy organizations_update on public.organizations
  for update to authenticated
  using (public.has_org_permission(id, 'organizations', 'update'))
  with check (public.has_org_permission(id, 'organizations', 'update'));

-- Vínculos: leitura própria ou com permissão; escrita apenas por funções.
create policy organization_members_read on public.organization_members
  for select to authenticated
  using (user_id = auth.uid() or public.has_org_permission(organization_id, 'members', 'read'));

create policy permission_resources_read on public.permission_resources
  for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions
  for select to authenticated using (true);
create policy role_permissions_platform_manage on public.role_permissions
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy controller_access_grants_read on public.controller_access_grants
  for select to authenticated
  using (
    public.has_org_permission(target_organization_id, 'controller_access', 'read')
    or public.has_direct_org_permission(controller_organization_id, 'controller_access', 'read')
  );

create policy audit_logs_read on public.audit_logs
  for select to authenticated
  using (
    (organization_id is not null and public.has_org_permission(organization_id, 'audit', 'read'))
    or (organization_id is null and public.is_platform_admin())
  );

-- Privilégios: remove escrita direta onde a regra exige funções do servidor.
revoke all on public.platform_admins, public.organizations, public.organization_members,
  public.permission_resources, public.role_permissions, public.controller_access_grants,
  public.audit_logs from anon;
revoke insert, delete on public.organizations from authenticated;
revoke insert, update, delete on public.organization_members from authenticated;
revoke insert, update, delete on public.platform_admins from authenticated;
revoke insert, update, delete on public.permission_resources from authenticated;
revoke insert, update, delete on public.controller_access_grants from authenticated;
revoke insert, update, delete, truncate on public.audit_logs from authenticated;

revoke all on function public.write_audit(uuid,text,text,uuid,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.audit_row_change() from public, anon, authenticated;
revoke all on function public.organizations_guard() from public, anon, authenticated;
revoke all on function public.organization_members_guard() from public, anon, authenticated;
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.is_org_member(uuid) from public, anon;
revoke all on function public.member_role_in(uuid) from public, anon;
revoke all on function public.has_direct_org_permission(uuid,text,public.permission_action) from public, anon;
revoke all on function public.has_org_permission(uuid,text,public.permission_action) from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.member_role_in(uuid) to authenticated;
grant execute on function public.has_direct_org_permission(uuid,text,public.permission_action) to authenticated;
grant execute on function public.has_org_permission(uuid,text,public.permission_action) to authenticated;

-- -----------------------------------------------------------------------------
-- Recursos e matriz de permissões da Fase 1
-- -----------------------------------------------------------------------------
insert into public.permission_resources(code, name, module_code, sort_order) values
  ('organizations', 'Empresas e controladoria', 'BH01', 10),
  ('members', 'Usuários e permissões', 'BH01', 20),
  ('controller_access', 'Acesso da controladora', 'BH01', 30),
  ('licensing', 'Licenças e assinatura', 'BH01', 40),
  ('audit', 'Auditoria', 'BH01', 50),
  ('brands', 'Marcas', 'BH02', 60);

insert into public.role_permissions(role, resource, action)
select v.r::public.member_role, v.res, a::public.permission_action
from (values
  ('org_owner','organizations','{read,create,update,delete,approve}'),
  ('org_owner','members','{read,create,update,delete,approve}'),
  ('org_owner','controller_access','{read,create,update,delete,approve}'),
  ('org_owner','licensing','{read,update,approve}'),
  ('org_owner','audit','{read}'),
  ('org_owner','brands','{read,create,update,delete,approve}'),
  ('org_admin','organizations','{read,create,update}'),
  ('org_admin','members','{read,create,update,delete}'),
  ('org_admin','controller_access','{read,create,update,delete}'),
  ('org_admin','licensing','{read,update}'),
  ('org_admin','audit','{read}'),
  ('org_admin','brands','{read,create,update,delete,approve}'),
  ('finance','organizations','{read}'),
  ('finance','members','{read}'),
  ('finance','licensing','{read}'),
  ('finance','audit','{read}'),
  ('finance','brands','{read}'),
  ('sales_manager','organizations','{read}'),
  ('sales_manager','members','{read}'),
  ('sales_manager','brands','{read,update}'),
  ('salon_manager','organizations','{read,update}'),
  ('salon_manager','members','{read}'),
  ('salon_manager','brands','{read}'),
  ('sales_rep','organizations','{read}'),
  ('sales_rep','brands','{read}'),
  ('buyer','organizations','{read}'),
  ('buyer','brands','{read}'),
  ('inventory','organizations','{read}'),
  ('inventory','brands','{read}'),
  ('professional','organizations','{read}'),
  ('professional','brands','{read}'),
  ('customer_support','organizations','{read}'),
  ('customer_support','brands','{read}'),
  ('viewer','organizations','{read}'),
  ('viewer','brands','{read}')
) as v(r, res, acts)
cross join lateral unnest(v.acts::text[]) as a;
