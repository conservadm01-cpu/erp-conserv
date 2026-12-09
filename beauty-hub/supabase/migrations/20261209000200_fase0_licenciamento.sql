-- =============================================================================
-- BEAUTY HUB | Fase 0 — Licenciamento modular, pacotes e assinatura
-- Migration 2/3.
--
-- Política comercial preservada no banco (constraints):
--   * contrato anual (12 meses) com cobrança mensal;
--   * teste gratuito de 7 dias, uma única vez por organização;
--   * sem comissão/taxa percentual sobre vendas do e-commerce (transaction_fee_rate = 0);
--   * preços configuráveis; contratação paga exige preço aprovado (price_approved).
--
-- Segurança: o cliente NÃO altera assinatura, status, preço ou vigência
-- diretamente. Toda mudança passa por funções com regras de negócio.
-- =============================================================================

create type public.subscription_status as enum
  ('trialing','active','past_due','suspended','canceled','expired');
create type public.billing_status as enum ('pending','paid','failed','void','refunded');

-- -----------------------------------------------------------------------------
-- Catálogo comercial
-- -----------------------------------------------------------------------------
create table public.modules (
  code text primary key check (code ~ '^BH[0-9]{2}$'),
  name text not null,
  description text,
  category text not null default 'management',
  phase smallint not null check (phase between 0 and 7),
  is_core boolean not null default false,          -- core = sempre disponível (BH01)
  is_active boolean not null default true,
  monthly_price numeric(14,2) not null default 0 check (monthly_price >= 0), -- preço avulso
  price_approved boolean not null default false,   -- venda avulsa só com preço aprovado
  is_released boolean not null default false,      -- módulo já desenvolvido e homologado
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plans (
  code text primary key check (code ~ '^[A-Z_]+$'),
  name text not null,
  description text,
  contract_months integer not null default 12 check (contract_months = 12),
  billing_cycle text not null default 'monthly' check (billing_cycle = 'monthly'),
  trial_days integer not null default 7 check (trial_days = 7),
  base_monthly_price numeric(14,2) not null default 0 check (base_monthly_price >= 0),
  currency char(3) not null default 'BRL',
  transaction_fee_rate numeric(8,5) not null default 0 check (transaction_fee_rate = 0),
  price_approved boolean not null default false,
  is_public boolean not null default true,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plan_modules (
  plan_code text not null references public.plans(code) on delete cascade on update cascade,
  module_code text not null references public.modules(code) on update cascade,
  primary key (plan_code, module_code)
);

create table public.plan_limits (
  plan_code text not null references public.plans(code) on delete cascade on update cascade,
  limit_code text not null check (limit_code in ('users','brands','child_organizations','salons','storage_gb','monthly_orders')),
  limit_value integer not null check (limit_value >= -1),   -- -1 = ilimitado
  primary key (plan_code, limit_code)
);

-- -----------------------------------------------------------------------------
-- Assinaturas
-- -----------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  plan_code text references public.plans(code) on update cascade,
  status public.subscription_status not null default 'trialing',
  -- assinatura da controladora pode cobrir as empresas filhas (contrato do grupo)
  covers_child_organizations boolean not null default true,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  contract_started_at timestamptz,
  contract_ends_at timestamptz,
  billing_cycle text not null default 'monthly' check (billing_cycle = 'monthly'),
  monthly_base_price numeric(14,2) not null default 0 check (monthly_base_price >= 0),
  currency char(3) not null default 'BRL',
  transaction_fee_rate numeric(8,5) not null default 0 check (transaction_fee_rate = 0),
  current_period_start date,
  current_period_end date,
  next_billing_date date,
  grace_period_days integer not null default 5 check (grace_period_days between 0 and 30),
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  status_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (trial_ends_at is null or (trial_started_at is not null
         and trial_ends_at <= trial_started_at + interval '7 days')),
  check (contract_started_at is null or contract_ends_at = contract_started_at + interval '12 months')
);
-- No máximo uma assinatura "viva" por organização.
create unique index subscriptions_one_live_per_org on public.subscriptions(organization_id)
  where status in ('trialing','active','past_due','suspended');
create index subscriptions_org_idx on public.subscriptions(organization_id, created_at desc);

create table public.subscription_modules (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  module_code text not null references public.modules(code) on update cascade,
  source text not null check (source in ('plan','addon','manual_grant')),
  status text not null default 'active' check (status in ('active','scheduled_cancel','disabled')),
  monthly_price numeric(14,2) not null default 0 check (monthly_price >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  unique (subscription_id, module_code),
  check (ends_at is null or ends_at >= starts_at)
);

create table public.license_limits (
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  limit_code text not null check (limit_code in ('users','brands','child_organizations','salons','storage_gb','monthly_orders')),
  limit_value integer not null check (limit_value >= -1),
  primary key (subscription_id, limit_code)
);

create table public.billing_invoices (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete restrict,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  period_start date not null,
  period_end date not null,
  due_date date not null,
  amount numeric(14,2) not null check (amount >= 0),
  currency char(3) not null default 'BRL',
  status public.billing_status not null default 'pending',
  provider text,
  provider_invoice_id text,
  paid_at timestamptz,
  failure_reason text,
  created_at timestamptz not null default now(),
  unique (subscription_id, period_start),
  unique (provider, provider_invoice_id),      -- idempotência de webhooks
  check (period_end > period_start)
);

create table public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  event_type text not null,
  actor_user_id uuid,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index subscription_events_sub_idx on public.subscription_events(subscription_id, created_at desc);

create trigger modules_updated_at before update on public.modules for each row execute function public.set_updated_at();
create trigger plans_updated_at before update on public.plans for each row execute function public.set_updated_at();
create trigger subscriptions_updated_at before update on public.subscriptions for each row execute function public.set_updated_at();
create trigger subscriptions_audit after insert or update or delete on public.subscriptions
  for each row execute function public.audit_row_change('organization_id');
create trigger plans_audit after insert or update or delete on public.plans
  for each row execute function public.audit_row_change('__none__');
create trigger modules_audit after insert or update or delete on public.modules
  for each row execute function public.audit_row_change('__none__');

comment on column public.subscriptions.transaction_fee_rate is
  'Obrigatoriamente zero: o Beauty Hub cobra mensalidade, não comissão sobre vendas do e-commerce.';
comment on column public.plans.price_approved is
  'Valores permanecem configuráveis; a ativação paga exige aprovação comercial do preço.';

-- -----------------------------------------------------------------------------
-- Regras de vigência e acesso
-- -----------------------------------------------------------------------------
create or replace function public.subscription_is_effective(s public.subscriptions)
returns boolean language sql stable as $$
  select case s.status
    when 'trialing' then s.trial_ends_at is not null and s.trial_ends_at > now()
    when 'active' then s.contract_ends_at is null or s.contract_ends_at > now()
    when 'past_due' then coalesce(s.current_period_end, current_date) + s.grace_period_days >= current_date
    else false
  end
$$;

-- Assinatura que vale para a organização: a própria ou a da controladora (se cobrir filhas).
create or replace function public.effective_subscription_id(target_org uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select s.id
  from public.organizations o
  join public.subscriptions s
    on s.organization_id = o.id
    or (s.organization_id = o.parent_organization_id and s.covers_child_organizations)
  where o.id = target_org and public.subscription_is_effective(s)
  order by (s.organization_id = o.id) desc, s.created_at desc
  limit 1
$$;

-- Organizações cobertas por uma assinatura (para limites contratados).
create or replace function public.subscription_scope_orgs(target_subscription uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  select s.organization_id from public.subscriptions s where s.id = target_subscription
  union
  select c.id from public.subscriptions s
  join public.organizations c on c.parent_organization_id = s.organization_id
  where s.id = target_subscription and s.covers_child_organizations
    and public.effective_subscription_id(c.id) = s.id
$$;

-- Verificação central de licença. Usada pelas políticas RLS de cada módulo.
create or replace function public.has_module_access(target_org uuid, p_module text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_org_permission(target_org, 'organizations', 'read')
    and exists (
      select 1 from public.modules m
      where m.code = p_module and m.is_active
        and (
          m.is_core
          or exists (
            select 1 from public.subscription_modules sm
            where sm.subscription_id = public.effective_subscription_id(target_org)
              and sm.module_code = m.code
              and sm.status in ('active','scheduled_cancel')
              and sm.starts_at <= now()
              and (sm.ends_at is null or sm.ends_at > now())
          )
        )
    )
$$;

-- Limite contratado (-1 ilimitado; null = sem limite definido).
create or replace function public.license_limit(target_org uuid, p_limit text)
returns integer language sql stable security definer set search_path = public as $$
  select ll.limit_value from public.license_limits ll
  where ll.subscription_id = public.effective_subscription_id(target_org)
    and ll.limit_code = p_limit
$$;

create or replace function public.subscription_monthly_total(target_subscription uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select s.monthly_base_price + coalesce((
    select sum(sm.monthly_price) from public.subscription_modules sm
    where sm.subscription_id = s.id and sm.source = 'addon'
      and sm.status in ('active','scheduled_cancel')
  ), 0)
  from public.subscriptions s where s.id = target_subscription
$$;

create or replace function public.log_subscription_event(target_subscription uuid, p_type text, p_payload jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.subscription_events(subscription_id, event_type, actor_user_id, payload)
  values (target_subscription, p_type, auth.uid(), coalesce(p_payload, '{}'::jsonb))
$$;

-- CNPJ travado após o uso do teste/contrato (impede reutilizar o teste gratuito trocando o CNPJ).
create or replace function public.organizations_cnpj_lock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.cnpj is distinct from old.cnpj and auth.uid() is not null and not public.is_platform_admin()
     and exists (select 1 from public.subscriptions where organization_id = old.id) then
    raise exception 'O CNPJ não pode ser alterado após o início do teste ou contrato. Contate o suporte Beauty Hub.';
  end if;
  return new;
end $$;
create trigger organizations_cnpj_lock before update of cnpj on public.organizations
  for each row execute function public.organizations_cnpj_lock();
revoke all on function public.organizations_cnpj_lock() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Operações do cliente
-- -----------------------------------------------------------------------------
-- Inicia o teste gratuito de 7 dias com os módulos do pacote escolhido.
create or replace function public.start_plan_trial(target_org uuid, p_plan_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  org public.organizations%rowtype;
  pl public.plans%rowtype;
  new_id uuid;
begin
  if not public.has_direct_org_permission(target_org, 'licensing', 'update') then
    raise exception 'Apenas proprietário ou administrador da organização pode iniciar o teste.';
  end if;
  select * into org from public.organizations where id = target_org for update;
  if org.status not in ('active','pending') then
    raise exception 'Organização inativa ou bloqueada.';
  end if;
  if org.cnpj is null then
    raise exception 'Informe um CNPJ válido da organização antes de iniciar o teste gratuito.';
  end if;
  if exists (select 1 from public.subscriptions where organization_id = target_org) then
    raise exception 'O teste gratuito de 7 dias pode ser utilizado apenas uma vez por organização.';
  end if;
  if public.effective_subscription_id(target_org) is not null then
    raise exception 'Esta empresa já está coberta pelo contrato da controladora.';
  end if;
  select * into pl from public.plans where code = p_plan_code and is_active and is_public;
  if pl.code is null then
    raise exception 'Pacote não encontrado ou indisponível.';
  end if;

  insert into public.subscriptions(organization_id, plan_code, status, trial_started_at, trial_ends_at,
    monthly_base_price, currency, transaction_fee_rate)
  values (target_org, pl.code, 'trialing', now(), now() + make_interval(days => pl.trial_days),
    pl.base_monthly_price, pl.currency, 0)
  returning id into new_id;

  insert into public.subscription_modules(subscription_id, module_code, source, status, monthly_price)
  select new_id, pm.module_code, 'plan', 'active', 0
  from public.plan_modules pm join public.modules m on m.code = pm.module_code
  where pm.plan_code = pl.code and m.is_active and not m.is_core;

  insert into public.license_limits(subscription_id, limit_code, limit_value)
  select new_id, limit_code, limit_value from public.plan_limits where plan_code = pl.code;

  perform public.log_subscription_event(new_id, 'trial_started',
    jsonb_build_object('plan_code', pl.code, 'trial_days', pl.trial_days));
  return new_id;
end $$;

-- Contrata módulo avulso. O preço vem do catálogo (não é informado pelo cliente).
create or replace function public.request_module_addon(target_subscription uuid, p_module text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  s public.subscriptions%rowtype;
  m public.modules%rowtype;
  row_id uuid;
begin
  select * into s from public.subscriptions where id = target_subscription for update;
  if s.id is null or not public.has_direct_org_permission(s.organization_id, 'licensing', 'update') then
    raise exception 'Sem permissão para alterar a licença.';
  end if;
  if s.status not in ('trialing','active') or not public.subscription_is_effective(s) then
    raise exception 'A assinatura não permite inclusão de módulos.';
  end if;
  select * into m from public.modules where code = p_module and is_active;
  if m.code is null then raise exception 'Módulo não encontrado ou inativo.'; end if;
  if m.is_core then raise exception 'Este módulo já faz parte da base do sistema.'; end if;
  if not m.is_released then raise exception 'Módulo ainda em desenvolvimento: disponível para contratação após o lançamento.'; end if;
  if not m.price_approved then raise exception 'O preço avulso deste módulo ainda não foi aprovado comercialmente.'; end if;
  if exists (select 1 from public.subscription_modules where subscription_id = s.id
             and module_code = m.code and status in ('active','scheduled_cancel') and source = 'plan') then
    raise exception 'O módulo já está incluído no pacote.';
  end if;

  insert into public.subscription_modules(subscription_id, module_code, source, status, monthly_price, starts_at, ends_at)
  values (s.id, m.code, 'addon', 'active', m.monthly_price, now(), null)
  on conflict (subscription_id, module_code) do update
    set status = 'active', source = 'addon', monthly_price = excluded.monthly_price, ends_at = null
  returning id into row_id;

  perform public.log_subscription_event(s.id, 'module_added',
    jsonb_build_object('module_code', m.code, 'monthly_price', m.monthly_price));
  return row_id;
end $$;

-- Cancela módulo avulso. Em contrato ativo, o módulo segue até o fim do contrato anual.
create or replace function public.cancel_module_addon(target_subscription uuid, p_module text)
returns void language plpgsql security definer set search_path = public as $$
declare s public.subscriptions%rowtype;
begin
  select * into s from public.subscriptions where id = target_subscription for update;
  if s.id is null or not public.has_direct_org_permission(s.organization_id, 'licensing', 'update') then
    raise exception 'Sem permissão para alterar a licença.';
  end if;
  if not exists (select 1 from public.subscription_modules where subscription_id = s.id
                 and module_code = p_module and source = 'addon' and status = 'active') then
    raise exception 'Módulo avulso não encontrado nesta assinatura.';
  end if;
  if s.status = 'active' and s.contract_ends_at is not null then
    update public.subscription_modules set status = 'scheduled_cancel', ends_at = s.contract_ends_at
    where subscription_id = s.id and module_code = p_module;
  else
    update public.subscription_modules set status = 'disabled', ends_at = now()
    where subscription_id = s.id and module_code = p_module;
  end if;
  perform public.log_subscription_event(s.id, 'module_cancel_requested', jsonb_build_object('module_code', p_module));
end $$;

-- -----------------------------------------------------------------------------
-- Operações da plataforma (backoffice Beauty Hub)
-- -----------------------------------------------------------------------------
-- Ativa o contrato anual. Deve ser chamada após confirmação do primeiro pagamento
-- (webhook do gateway) ou aceite formal registrado.
create or replace function public.platform_activate_subscription(target_subscription uuid, p_start timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
declare s public.subscriptions%rowtype; pl public.plans%rowtype;
begin
  if not public.is_platform_admin() and auth.uid() is not null then
    raise exception 'Operação restrita à plataforma Beauty Hub.';
  end if;
  select * into s from public.subscriptions where id = target_subscription for update;
  if s.id is null then raise exception 'Assinatura não encontrada.'; end if;
  if s.status not in ('trialing','expired') then
    raise exception 'Somente assinaturas em teste ou com teste expirado podem ser ativadas.';
  end if;
  select * into pl from public.plans where code = s.plan_code;
  if pl.code is null or not pl.price_approved then
    raise exception 'O preço do pacote ainda não foi aprovado comercialmente.';
  end if;
  update public.subscriptions set
    status = 'active',
    monthly_base_price = pl.base_monthly_price,
    contract_started_at = p_start,
    contract_ends_at = p_start + interval '12 months',
    current_period_start = p_start::date,
    current_period_end = (p_start + interval '1 month')::date - 1,
    next_billing_date = (p_start + interval '1 month')::date,
    status_reason = null
  where id = s.id;
  update public.subscription_modules set monthly_price = coalesce(
      (select m.monthly_price from public.modules m where m.code = subscription_modules.module_code), monthly_price)
  where subscription_id = s.id and source = 'addon' and status = 'active';
  perform public.log_subscription_event(s.id, 'contract_activated',
    jsonb_build_object('contract_started_at', p_start, 'contract_months', 12, 'billing_cycle', 'monthly'));
end $$;

create or replace function public.platform_set_subscription_status(
  target_subscription uuid, p_status public.subscription_status, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare s public.subscriptions%rowtype;
begin
  if not public.is_platform_admin() and auth.uid() is not null then
    raise exception 'Operação restrita à plataforma Beauty Hub.';
  end if;
  select * into s from public.subscriptions where id = target_subscription for update;
  if s.id is null then raise exception 'Assinatura não encontrada.'; end if;
  if p_status in ('trialing','active') then
    raise exception 'Use o início de teste ou a ativação de contrato para este status.';
  end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Informe o motivo.'; end if;
  update public.subscriptions set status = p_status, status_reason = p_reason,
    canceled_at = case when p_status = 'canceled' then now() else canceled_at end
  where id = s.id;
  perform public.log_subscription_event(s.id, 'status_changed',
    jsonb_build_object('from', s.status, 'to', p_status, 'reason', p_reason));
end $$;

-- Atualiza status vencidos. Agendar com pg_cron (diário) ou chamar pelo backoffice.
create or replace function public.refresh_subscription_statuses()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; c integer;
begin
  if auth.uid() is not null and not public.is_platform_admin() then
    raise exception 'Operação restrita à plataforma Beauty Hub.';
  end if;
  update public.subscriptions set status = 'expired', status_reason = 'Teste gratuito encerrado'
  where status = 'trialing' and trial_ends_at <= now();
  get diagnostics c = row_count; n := n + c;
  update public.subscriptions set status = 'suspended', status_reason = 'Inadimplência após tolerância'
  where status = 'past_due' and coalesce(current_period_end, current_date) + grace_period_days < current_date;
  get diagnostics c = row_count; n := n + c;
  update public.subscriptions set status = case when cancel_at_period_end then 'canceled'::public.subscription_status
                                               else 'expired'::public.subscription_status end,
         status_reason = 'Fim da vigência contratual'
  where status = 'active' and contract_ends_at <= now();
  get diagnostics c = row_count; n := n + c;
  return n;
end $$;

-- Situação de licença para a interface (inclui cobertura pela controladora).
create or replace function public.get_license_status(target_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare sid uuid; s public.subscriptions%rowtype; last_s public.subscriptions%rowtype; result jsonb;
begin
  if not public.has_org_permission(target_org, 'organizations', 'read') then
    raise exception 'Sem acesso a esta organização.';
  end if;
  sid := public.effective_subscription_id(target_org);
  select * into s from public.subscriptions where id = sid;
  select * into last_s from public.subscriptions where organization_id = target_org order by created_at desc limit 1;
  result := jsonb_build_object(
    'source', case when s.id is null then 'none' when s.organization_id = target_org then 'own' else 'controller' end,
    'trial_used', last_s.id is not null,
    'last_status', last_s.status,
    'can_manage', public.has_direct_org_permission(target_org, 'licensing', 'update'),
    'modules', (select coalesce(jsonb_agg(jsonb_build_object(
        'code', m.code, 'name', m.name, 'description', m.description, 'phase', m.phase,
        'category', m.category, 'is_core', m.is_core, 'monthly_price', m.monthly_price,
        'price_approved', m.price_approved, 'is_released', m.is_released,
        'has_access', public.has_module_access(target_org, m.code),
        'source', sm.source, 'status', sm.status, 'contracted_price', sm.monthly_price, 'ends_at', sm.ends_at
      ) order by m.sort_order), '[]'::jsonb)
      from public.modules m
      left join public.subscription_modules sm on sm.subscription_id = s.id and sm.module_code = m.code
      where m.is_active)
  );
  -- Detalhes comerciais apenas para quem tem permissão de licença na organização titular do contrato.
  if s.id is not null and public.has_org_permission(s.organization_id, 'licensing', 'read') then
    result := result || jsonb_build_object('subscription', jsonb_build_object(
      'id', s.id, 'plan_code', s.plan_code,
      'plan_name', (select name from public.plans where code = s.plan_code),
      'status', s.status, 'trial_ends_at', s.trial_ends_at,
      'contract_started_at', s.contract_started_at, 'contract_ends_at', s.contract_ends_at,
      'next_billing_date', s.next_billing_date, 'monthly_base_price', s.monthly_base_price,
      'monthly_total', public.subscription_monthly_total(s.id),
      'transaction_fee_rate', s.transaction_fee_rate,
      'limits', (select coalesce(jsonb_object_agg(limit_code, limit_value), '{}'::jsonb)
                 from public.license_limits where subscription_id = s.id)));
  end if;
  return result;
end $$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.modules enable row level security;
alter table public.plans enable row level security;
alter table public.plan_modules enable row level security;
alter table public.plan_limits enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_modules enable row level security;
alter table public.license_limits enable row level security;
alter table public.billing_invoices enable row level security;
alter table public.subscription_events enable row level security;

create policy modules_read on public.modules for select to authenticated
  using (is_active or public.is_platform_admin());
create policy modules_platform_update on public.modules for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy plans_read on public.plans for select to authenticated
  using ((is_public and is_active) or public.is_platform_admin());
create policy plans_platform_manage on public.plans for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy plan_modules_read on public.plan_modules for select to authenticated using (true);
create policy plan_modules_platform_manage on public.plan_modules for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy plan_limits_read on public.plan_limits for select to authenticated using (true);
create policy plan_limits_platform_manage on public.plan_limits for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy subscriptions_read on public.subscriptions for select to authenticated
  using (public.has_org_permission(organization_id, 'licensing', 'read') or public.is_platform_admin());
create policy subscription_modules_read on public.subscription_modules for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id
         and (public.has_org_permission(s.organization_id, 'licensing', 'read') or public.is_platform_admin())));
create policy license_limits_read on public.license_limits for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id
         and (public.has_org_permission(s.organization_id, 'licensing', 'read') or public.is_platform_admin())));
create policy billing_invoices_read on public.billing_invoices for select to authenticated
  using (public.has_org_permission(organization_id, 'licensing', 'read') or public.is_platform_admin());
create policy subscription_events_read on public.subscription_events for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id
         and (public.has_org_permission(s.organization_id, 'licensing', 'read') or public.is_platform_admin())));

revoke all on public.modules, public.plans, public.plan_modules, public.plan_limits, public.subscriptions,
  public.subscription_modules, public.license_limits, public.billing_invoices, public.subscription_events from anon;
revoke insert, delete on public.modules from authenticated;
revoke insert, update, delete on public.subscriptions, public.subscription_modules, public.license_limits,
  public.billing_invoices, public.subscription_events from authenticated;

-- Funções internas: sem execução direta pelo cliente.
revoke all on function public.log_subscription_event(uuid,text,jsonb) from public, anon, authenticated;
revoke all on function public.subscription_scope_orgs(uuid) from public, anon, authenticated;
revoke all on function public.effective_subscription_id(uuid) from public, anon;
revoke all on function public.license_limit(uuid,text) from public, anon;
revoke all on function public.subscription_monthly_total(uuid) from public, anon;
revoke all on function public.has_module_access(uuid,text) from public, anon;
revoke all on function public.start_plan_trial(uuid,text) from public, anon;
revoke all on function public.request_module_addon(uuid,text) from public, anon;
revoke all on function public.cancel_module_addon(uuid,text) from public, anon;
revoke all on function public.platform_activate_subscription(uuid,timestamptz) from public, anon;
revoke all on function public.platform_set_subscription_status(uuid,public.subscription_status,text) from public, anon;
revoke all on function public.refresh_subscription_statuses() from public, anon;
revoke all on function public.get_license_status(uuid) from public, anon;
grant execute on function public.effective_subscription_id(uuid) to authenticated;
grant execute on function public.license_limit(uuid,text) to authenticated;
grant execute on function public.subscription_monthly_total(uuid) to authenticated;
grant execute on function public.has_module_access(uuid,text) to authenticated;
grant execute on function public.start_plan_trial(uuid,text) to authenticated;
grant execute on function public.request_module_addon(uuid,text) to authenticated;
grant execute on function public.cancel_module_addon(uuid,text) to authenticated;
grant execute on function public.platform_activate_subscription(uuid,timestamptz) to authenticated;
grant execute on function public.platform_set_subscription_status(uuid,public.subscription_status,text) to authenticated;
grant execute on function public.refresh_subscription_statuses() to authenticated;
grant execute on function public.get_license_status(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Catálogo inicial. Preços ZERADOS e não aprovados até a aprovação comercial.
-- -----------------------------------------------------------------------------
insert into public.modules(code, name, description, category, phase, is_core, sort_order) values
  ('BH01','Controladoria e empresas','Estrutura empresarial, usuários, permissões e governança.','admin',1,true,10),
  ('BH02','Gestão de marcas','Cadastro, identidade e governança de marcas.','admin',1,false,20),
  ('BH03','Produtos e ficha técnica','Cadastro, composição e documentação de produtos.','product',2,false,30),
  ('BH04','Custos e precificação','Custos, margens e listas de preço.','finance',2,false,40),
  ('BH05','Fiscal e tributário','Perfis e regras fiscais versionadas.','finance',3,false,50),
  ('BH06','Compras e fornecedores','Compras, fornecedores e recebimento.','supply',3,false,60),
  ('BH07','Estoque e lotes','Depósitos, lotes, validade e rastreabilidade.','supply',3,false,70),
  ('BH08','CRM e prospecção','Leads, atividades e funil comercial.','sales',4,false,80),
  ('BH09','Vendas e representantes','Pedidos, carteira e representantes.','sales',4,false,90),
  ('BH10','Financeiro','Contas, recebimentos e fluxo financeiro.','finance',4,false,100),
  ('BH11','Gestão de salões','Portal e operação de salões parceiros.','salon',5,false,110),
  ('BH12','Agenda e profissionais','Agenda, serviços e profissionais.','salon',5,false,120),
  ('BH13','Pedidos profissionais','Pedidos B2B e reposição profissional.','commerce',6,false,130),
  ('BH14','E-commerce Home Care','Loja online para consumidor final, sem comissão do Beauty Hub.','commerce',6,false,140),
  ('BH15','Marketplace e comissões','Relacionamento comercial e atribuição de vendas.','commerce',7,false,150),
  ('BH16','BI e inteligência artificial','Indicadores, análises e previsões.','analytics',7,false,160);

-- Módulos entregues na Fase 1. Os demais são liberados ao fim de cada fase.
update public.modules set is_released = true where phase <= 1;

insert into public.plans(code, name, description, base_monthly_price, sort_order) values
  ('START','Beauty Start','Pacote essencial para marcas em início de operação.',0,10),
  ('BUSINESS','Beauty Business','Gestão integrada da marca e operação comercial.',0,20),
  ('PROFESSIONAL','Beauty Professional','Operação de salões, profissionais e Home Care.',0,30),
  ('ENTERPRISE','Beauty Enterprise','Ecossistema completo para grupos e múltiplas marcas.',0,40);

insert into public.plan_modules(plan_code, module_code)
select p.code, m.code from public.plans p join public.modules m on not m.is_core and (
  (p.code = 'START' and m.code in ('BH02','BH03','BH08','BH09')) or
  (p.code = 'BUSINESS' and m.code in ('BH02','BH03','BH04','BH05','BH06','BH07','BH08','BH09','BH10')) or
  (p.code = 'PROFESSIONAL' and m.code in ('BH11','BH12','BH13','BH14','BH15')) or
  (p.code = 'ENTERPRISE'));

-- Limites iniciais (configuráveis no backoffice).
insert into public.plan_limits(plan_code, limit_code, limit_value) values
  ('START','users',3), ('START','brands',1), ('START','child_organizations',0),
  ('BUSINESS','users',10), ('BUSINESS','brands',3), ('BUSINESS','child_organizations',2),
  ('PROFESSIONAL','users',10), ('PROFESSIONAL','brands',1), ('PROFESSIONAL','child_organizations',0),
  ('ENTERPRISE','users',-1), ('ENTERPRISE','brands',-1), ('ENTERPRISE','child_organizations',-1);
