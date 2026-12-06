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
