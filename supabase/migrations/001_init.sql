-- CRM Ray Caliope — schema v1
create extension if not exists pgcrypto;

create table if not exists public.propostas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nome text not null,
  email text,
  telefone text,
  whatsapp text,
  servico text not null check (servico in ('videomaker','storymaker')),
  tipo_evento text,
  data_evento date,
  horario text,
  horas integer,
  local_evento text,
  ambiente text,
  formato text,
  observacoes text,
  tipo_musica text,
  playlist_spotify text,
  tema text,
  precisa_roteiro text,
  pacote integer,
  pacote_valor numeric(12,2),
  qtd_videos integer,
  prazo_entrega text,
  precisa_brutos boolean,
  referencia_estilo text,
  captacao_audio text,
  wifi_5g text,
  instagram_acesso text,
  status text not null default 'nova' check (status in ('nova','confirmada','pendente','a_combinar','concluida','cancelada')),
  cor text not null default '#B4A18A',
  respostas jsonb not null default '{}'::jsonb
);

create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nome text not null,
  email text,
  telefone text,
  whatsapp text,
  servico text check (servico in ('videomaker','storymaker')),
  tipo_evento text,
  data_evento date,
  horario text,
  horas integer,
  observacoes text,
  status text not null default 'nova' check (status in ('nova','confirmada','pendente','a_combinar','concluida','cancelada')),
  cor text not null default '#B4A18A',
  origem text not null default 'manual'
);

create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  titulo text not null,
  descricao text,
  data date not null,
  horario text,
  cor text not null default '#B4A18A',
  status text not null default 'confirmada',
  proposta_id uuid references public.propostas(id) on delete set null,
  cliente_id uuid references public.clientes(id) on delete set null
);

create table if not exists public.datas_bloqueadas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  data date not null unique,
  motivo text
);

create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  proposta_id uuid references public.propostas(id) on delete cascade,
  cliente_id uuid references public.clientes(id) on delete cascade,
  total numeric(12,2) not null default 0,
  pago numeric(12,2) not null default 0,
  parcelas integer not null default 1,
  parcelas_pagas integer not null default 0,
  forma_pagamento text check (forma_pagamento in ('Pix','Crédito','Pix e Crédito')),
  valor_parcela numeric(12,2),
  constraint pagamentos_alvo check (proposta_id is not null or cliente_id is not null)
);

-- Convites de acesso ao painel: a Ray cadastra um e-mail, o sistema cria o
-- usuário no Supabase Auth e envia um e-mail para a pessoa gerar a própria senha.
create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nome text,
  email text not null,
  status text not null default 'convite_enviado' check (status in ('convite_enviado','aceito','revogado')),
  convidado_por text
);

alter table public.convites enable row level security;

alter table public.propostas enable row level security;
alter table public.clientes enable row level security;
alter table public.agendamentos enable row level security;
alter table public.datas_bloqueadas enable row level security;
alter table public.pagamentos enable row level security;

drop policy if exists "anon insert propostas" on public.propostas;
create policy "anon insert propostas" on public.propostas
  for insert to anon with check (true);

drop policy if exists "anon read blocked dates" on public.datas_bloqueadas;
create policy "anon read blocked dates" on public.datas_bloqueadas
  for select to anon using (true);

drop policy if exists "auth all propostas" on public.propostas;
create policy "auth all propostas" on public.propostas
  for all to authenticated using (true) with check (true);

drop policy if exists "auth all clientes" on public.clientes;
create policy "auth all clientes" on public.clientes
  for all to authenticated using (true) with check (true);

drop policy if exists "auth all agendamentos" on public.agendamentos;
create policy "auth all agendamentos" on public.agendamentos
  for all to authenticated using (true) with check (true);

drop policy if exists "anon read agendamentos" on public.agendamentos;
create policy "anon read agendamentos" on public.agendamentos
  for select to anon using (true);

drop policy if exists "auth all datas_bloqueadas" on public.datas_bloqueadas;
create policy "auth all datas_bloqueadas" on public.datas_bloqueadas
  for all to authenticated using (true) with check (true);

drop policy if exists "auth all pagamentos" on public.pagamentos;
create policy "auth all pagamentos" on public.pagamentos
  for all to authenticated using (true) with check (true);

drop policy if exists "auth all convites" on public.convites;
create policy "auth all convites" on public.convites
  for all to authenticated using (true) with check (true);

-- Permissões da API (PostgREST): sem GRANT, o RLS nem é alcançado e tudo
-- volta "permission denied". O RLS continua sendo o que decide o acesso.
grant usage on schema public to anon, authenticated;
grant select, insert on public.propostas to anon;
grant select on public.datas_bloqueadas to anon;
grant select on public.agendamentos to anon;
grant select, insert, update, delete on public.propostas to authenticated;
grant select, insert, update, delete on public.clientes to authenticated;
grant select, insert, update, delete on public.agendamentos to authenticated;
grant select, insert, update, delete on public.datas_bloqueadas to authenticated;
grant select, insert, update, delete on public.pagamentos to authenticated;
grant select, insert, update, delete on public.convites to authenticated;

-- Bloqueio automático: quando um dia chega a 4 agendamentos, a data é
-- bloqueada sozinha em datas_bloqueadas e some do formulário do cliente.
create or replace function public.bloquear_data_lotada()
returns trigger
language plpgsql
security definer
as $$
begin
  if (select count(*) from public.agendamentos where data = NEW.data) >= 4 then
    insert into public.datas_bloqueadas (data, motivo)
    values (NEW.data, 'Limite de 4 agendamentos atingido')
    on conflict (data) do nothing;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_bloquear_data_lotada on public.agendamentos;
create trigger trg_bloquear_data_lotada
  after insert on public.agendamentos
  for each row execute function public.bloquear_data_lotada();

-- Retroativo: bloqueia dias que já tenham 4+ agendamentos.
insert into public.datas_bloqueadas (data, motivo)
select data, 'Limite de 4 agendamentos atingido'
from public.agendamentos
group by data
having count(*) >= 4
on conflict (data) do nothing;

create index if not exists idx_propostas_data on public.propostas(data_evento);
create index if not exists idx_propostas_status on public.propostas(status);
create index if not exists idx_agendamentos_data on public.agendamentos(data);
create index if not exists idx_pagamentos_proposta on public.pagamentos(proposta_id);
