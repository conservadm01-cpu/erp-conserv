-- Migração: integração com o gateway de pagamento (Asaas).
-- Só para bancos criados ANTES desta versão. Instalação nova: rode apenas schema.sql.
-- Pode ser executada mais de uma vez.

alter table assinaturas add column if not exists gateway_cliente_id text;
alter table faturas add column if not exists valor_pago numeric(10, 2);
alter table faturas add column if not exists gateway text;
alter table faturas add column if not exists gateway_id text unique;
alter table faturas add column if not exists boleto_url text;
alter table faturas add column if not exists pix_copia_cola text;
alter table faturas drop constraint if exists faturas_status_check;
alter table faturas add constraint faturas_status_check
  check (status in ('aberta', 'paga', 'vencida', 'cancelada', 'estornada'));

create table if not exists gateway_eventos (
  id text primary key,
  evento text not null,
  gateway_id text,
  payload jsonb,
  recebido_em timestamptz not null default now()
);
alter table gateway_eventos enable row level security;
drop policy if exists "admin vê eventos do gateway" on gateway_eventos;
create policy "admin vê eventos do gateway" on gateway_eventos for select to authenticated using (sou_admin());
