-- =====================================================================
--  SISTEMA DE TRIAGEM | Grupo J.Macedo
--  Instalação 10: CONSULTA DE PEÇAS (part number x modelos)
--
--  - pecas_modelos: base pronta "peça x modelo" de TODAS as unidades,
--    montada com as OS REPARADAS da Base GSPN (peça realmente usada):
--    nº de OS, OS por unidade, último uso e em quantos modelos a peça
--    já foi usada. É uma "visão materializada": fica gravada e é
--    atualizada sozinha depois de cada sincronização / importação.
--  - atualizar_pecas_modelos(): refaz a base (só o servidor chama).
--  - Só o servidor lê (tela Consulta de Peças, para Gerente / Diretor /
--    Administrador). Nenhum usuário lê direto pelo navegador.
--
--  Rodar DEPOIS do 09. Pode rodar mais de uma vez.
-- =====================================================================

drop materialized view if exists public.pecas_modelos;

create materialized view public.pecas_modelos as
with uso as (
  -- 1 linha por OS x peça (a mesma peça 2x na OS conta 1 OS)
  select upper(trim(p->>'c'))                                   as codigo,
         max(nullif(trim(p->>'d'), ''))                         as descricao,
         g.os,
         max(g.modelo)                                          as modelo,
         max(g.categoria)                                       as categoria,
         max(coalesce(n.nome, g.asc_nome, g.asc_code, '—'))     as unidade,
         max(coalesce(g.reparo_finalizado, g.data_solicitacao)) as data_uso
    from public.gspn_os g
    cross join lateral jsonb_array_elements(coalesce(g.pecas, '[]'::jsonb)) p
    left join public.gspn_unidades_nome n on n.asc_code = g.asc_code
   where g.reparado
     and coalesce(trim(p->>'c'), '') <> ''
     and coalesce(g.modelo, '') <> ''
     and g.modelo not ilike 'UNKNOWN%'
   group by 1, g.os
),
por_unidade as (
  select codigo, modelo, unidade, count(*)::int as os,
         max(descricao) as descricao, max(categoria) as categoria,
         min(data_uso) as primeiro_uso, max(data_uso) as ultimo_uso
    from uso
   group by codigo, modelo, unidade
),
base as (
  select codigo,
         modelo,
         max(descricao)                       as descricao,
         max(categoria)                       as categoria,
         sum(os)::int                         as os,
         min(primeiro_uso)                    as primeiro_uso,
         max(ultimo_uso)                      as ultimo_uso,
         jsonb_object_agg(unidade, os)        as por_unidade
    from por_unidade
   group by codigo, modelo
)
select b.codigo,
       b.modelo,
       b.descricao,
       b.categoria,
       b.os,
       b.primeiro_uso,
       b.ultimo_uso,
       b.por_unidade,
       count(*) over (partition by b.codigo)::int                        as n_modelos,
       sum(b.os) over (partition by b.codigo)::int                       as os_total_peca
  from base b;

create unique index pecas_modelos_pk on public.pecas_modelos (codigo, modelo);
create index pecas_modelos_codigo_idx on public.pecas_modelos (codigo text_pattern_ops);
create index pecas_modelos_modelo_idx on public.pecas_modelos (modelo text_pattern_ops);
create index pecas_modelos_unidade_idx on public.pecas_modelos using gin (por_unidade);

-- só o servidor (chave secreta) lê
revoke all on public.pecas_modelos from public, anon, authenticated;
grant select on public.pecas_modelos to service_role;

-- refaz a base (chamado pelo servidor depois da sincronização do robô e da importação de planilha)
create or replace function public.atualizar_pecas_modelos()
returns void language plpgsql security definer set search_path = public as $$
begin
  refresh materialized view concurrently public.pecas_modelos;
end;
$$;
revoke execute on function public.atualizar_pecas_modelos() from public, anon, authenticated;
grant execute on function public.atualizar_pecas_modelos() to service_role;

-- Conferência
select 'pecas_modelos (linhas peça x modelo)' as item, count(*) as total from public.pecas_modelos
union all
select 'part numbers diferentes', count(distinct codigo) from public.pecas_modelos
union all
select 'peças usadas em 2+ modelos', count(distinct codigo) from public.pecas_modelos where n_modelos >= 2;
