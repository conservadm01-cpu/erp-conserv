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
