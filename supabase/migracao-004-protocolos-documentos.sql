-- Migração 004: protocolos (requerimentos INSS/Justiça), documentos do escritório e arquivos.
-- Pode rodar de novo sem problema.

-- ---------- Protocolos ----------
create table if not exists public.protocolos (
  id bigint generated always as identity primary key,
  cliente_id bigint references public.clientes (id) on delete set null,
  cliente_nome text not null check (length(trim(cliente_nome)) > 0),
  numero text,
  orgao text,
  servico text,
  data_protocolo date not null default current_date,
  situacao text not null default 'Em análise',
  prazo date,
  responsavel text,
  observacoes text,
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists protocolos_data_idx on public.protocolos (data_protocolo desc);
create index if not exists protocolos_prazo_idx on public.protocolos (prazo) where prazo is not null;
alter table public.protocolos enable row level security;
revoke all on public.protocolos from anon;
grant select, insert, update, delete on public.protocolos to authenticated;

drop policy if exists protocolos_ler on public.protocolos;
drop policy if exists protocolos_criar on public.protocolos;
drop policy if exists protocolos_editar on public.protocolos;
drop policy if exists protocolos_apagar on public.protocolos;
create policy protocolos_ler on public.protocolos for select to authenticated using (public.pode('protocolos_ver'));
create policy protocolos_criar on public.protocolos for insert to authenticated with check (public.pode('protocolos_editar'));
create policy protocolos_editar on public.protocolos for update to authenticated
  using (public.pode('protocolos_editar')) with check (public.pode('protocolos_editar'));
create policy protocolos_apagar on public.protocolos for delete to authenticated using (public.pode('protocolos_apagar'));

-- ---------- Documentos do escritório ----------
create table if not exists public.documentos (
  id bigint generated always as identity primary key,
  categoria text not null,
  titulo text not null check (length(trim(titulo)) > 0),
  descricao text,
  conteudo text,
  arquivo_path text,
  arquivo_nome text,
  arquivo_tamanho bigint,
  arquivo_tipo text,
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.documentos enable row level security;
revoke all on public.documentos from anon;
grant select, insert, update, delete on public.documentos to authenticated;

drop policy if exists documentos_ler on public.documentos;
drop policy if exists documentos_criar on public.documentos;
drop policy if exists documentos_editar on public.documentos;
drop policy if exists documentos_apagar on public.documentos;
create policy documentos_ler on public.documentos for select to authenticated using (public.pode('documentos_ver'));
create policy documentos_criar on public.documentos for insert to authenticated with check (public.pode('documentos_editar'));
create policy documentos_editar on public.documentos for update to authenticated
  using (public.pode('documentos_editar')) with check (public.pode('documentos_editar'));
create policy documentos_apagar on public.documentos for delete to authenticated using (public.pode('documentos_editar'));

-- ---------- Arquivos (Storage privado, até 20 MB) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array[
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.text',
  'image/png', 'image/jpeg', 'text/plain'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists documentos_arquivos_ler on storage.objects;
drop policy if exists documentos_arquivos_enviar on storage.objects;
drop policy if exists documentos_arquivos_apagar on storage.objects;
create policy documentos_arquivos_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.pode('documentos_ver'));
create policy documentos_arquivos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.pode('documentos_editar'));
create policy documentos_arquivos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and public.pode('documentos_editar'));

-- ---------- Novas permissões para quem já existe ----------
update public.perfis set permissoes = (
  select array_agg(distinct p) from unnest(permissoes || array[
    'protocolos_ver','protocolos_editar','protocolos_apagar','documentos_ver','documentos_editar']) p)
  where papel in ('admin', 'superadmin');
update public.perfis set permissoes = (
  select array_agg(distinct p) from unnest(permissoes || array['protocolos_ver','protocolos_editar','documentos_ver']) p)
  where papel = 'equipe';

select login, papel, array_length(permissoes, 1) as permissoes from public.perfis;
