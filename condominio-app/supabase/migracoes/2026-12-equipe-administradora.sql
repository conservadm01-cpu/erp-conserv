-- =====================================================================
-- Módulos: (1) Colaboradores e rotinas de tarefas  (2) Administradora
-- Pode rodar quantas vezes quiser (idempotente). Também está no final do
-- schema.sql — quem instala do zero não precisa rodar este arquivo.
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
