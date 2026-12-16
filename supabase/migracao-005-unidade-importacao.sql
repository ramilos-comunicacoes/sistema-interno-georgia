-- Migração 005: unidade do escritório, valor da causa, data do resultado
-- e marca de origem para dados importados das planilhas. Pode rodar de novo.

alter table public.contratos  add column if not exists unidade text;
alter table public.contratos  add column if not exists importado text;
alter table public.protocolos add column if not exists unidade text;
alter table public.protocolos add column if not exists valor_causa numeric(12,2) check (valor_causa is null or valor_causa >= 0);
alter table public.protocolos add column if not exists data_resultado date;
alter table public.protocolos add column if not exists importado text;
alter table public.clientes   add column if not exists importado text;

-- "importado" guarda o nome da planilha de origem. Para desfazer uma importação:
--   delete from public.contratos  where importado is not null;
--   delete from public.protocolos where importado is not null;
--   delete from public.clientes   where importado is not null;
