-- =============================================================================
-- BEAUTY HUB | Fase 1 — BH01 Controladoria e empresas · BH02 Gestão de marcas
-- Migration 3/3.
--
-- Entregas:
--   * criação de organizações (o criador se torna proprietário);
--   * empresas filhas da controladora, com limite contratado;
--   * convites, papéis, status e escopo por marca dos usuários;
--   * concessão de acesso da empresa filha para a controladora;
--   * marcas com identidade visual, licenciadas pelo módulo BH02;
--   * limites contratados (usuários, marcas, empresas) aplicados no servidor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Marcas
-- -----------------------------------------------------------------------------
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null check (length(btrim(name)) between 2 and 120),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  description text,
  logo_url text check (logo_url is null or logo_url ~* '^https://'),
  primary_color text check (primary_color is null or primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text check (secondary_color is null or secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  website_url text check (website_url is null or website_url ~* '^https?://'),
  default_sales_model text not null default 'mixed'
    check (default_sales_model in ('brand_direct','salon_resale','mixed')),
  status public.record_status not null default 'active',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_organization_id, slug)
);
create index brands_owner_idx on public.brands(owner_organization_id);

-- Escopo por marca para usuários com all_brands = false.
create table public.member_brand_scopes (
  member_id uuid not null references public.organization_members(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id, brand_id)
);

-- -----------------------------------------------------------------------------
-- Convites
-- -----------------------------------------------------------------------------
create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.member_role not null,
  all_brands boolean not null default true,
  brand_ids uuid[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','accepted','revoked','declined')),
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index organization_invitations_pending_unique
  on public.organization_invitations(organization_id, email) where status = 'pending';

-- -----------------------------------------------------------------------------
-- Funções auxiliares
-- -----------------------------------------------------------------------------
create or replace function public.current_user_email()
returns text language sql stable security definer set search_path = public as $$
  select lower(u.email) from auth.users u where u.id = auth.uid()
$$;

-- Usuário com vínculo direto restrito a marcas específicas?
create or replace function public.member_has_all_brands(target_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org and m.user_id = auth.uid()
      and m.status = 'active' and not m.all_brands
  )
$$;

-- Permissão sobre uma marca, avaliada a partir da empresa titular da própria linha
-- (não relê a tabela brands: funciona também em INSERT ... RETURNING).
create or replace function public.has_brand_permission_in(
  owner_org uuid, target_brand uuid, p_resource text, p_action public.permission_action)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_org_permission(owner_org, p_resource, p_action)
    and (
      public.member_has_all_brands(owner_org)
      or exists (
        select 1 from public.member_brand_scopes s
        join public.organization_members m on m.id = s.member_id
        where s.brand_id = target_brand and m.organization_id = owner_org
          and m.user_id = auth.uid() and m.status = 'active'
      )
    )
$$;

-- Atalho para tabelas de fases seguintes que referenciam brand_id (ex.: produtos).
create or replace function public.has_brand_permission(
  target_brand uuid, p_resource text, p_action public.permission_action)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.has_brand_permission_in(b.owner_organization_id, b.id, p_resource, p_action)
    from public.brands b where b.id = target_brand), false)
$$;

-- Pode atribuir/alterar um papel? Exige vínculo direto (a controladora não gerencia usuários da filha).
create or replace function public.can_assign_role(
  target_org uuid, p_new_role public.member_role, p_current_role public.member_role default null)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when m.role = 'org_owner' then true
      else public.role_rank(m.role) > public.role_rank(p_new_role)
       and (p_current_role is null or public.role_rank(m.role) > public.role_rank(p_current_role))
    end
    from public.organization_members m
    where m.organization_id = target_org and m.user_id = auth.uid() and m.status = 'active'
  ), false)
$$;

-- Verifica limite contratado; null/-1 = sem limite.
create or replace function public.assert_within_limit(target_org uuid, p_limit text, p_current bigint, p_label text)
returns void language plpgsql stable security definer set search_path = public as $$
declare lim integer := public.license_limit(target_org, p_limit);
begin
  if lim is not null and lim >= 0 and p_current > lim then
    raise exception 'Limite contratado de % atingido (% de %). Contrate um pacote superior ou módulo adicional.',
      p_label, p_current - 1, lim;
  end if;
end $$;

-- Usuários ativos no escopo da assinatura (usuário distinto conta uma vez).
create or replace function public.count_active_users_for(target_org uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select count(distinct m.user_id) from public.organization_members m
  where m.status = 'active'
    and m.organization_id in (
      select public.subscription_scope_orgs(public.effective_subscription_id(target_org))
      union select target_org)
$$;

-- -----------------------------------------------------------------------------
-- Gatilhos de limites e integridade
-- -----------------------------------------------------------------------------
create or replace function public.enforce_member_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active') then
    perform public.assert_within_limit(new.organization_id, 'users',
      public.count_active_users_for(new.organization_id), 'usuários');
  end if;
  return new;
end $$;
create constraint trigger organization_members_limit after insert or update on public.organization_members
  deferrable initially immediate for each row execute function public.enforce_member_limit();

create or replace function public.brands_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare otype public.organization_type;
begin
  new.slug := lower(btrim(new.slug));
  new.name := btrim(new.name);
  new.primary_color := upper(new.primary_color);
  new.secondary_color := upper(new.secondary_color);
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    select organization_type into otype from public.organizations where id = new.owner_organization_id;
    if otype not in ('brand_company','controller') then
      raise exception 'Marcas pertencem a empresas de marca ou à controladora.';
    end if;
  else
    if new.owner_organization_id <> old.owner_organization_id or new.created_by is distinct from old.created_by then
      raise exception 'A empresa titular da marca não pode ser alterada.';
    end if;
  end if;
  return new;
end $$;
create trigger brands_guard before insert or update on public.brands
  for each row execute function public.brands_guard();
create trigger brands_updated_at before update on public.brands
  for each row execute function public.set_updated_at();
create trigger brands_audit after insert or update or delete on public.brands
  for each row execute function public.audit_row_change('owner_organization_id');
create trigger organization_invitations_audit after insert or update on public.organization_invitations
  for each row execute function public.audit_row_change('organization_id');

create or replace function public.enforce_brand_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active') then
    perform public.assert_within_limit(new.owner_organization_id, 'brands',
      (select count(*) from public.brands b where b.status = 'active'
         and b.owner_organization_id in (
           select public.subscription_scope_orgs(public.effective_subscription_id(new.owner_organization_id))
           union select new.owner_organization_id)),
      'marcas');
  end if;
  return new;
end $$;
create constraint trigger brands_limit after insert or update on public.brands
  deferrable initially immediate for each row execute function public.enforce_brand_limit();

-- -----------------------------------------------------------------------------
-- BH01 — Organizações
-- -----------------------------------------------------------------------------
create or replace function public.create_organization(
  p_type public.organization_type,
  p_legal_name text,
  p_trade_name text default null,
  p_cnpj text default null,
  p_parent uuid default null,
  p_tax_regime public.tax_regime default null,
  p_state text default null,
  p_city text default null,
  p_email text default null,
  p_phone text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid; children bigint;
begin
  if auth.uid() is null then raise exception 'Autenticação obrigatória.'; end if;
  if p_cnpj is not null and btrim(p_cnpj) <> '' and not public.is_valid_cnpj(p_cnpj) then
    raise exception 'CNPJ inválido.';
  end if;
  if public.normalize_cnpj(p_cnpj) is not null
     and exists (select 1 from public.organizations where cnpj = public.normalize_cnpj(p_cnpj)) then
    raise exception 'Já existe uma organização cadastrada com este CNPJ.';
  end if;
  if p_parent is not null then
    if not public.has_direct_org_permission(p_parent, 'organizations', 'create') then
      raise exception 'Sem permissão para cadastrar empresas nesta controladora.';
    end if;
    if not exists (select 1 from public.organizations where id = p_parent
                   and organization_type = 'controller' and parent_organization_id is null) then
      raise exception 'Somente uma controladora pode ter empresas vinculadas.';
    end if;
    select count(*) + 1 into children from public.organizations where parent_organization_id = p_parent;
    perform public.assert_within_limit(p_parent, 'child_organizations', children, 'empresas vinculadas');
  end if;

  insert into public.organizations(organization_type, legal_name, trade_name, cnpj, parent_organization_id,
    tax_regime, state, city, email, phone, status, created_by)
  values (p_type, p_legal_name, nullif(btrim(p_trade_name), ''), public.normalize_cnpj(p_cnpj), p_parent,
    p_tax_regime, p_state, nullif(btrim(p_city), ''), nullif(lower(btrim(p_email)), ''), nullif(btrim(p_phone), ''),
    'active', auth.uid())
  returning id into new_id;

  insert into public.organization_members(organization_id, user_id, role, status, all_brands, invited_by)
  values (new_id, auth.uid(), 'org_owner', 'active', true, auth.uid());
  return new_id;
end $$;

-- Área de trabalho do usuário: vínculos diretos + acessos concedidos à controladora.
create or replace function public.get_workspace()
returns table (
  organization_id uuid, legal_name text, trade_name text, organization_type public.organization_type,
  parent_organization_id uuid, cnpj text, status public.record_status,
  role public.member_role, access_via text, access_level text)
language sql stable security definer set search_path = public as $$
  select o.id, o.legal_name, o.trade_name, o.organization_type, o.parent_organization_id, o.cnpj, o.status,
         m.role, 'member', null::text
  from public.organization_members m join public.organizations o on o.id = m.organization_id
  where m.user_id = auth.uid() and m.status = 'active'
  union all
  select o.id, o.legal_name, o.trade_name, o.organization_type, o.parent_organization_id, o.cnpj, o.status,
         cm.role, 'controller', g.access_level::text
  from public.controller_access_grants g
  join public.organizations o on o.id = g.target_organization_id and o.parent_organization_id = g.controller_organization_id
  join public.organization_members cm on cm.organization_id = g.controller_organization_id
   and cm.user_id = auth.uid() and cm.status = 'active'
  where g.status = 'active' and g.valid_from <= now() and (g.valid_until is null or g.valid_until > now())
    and not exists (select 1 from public.organization_members d
                    where d.organization_id = o.id and d.user_id = auth.uid() and d.status = 'active')
  order by 2
$$;

-- Permissões efetivas do usuário (para a interface; a barreira real é a RLS).
create or replace function public.get_my_permissions(target_org uuid)
returns table (resource text, action public.permission_action)
language sql stable security definer set search_path = public as $$
  select r.code, a.action
  from public.permission_resources r
  cross join unnest(enum_range(null::public.permission_action)) as a(action)
  where public.has_org_permission(target_org, r.code, a.action)
$$;

-- -----------------------------------------------------------------------------
-- BH01 — Usuários, convites e papéis
-- -----------------------------------------------------------------------------
create or replace function public.get_org_members(target_org uuid)
returns table (
  member_id uuid, user_id uuid, email text, full_name text, role public.member_role,
  status public.record_status, all_brands boolean, brand_ids uuid[], created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_org_permission(target_org, 'members', 'read') then
    raise exception 'Sem permissão para consultar usuários desta organização.';
  end if;
  return query
  select m.id, m.user_id, u.email::text, coalesce(u.raw_user_meta_data ->> 'full_name', '')::text,
         m.role, m.status, m.all_brands,
         coalesce(array(select s.brand_id from public.member_brand_scopes s where s.member_id = m.id), '{}'::uuid[]),
         m.created_at
  from public.organization_members m join auth.users u on u.id = m.user_id
  where m.organization_id = target_org
  order by public.role_rank(m.role) desc, u.email;
end $$;

create or replace function public.validate_brand_scope(target_org uuid, p_all_brands boolean, p_brand_ids uuid[])
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not p_all_brands then
    if coalesce(array_length(p_brand_ids, 1), 0) = 0 then
      raise exception 'Selecione ao menos uma marca para o acesso restrito.';
    end if;
    if exists (select 1 from unnest(p_brand_ids) b(id)
               where not exists (select 1 from public.brands x where x.id = b.id and x.owner_organization_id = target_org)) then
      raise exception 'Marca não pertence a esta organização.';
    end if;
  end if;
end $$;

create or replace function public.invite_member(
  target_org uuid, p_email text, p_role public.member_role,
  p_all_brands boolean default true, p_brand_ids uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid; mail text := lower(btrim(p_email)); pending bigint;
begin
  if not public.has_direct_org_permission(target_org, 'members', 'create') then
    raise exception 'Sem permissão para convidar usuários.';
  end if;
  if not public.can_assign_role(target_org, p_role) then
    raise exception 'Você não pode atribuir um papel igual ou superior ao seu.';
  end if;
  perform public.validate_brand_scope(target_org, p_all_brands, p_brand_ids);
  if exists (select 1 from public.organization_members m join auth.users u on u.id = m.user_id
             where m.organization_id = target_org and lower(u.email) = mail and m.status = 'active') then
    raise exception 'Este e-mail já é usuário ativo da organização.';
  end if;
  select count(*) into pending from public.organization_invitations
  where organization_id = target_org and status = 'pending' and expires_at > now() and email <> mail;
  perform public.assert_within_limit(target_org, 'users',
    public.count_active_users_for(target_org) + pending + 1, 'usuários');

  update public.organization_invitations set status = 'revoked'
  where organization_id = target_org and email = mail and status = 'pending';
  insert into public.organization_invitations(organization_id, email, role, all_brands, brand_ids, invited_by)
  values (target_org, mail, p_role, p_all_brands, case when p_all_brands then '{}' else p_brand_ids end, auth.uid())
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.revoke_invitation(target_invitation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare inv public.organization_invitations%rowtype;
begin
  select * into inv from public.organization_invitations where id = target_invitation for update;
  if inv.id is null or not public.has_direct_org_permission(inv.organization_id, 'members', 'delete') then
    raise exception 'Convite não encontrado ou sem permissão.';
  end if;
  if inv.status <> 'pending' then raise exception 'O convite não está pendente.'; end if;
  update public.organization_invitations set status = 'revoked' where id = inv.id;
end $$;

create or replace function public.get_my_invitations()
returns table (invitation_id uuid, organization_id uuid, organization_name text, role public.member_role, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.id, o.id, coalesce(o.trade_name, o.legal_name), i.role, i.expires_at
  from public.organization_invitations i join public.organizations o on o.id = i.organization_id
  where i.status = 'pending' and i.expires_at > now() and i.email = public.current_user_email()
  order by i.created_at desc
$$;

create or replace function public.respond_invitation(target_invitation uuid, p_accept boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.organization_invitations%rowtype; member uuid;
begin
  if auth.uid() is null then raise exception 'Autenticação obrigatória.'; end if;
  select * into inv from public.organization_invitations where id = target_invitation for update;
  if inv.id is null or inv.email <> public.current_user_email() then
    raise exception 'Convite não encontrado.';
  end if;
  if inv.status <> 'pending' or inv.expires_at <= now() then
    raise exception 'Convite expirado ou já utilizado.';
  end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirme seu e-mail antes de aceitar o convite.';
  end if;
  if not p_accept then
    update public.organization_invitations set status = 'declined' where id = inv.id;
    return null;
  end if;

  insert into public.organization_members(organization_id, user_id, role, status, all_brands, invited_by)
  values (inv.organization_id, auth.uid(), inv.role, 'active', inv.all_brands, inv.invited_by)
  on conflict (organization_id, user_id) do update
    set role = excluded.role, status = 'active', all_brands = excluded.all_brands, invited_by = excluded.invited_by
  returning id into member;

  delete from public.member_brand_scopes where member_id = member;
  if not inv.all_brands then
    insert into public.member_brand_scopes(member_id, brand_id)
    select member, b.id from unnest(inv.brand_ids) b(id)
    where exists (select 1 from public.brands x where x.id = b.id and x.owner_organization_id = inv.organization_id);
  end if;
  update public.organization_invitations set status = 'accepted', accepted_by = auth.uid(), accepted_at = now()
  where id = inv.id;
  return member;
end $$;

create or replace function public.update_member(
  target_member uuid, p_role public.member_role, p_status public.record_status,
  p_all_brands boolean default true, p_brand_ids uuid[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
declare m public.organization_members%rowtype; old_scope uuid[];
begin
  select * into m from public.organization_members where id = target_member for update;
  if m.id is null or not public.has_direct_org_permission(m.organization_id, 'members', 'update') then
    raise exception 'Usuário não encontrado ou sem permissão.';
  end if;
  if m.user_id = auth.uid() then
    raise exception 'Você não pode alterar o seu próprio papel ou status.';
  end if;
  if not public.can_assign_role(m.organization_id, p_role, m.role) then
    raise exception 'Você não pode gerenciar usuários com papel igual ou superior ao seu.';
  end if;
  if p_status not in ('active','inactive','blocked') then
    raise exception 'Status inválido.';
  end if;
  perform public.validate_brand_scope(m.organization_id, p_all_brands, p_brand_ids);
  old_scope := array(select brand_id from public.member_brand_scopes where member_id = m.id order by brand_id);

  update public.organization_members set role = p_role, status = p_status, all_brands = p_all_brands
  where id = m.id;
  delete from public.member_brand_scopes where member_id = m.id;
  if not p_all_brands then
    insert into public.member_brand_scopes(member_id, brand_id) select m.id, unnest(p_brand_ids);
  end if;
  if old_scope is distinct from array(select unnest(p_brand_ids) order by 1) then
    perform public.write_audit(m.organization_id, 'brand_scope', 'member_brand_scopes', m.id,
      jsonb_build_object('brand_ids', old_scope),
      jsonb_build_object('all_brands', p_all_brands, 'brand_ids', p_brand_ids));
  end if;
end $$;

create or replace function public.remove_member(target_member uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m public.organization_members%rowtype;
begin
  select * into m from public.organization_members where id = target_member for update;
  if m.id is null or not public.has_direct_org_permission(m.organization_id, 'members', 'delete') then
    raise exception 'Usuário não encontrado ou sem permissão.';
  end if;
  if m.user_id = auth.uid() then raise exception 'Você não pode remover o seu próprio acesso.'; end if;
  if not public.can_assign_role(m.organization_id, m.role, m.role) then
    raise exception 'Você não pode remover usuários com papel igual ou superior ao seu.';
  end if;
  update public.organization_members set status = 'inactive' where id = m.id;
end $$;

-- -----------------------------------------------------------------------------
-- BH01 — Acesso da controladora (autorizado pela empresa filha)
-- -----------------------------------------------------------------------------
create or replace function public.grant_controller_access(
  target_org uuid, p_access_level public.controller_access_level,
  p_resources text[] default null, p_valid_until timestamptz default null, p_reason text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare org public.organizations%rowtype; new_id uuid;
begin
  select * into org from public.organizations where id = target_org;
  if org.id is null or not public.has_direct_org_permission(target_org, 'controller_access', 'create') then
    raise exception 'Somente administradores da própria empresa podem conceder acesso à controladora.';
  end if;
  if org.parent_organization_id is null then
    raise exception 'Esta empresa não está vinculada a uma controladora.';
  end if;
  if p_resources is not null and exists (
      select 1 from unnest(p_resources) r(code)
      where not exists (select 1 from public.permission_resources x where x.code = r.code)) then
    raise exception 'Recurso de permissão inválido.';
  end if;
  if p_valid_until is not null and p_valid_until <= now() then
    raise exception 'A validade deve ser futura.';
  end if;

  update public.controller_access_grants set status = 'revoked', revoked_by = auth.uid(), revoked_at = now()
  where target_organization_id = target_org and controller_organization_id = org.parent_organization_id
    and status = 'active';
  insert into public.controller_access_grants(controller_organization_id, target_organization_id, access_level,
    resources, valid_until, reason, granted_by)
  values (org.parent_organization_id, target_org, p_access_level,
    case when coalesce(array_length(p_resources, 1), 0) = 0 then null else p_resources end,
    p_valid_until, nullif(btrim(p_reason), ''), auth.uid())
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.revoke_controller_access(target_grant uuid)
returns void language plpgsql security definer set search_path = public as $$
declare g public.controller_access_grants%rowtype;
begin
  select * into g from public.controller_access_grants where id = target_grant for update;
  if g.id is null or not (
       public.has_direct_org_permission(g.target_organization_id, 'controller_access', 'delete')
    or public.has_direct_org_permission(g.controller_organization_id, 'controller_access', 'delete')) then
    raise exception 'Concessão não encontrada ou sem permissão.';
  end if;
  if g.status <> 'active' then raise exception 'A concessão já foi revogada.'; end if;
  update public.controller_access_grants set status = 'revoked', revoked_by = auth.uid(), revoked_at = now()
  where id = g.id;
end $$;

-- Visão consolidada da controladora: empresas filhas e situação do acesso concedido.
create or replace function public.get_controller_overview(controller_org uuid)
returns table (
  organization_id uuid, legal_name text, trade_name text, organization_type public.organization_type,
  cnpj text, status public.record_status, access_level text, access_valid_until timestamptz,
  brand_count bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_direct_org_permission(controller_org, 'organizations', 'read') then
    raise exception 'Sem acesso a esta controladora.';
  end if;
  return query
  select o.id, o.legal_name, o.trade_name, o.organization_type, o.cnpj, o.status,
         g.access_level::text, g.valid_until,
         case when public.has_org_permission(o.id, 'brands', 'read')
              then (select count(*) from public.brands b where b.owner_organization_id = o.id and b.status = 'active')
         end
  from public.organizations o
  left join public.controller_access_grants g
    on g.target_organization_id = o.id and g.controller_organization_id = controller_org and g.status = 'active'
   and g.valid_from <= now() and (g.valid_until is null or g.valid_until > now())
  where o.parent_organization_id = controller_org
  order by o.legal_name;
end $$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.brands enable row level security;
alter table public.member_brand_scopes enable row level security;
alter table public.organization_invitations enable row level security;

create policy brands_read on public.brands for select to authenticated
  using (public.has_brand_permission_in(owner_organization_id, id, 'brands', 'read'));
create policy brands_insert on public.brands for insert to authenticated
  with check (
    public.has_org_permission(owner_organization_id, 'brands', 'create')
    and public.member_has_all_brands(owner_organization_id)
    and public.has_module_access(owner_organization_id, 'BH02'));
create policy brands_update on public.brands for update to authenticated
  using (public.has_brand_permission_in(owner_organization_id, id, 'brands', 'update')
         and public.has_module_access(owner_organization_id, 'BH02'))
  with check (public.has_brand_permission_in(owner_organization_id, id, 'brands', 'update')
              and public.has_module_access(owner_organization_id, 'BH02'));
create policy brands_delete on public.brands for delete to authenticated
  using (public.has_brand_permission_in(owner_organization_id, id, 'brands', 'delete')
         and public.has_module_access(owner_organization_id, 'BH02'));

create policy member_brand_scopes_read on public.member_brand_scopes for select to authenticated
  using (exists (select 1 from public.organization_members m where m.id = member_id
         and (m.user_id = auth.uid() or public.has_org_permission(m.organization_id, 'members', 'read'))));

create policy organization_invitations_read on public.organization_invitations for select to authenticated
  using (public.has_org_permission(organization_id, 'members', 'read'));

revoke all on public.brands, public.member_brand_scopes, public.organization_invitations from anon;
revoke insert, update, delete on public.member_brand_scopes, public.organization_invitations from authenticated;

-- Funções internas
revoke all on function public.assert_within_limit(uuid,text,bigint,text) from public, anon, authenticated;
revoke all on function public.count_active_users_for(uuid) from public, anon, authenticated;
revoke all on function public.validate_brand_scope(uuid,boolean,uuid[]) from public, anon, authenticated;
revoke all on function public.enforce_member_limit() from public, anon, authenticated;
revoke all on function public.enforce_brand_limit() from public, anon, authenticated;
revoke all on function public.brands_guard() from public, anon, authenticated;
revoke all on function public.current_user_email() from public, anon, authenticated;

-- Funções expostas ao usuário autenticado
do $$
declare f text;
begin
  foreach f in array array[
    'public.member_has_all_brands(uuid)',
    'public.has_brand_permission(uuid,text,public.permission_action)',
    'public.has_brand_permission_in(uuid,uuid,text,public.permission_action)',
    'public.can_assign_role(uuid,public.member_role,public.member_role)',
    'public.create_organization(public.organization_type,text,text,text,uuid,public.tax_regime,text,text,text,text)',
    'public.get_workspace()',
    'public.get_my_permissions(uuid)',
    'public.get_org_members(uuid)',
    'public.invite_member(uuid,text,public.member_role,boolean,uuid[])',
    'public.revoke_invitation(uuid)',
    'public.get_my_invitations()',
    'public.respond_invitation(uuid,boolean)',
    'public.update_member(uuid,public.member_role,public.record_status,boolean,uuid[])',
    'public.remove_member(uuid)',
    'public.grant_controller_access(uuid,public.controller_access_level,text[],timestamptz,text)',
    'public.revoke_controller_access(uuid)',
    'public.get_controller_overview(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Funções de utilidade sem acesso a dados podem ser usadas por todos.
grant execute on function public.is_valid_cnpj(text) to anon, authenticated;
grant execute on function public.normalize_cnpj(text) to anon, authenticated;
