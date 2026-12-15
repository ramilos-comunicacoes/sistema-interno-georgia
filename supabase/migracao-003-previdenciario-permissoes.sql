-- Migração 003: cadastro previdenciário completo e permissões por usuário.
-- Pode rodar de novo sem problema.

-- ---------- Clientes: campos previdenciários ----------
alter table public.clientes
  add column if not exists cpf text,
  add column if not exists nascimento date,
  add column if not exists email text,
  add column if not exists nit text,
  add column if not exists cep text,
  add column if not exists endereco text,
  add column if not exists cidade text,
  add column if not exists uf text,
  add column if not exists nb text,
  add column if not exists der date,
  add column if not exists origem text,
  add column if not exists responsavel text;

create unique index if not exists clientes_cpf_unico on public.clientes (cpf) where cpf is not null and cpf <> '';
create index if not exists clientes_nome_idx on public.clientes (lower(nome));

-- ---------- Contratos: honorários ----------
alter table public.contratos
  add column if not exists tipo_honorario text,
  add column if not exists percentual numeric(5, 2),
  add column if not exists observacoes text;

-- ---------- Perfis: cargo e permissões ----------
alter table public.perfis
  add column if not exists cargo text,
  add column if not exists permissoes text[] not null default '{}';

-- Quem já existia recebe o conjunto padrão do seu papel.
update public.perfis set permissoes = array[
  'dashboard','clientes_ver','clientes_editar','clientes_apagar','contratos_ver','contratos_editar',
  'contratos_apagar','metas_ver','metas_editar','relatorios','marketing']
  where papel in ('admin', 'superadmin') and permissoes = '{}';
update public.perfis set permissoes = array[
  'dashboard','clientes_ver','clientes_editar','contratos_ver','contratos_editar','metas_ver','marketing']
  where papel = 'equipe' and permissoes = '{}';

create or replace function public.pode(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.perfis
    where id = auth.uid() and (papel = 'superadmin' or p = any (permissoes))
  );
$$;

-- ---------- Regras de segurança (RLS) por permissão ----------
drop policy if exists clientes_ler on public.clientes;
drop policy if exists clientes_criar on public.clientes;
drop policy if exists clientes_editar on public.clientes;
drop policy if exists clientes_apagar on public.clientes;
create policy clientes_ler on public.clientes for select to authenticated
  using (public.pode('clientes_ver') or public.pode('dashboard') or public.pode('relatorios') or public.pode('contratos_editar'));
create policy clientes_criar on public.clientes for insert to authenticated
  with check (public.pode('clientes_editar'));
create policy clientes_editar on public.clientes for update to authenticated
  using (public.pode('clientes_editar')) with check (public.pode('clientes_editar'));
create policy clientes_apagar on public.clientes for delete to authenticated
  using (public.pode('clientes_apagar'));

drop policy if exists contratos_ler on public.contratos;
drop policy if exists contratos_criar on public.contratos;
drop policy if exists contratos_editar on public.contratos;
drop policy if exists contratos_apagar on public.contratos;
create policy contratos_ler on public.contratos for select to authenticated
  using (public.pode('contratos_ver') or public.pode('dashboard') or public.pode('relatorios') or public.pode('metas_ver'));
create policy contratos_criar on public.contratos for insert to authenticated
  with check (public.pode('contratos_editar'));
create policy contratos_editar on public.contratos for update to authenticated
  using (public.pode('contratos_editar')) with check (public.pode('contratos_editar'));
create policy contratos_apagar on public.contratos for delete to authenticated
  using (public.pode('contratos_apagar'));

drop policy if exists metas_ler on public.metas;
drop policy if exists metas_admin on public.metas;
create policy metas_ler on public.metas for select to authenticated
  using (public.pode('metas_ver') or public.pode('dashboard'));
create policy metas_admin on public.metas for all to authenticated
  using (public.pode('metas_editar')) with check (public.pode('metas_editar'));

-- Perfis: cada um lê o próprio; a superadmin lê todos. Ninguém altera pelo navegador
-- (alterações passam pela função segura gerenciar-usuarios).
drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated
  using (id = auth.uid() or public.e_superadmin());
revoke insert, update, delete on public.perfis from authenticated;

select login, papel, permissoes from public.perfis;
