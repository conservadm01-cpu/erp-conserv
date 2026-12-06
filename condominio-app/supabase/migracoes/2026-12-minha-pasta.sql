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
