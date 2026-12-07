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
