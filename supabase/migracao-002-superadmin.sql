-- Migração 002: papel de superadmin e login por nome de usuário.
-- Rodar DEPOIS de criar a usuária georgia (ver docs/PUBLICAR.md), em:
-- Supabase > SQL Editor > New query > colar tudo > Run. Pode rodar de novo sem problema.

alter table public.perfis add column if not exists login text;
create unique index if not exists perfis_login_unico on public.perfis (lower(login));

alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check
  check (papel in ('superadmin', 'admin', 'equipe'));

-- Perfil criado automaticamente também guarda o login.
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, login)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'login', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- Superadmin também é admin no painel do escritório.
create or replace function public.e_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('admin', 'superadmin'));
$$;

create or replace function public.e_superadmin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'superadmin');
$$;

-- Preenche o login de quem já existia.
update public.perfis p set login = split_part(u.email, '@', 1)
  from auth.users u where u.id = p.id and p.login is null;

-- Torna a usuária georgia superadmin.
update public.perfis set papel = 'superadmin', nome = 'Dra. Geórgia', login = 'georgia'
  where id = (select id from auth.users where email = 'georgia@acesso.georgiaandrade.com.br');

-- Conferência: deve mostrar a linha da georgia com papel superadmin.
select p.login, p.nome, p.papel, u.email
  from public.perfis p join auth.users u on u.id = p.id
  order by p.criado_em;
