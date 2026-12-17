-- =====================================================================
--  SISTEMA DE TRIAGEM | Grupo J.Macedo
--  Instalação 11: BASE DE PEÇAS EM EXCEL COM FILTROS (Consulta de Peças)
--
--  O Supabase gratuito entrega no máximo 1.000 linhas por consulta.
--  Estas funções devolvem a base "peça x modelo" em PARTES (até 5.000
--  linhas cada, num único pacote), já com os filtros aplicados no banco:
--  unidade, categoria, modelo, part number, último uso e "só peças que
--  servem em 2+ modelos". A tela baixa parte por parte e junta tudo
--  num único arquivo Excel.
--
--  - filtros_pecas_modelos(): unidades e categorias existentes (com nº de linhas)
--  - exportar_pecas_modelos(...): total + uma parte das linhas
--  Só o servidor chama (chave secreta). Rodar DEPOIS do 10. Pode rodar mais de uma vez.
-- =====================================================================

create or replace function public.filtros_pecas_modelos()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', (select count(*) from pecas_modelos),
    'unidades', coalesce((
      select jsonb_agg(jsonb_build_object('nome', k, 'linhas', n) order by k)
        from (select k, count(*) as n from pecas_modelos, jsonb_object_keys(por_unidade) k group by k) u), '[]'::jsonb),
    'categorias', coalesce((
      select jsonb_agg(jsonb_build_object('sigla', c.categoria, 'nome', coalesce(cat.nome, c.categoria), 'linhas', c.n) order by c.n desc)
        from (select categoria, count(*) as n from pecas_modelos where categoria is not null group by categoria) c
        left join categorias cat on cat.sigla = c.categoria), '[]'::jsonb)
  );
$$;
revoke execute on function public.filtros_pecas_modelos() from public, anon, authenticated;
grant execute on function public.filtros_pecas_modelos() to service_role;

drop function if exists public.exportar_pecas_modelos(text, text, text, text, date, boolean, integer, integer);
create or replace function public.exportar_pecas_modelos(
  p_unidade text default null,
  p_categoria text default null,
  p_modelo text default null,     -- modelo que COMEÇA com
  p_codigo text default null,     -- part number que COMEÇA com
  p_desde date default null,      -- último uso a partir de
  p_multi boolean default false,  -- só peças usadas em 2+ modelos
  p_offset integer default 0,
  p_limite integer default 5000
)
returns jsonb language sql stable security definer set search_path = public as $$
  with f as (
    select m.*,
           case when nullif(p_unidade, '') is null then m.os
                else coalesce((m.por_unidade ->> p_unidade)::int, 0) end as os_filtro
      from pecas_modelos m
     where (nullif(p_unidade, '') is null or m.por_unidade ? p_unidade)
       and (nullif(p_categoria, '') is null or m.categoria = p_categoria)
       and (nullif(p_modelo, '') is null or m.modelo like upper(p_modelo) || '%')
       and (nullif(p_codigo, '') is null or m.codigo like upper(p_codigo) || '%')
       and (p_desde is null or m.ultimo_uso >= p_desde)
       and (not coalesce(p_multi, false) or m.n_modelos >= 2)
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'linhas', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.codigo, x.modelo)
        from (select * from f order by codigo, modelo
               offset greatest(coalesce(p_offset, 0), 0)
               limit least(greatest(coalesce(p_limite, 5000), 0), 5000)) x), '[]'::jsonb)
  );
$$;
revoke execute on function public.exportar_pecas_modelos(text, text, text, text, date, boolean, integer, integer) from public, anon, authenticated;
grant execute on function public.exportar_pecas_modelos(text, text, text, text, date, boolean, integer, integer) to service_role;

-- Conferência (total de linhas e quantas vêm na 1ª parte — deve ser até 5000)
select (f->>'total')::int as total_linhas,
       jsonb_array_length(public.exportar_pecas_modelos(null, null, null, null, null, false, 0, 5000)->'linhas') as linhas_1a_parte
  from public.filtros_pecas_modelos() f;
