-- Geórgia Andrade Advocacia — banco do painel (Supabase / PostgreSQL)
-- Rodar uma vez em: Supabase > SQL Editor > New query > colar tudo > Run.
-- Pode ser rodado de novo sem apagar dados.

-- ---------- Perfis da equipe ----------
create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  papel text not null default 'equipe' check (papel in ('admin', 'equipe')),
  criado_em timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário é convidado/criado no Supabase.
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

create or replace function public.e_da_equipe()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid());
$$;

create or replace function public.e_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin');
$$;

-- ---------- Clientes ----------
create table if not exists public.clientes (
  id bigint generated always as identity primary key,
  nome text not null check (length(trim(nome)) > 0),
  telefone text,
  area text,
  status text not null default 'Primeiro contato',
  observacoes text,
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- Contratos ----------
create table if not exists public.contratos (
  id bigint generated always as identity primary key,
  data date not null default current_date,
  cliente_id bigint references public.clientes (id) on delete set null,
  cliente_nome text not null,
  area text,
  valor numeric(12, 2) not null default 0 check (valor >= 0),
  vendedor text,
  origem text,
  pos_venda text not null default 'Pendente' check (pos_venda in ('Feito', 'Pendente', 'Aguardando retorno')),
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists contratos_data_idx on public.contratos (data);

-- ---------- Metas ----------
create table if not exists public.metas (
  id bigint generated always as identity primary key,
  mes date not null,                       -- sempre o dia 1 do mês
  nome text not null,                      -- "Equipe" ou o nome do vendedor
  tipo text not null check (tipo in ('Coletiva', 'Individual')),
  alvo numeric(12, 2) not null check (alvo > 0),
  criado_em timestamptz not null default now(),
  unique (mes, nome, tipo)
);

-- ---------- Segurança (RLS) ----------
alter table public.perfis    enable row level security;
alter table public.clientes  enable row level security;
alter table public.contratos enable row level security;
alter table public.metas     enable row level security;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated
  using (id = auth.uid() or public.e_admin());

-- Clientes e contratos: toda a equipe lê, cria e edita; só admin apaga.
do $$
declare t text;
begin
  foreach t in array array['clientes', 'contratos'] loop
    execute format('drop policy if exists %1$s_ler on public.%1$s', t);
    execute format('drop policy if exists %1$s_criar on public.%1$s', t);
    execute format('drop policy if exists %1$s_editar on public.%1$s', t);
    execute format('drop policy if exists %1$s_apagar on public.%1$s', t);
    execute format('create policy %1$s_ler on public.%1$s for select to authenticated using (public.e_da_equipe())', t);
    execute format('create policy %1$s_criar on public.%1$s for insert to authenticated with check (public.e_da_equipe())', t);
    execute format('create policy %1$s_editar on public.%1$s for update to authenticated using (public.e_da_equipe()) with check (public.e_da_equipe())', t);
    execute format('create policy %1$s_apagar on public.%1$s for delete to authenticated using (public.e_admin())', t);
  end loop;
end $$;

-- Metas: equipe lê; só admin cria, edita e apaga.
drop policy if exists metas_ler on public.metas;
drop policy if exists metas_admin on public.metas;
create policy metas_ler on public.metas for select to authenticated using (public.e_da_equipe());
create policy metas_admin on public.metas for all to authenticated using (public.e_admin()) with check (public.e_admin());

-- Nenhum acesso para visitantes não logados.
revoke all on public.perfis, public.clientes, public.contratos, public.metas from anon;

-- Depois de criar o usuário da Dra. Geórgia, torne-o administrador (troque o e-mail):
-- update public.perfis set papel = 'admin', nome = 'Dra. Geórgia'
--   where id = (select id from auth.users where email = 'EMAIL-DA-DRA@exemplo.com');
