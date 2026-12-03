-- Schema do sistema de cobrança Ideal Sales (já aplicado no projeto Supabase "cobranca-ideal-sales").

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cnpj text,
  plano text,
  contrato text,
  status text not null default 'ativo' check (status in ('ativo','inadimplente','cadastro_incompleto','cancelado')),
  pipeline text not null default 'customer_success' check (pipeline in ('onboarding','customer_success')),
  retencao boolean not null default false,
  simples_nacional boolean not null default false,
  valor_parcela numeric(12,2) not null default 0,
  inicio_contrato date,
  prazo_meses int not null default 12,
  telefones text[] not null default '{}',
  emails text[] not null default '{}',
  observacao text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.parcelas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  numero int not null,
  total int,
  vencimento date not null,
  valor numeric(12,2) not null,
  status text not null default 'a_vencer' check (status in ('a_vencer','em_aberto','pago')),
  pago_em date,
  observacao text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.parcelas (cliente_id);
create index on public.parcelas (vencimento);

create table public.tentativas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  canal text not null check (canal in ('whatsapp','email','ligacao')),
  resultado text not null check (resultado in ('sem_resposta','falou_com_cliente','promessa_pagamento','retornar_depois')),
  observacao text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.tentativas (cliente_id);
create index on public.tentativas (created_at);

create table public.acordos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  valor_total numeric(12,2) not null,
  status text not null default 'ofertado' check (status in ('ofertado','pago','rejeitado')),
  observacao text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.acordos (cliente_id);

create table public.acordo_parcelas (
  id uuid primary key default gen_random_uuid(),
  acordo_id uuid not null references public.acordos(id) on delete cascade,
  numero int not null,
  valor numeric(12,2) not null,
  vencimento date not null,
  status text not null default 'pendente' check (status in ('pendente','a_vencer','pago')),
  pago_em date
);
create index on public.acordo_parcelas (acordo_id);

create table public.cancelamentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  valor_parcela numeric(12,2) not null default 0,
  tempo_contrato_meses int not null default 0,
  tipo text not null default 'nao_iniciado' check (tipo in ('cancelamento','nao_iniciado')),
  tem_multa boolean not null default false,
  valor_multa numeric(12,2) not null default 0,
  status text not null default 'nao_iniciado' check (status in ('nao_iniciado','em_andamento','cancelado')),
  pagamento text not null default 'nao_pago' check (pagamento in ('em_aberto','pago','nao_pago')),
  observacao text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.cancelamentos (cliente_id);

-- updated_at automático
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_clientes_upd before update on public.clientes for each row execute function public.set_updated_at();
create trigger t_parcelas_upd before update on public.parcelas for each row execute function public.set_updated_at();
create trigger t_acordos_upd before update on public.acordos for each row execute function public.set_updated_at();
create trigger t_cancelamentos_upd before update on public.cancelamentos for each row execute function public.set_updated_at();

-- Status efetivo: parcela não paga com vencimento passado vira "vencido"
create view public.parcelas_v with (security_invoker = true) as
select p.*,
  case when p.status = 'pago' then 'pago'
       when p.vencimento < current_date then 'vencido'
       else p.status end as status_efetivo
from public.parcelas p;

-- RLS: somente usuários logados acessam os dados
do $$ declare t text; begin
  foreach t in array array['clientes','parcelas','tentativas','acordos','acordo_parcelas','cancelamentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "logados_select" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "logados_insert" on public.%I for insert to authenticated with check (true)', t);
    execute format('create policy "logados_update" on public.%I for update to authenticated using (true) with check (true)', t);
    execute format('create policy "logados_delete" on public.%I for delete to authenticated using (true)', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
revoke all on public.parcelas_v from anon;
