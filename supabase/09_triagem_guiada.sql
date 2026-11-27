-- =====================================================================
--  SISTEMA DE TRIAGEM | Grupo J.Macedo
--  Instalação 09: TRIAGEM GUIADA (nova tela, passo a passo)
--
--  - triagem_perfil_modelo: categoria, defeitos mais comuns e unidades
--    de um modelo (cai para família / série / categoria se tiver pouca OS)
--  - gspn_unidades_nome: nome amigável de cada unidade (ASC do GSPN)
--  - perguntas_triagem: perguntas de confirmação (Sim / Não) por defeito,
--    que podem mudar a peça sugerida (ex.: lanterna mostra imagem -> LED)
--  - triagem_registros + triagem_acerto: triagem vinculada a uma OS e,
--    quando o robô trouxer a OS fechada, se a peça sugerida foi a usada
--
--  Rodar DEPOIS do 08. Pode rodar mais de uma vez.
-- =====================================================================

-- 1) Nome amigável das unidades (o GSPN traz a razão social)
create table if not exists public.gspn_unidades_nome (
  asc_code text primary key,
  nome text not null,
  atualizado_em timestamptz not null default now()
);
alter table public.gspn_unidades_nome enable row level security;
drop policy if exists "gspn_unidades_nome_select" on public.gspn_unidades_nome;
create policy "gspn_unidades_nome_select" on public.gspn_unidades_nome for select to authenticated using (true);
revoke insert, update, delete on public.gspn_unidades_nome from authenticated, anon;

-- preenche com o que a sincronização do robô já gravou ("Robô GSPN · MSC CIDADE DUTRA (...)")
insert into public.gspn_unidades_nome (asc_code, nome)
select distinct on (g.asc_code) g.asc_code, regexp_replace(i.arquivo, '^Robô GSPN · (.*) \(.*\)$', '\1')
  from public.gspn_os g
  join public.gspn_importacoes i on i.id = g.importacao_id
 where i.arquivo like 'Robô GSPN · %' and coalesce(g.asc_code, '') <> ''
 order by g.asc_code, i.criado_em desc
on conflict (asc_code) do nothing;

-- 2) Perfil do modelo (passos 1 e 2 da triagem guiada)
create or replace function public.triagem_perfil_modelo(p_modelo text, p_familia text, p_serie text, p_categoria text default null)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  v_nivel text := 'modelo';
  v_total integer := 0;
begin
  if coalesce(p_modelo, '') <> '' then
    select count(*) into v_total from gspn_os where modelo = p_modelo and reparado;
    if v_total < 20 and coalesce(p_familia, '') <> '' then
      v_nivel := 'familia';
      select count(*) into v_total from gspn_os where familia = p_familia and reparado;
      if v_total < 20 and coalesce(p_serie, '') <> '' then
        v_nivel := 'serie';
        select count(*) into v_total from gspn_os where serie_modelo(familia) = p_serie and reparado;
      end if;
    end if;
  end if;
  if v_total = 0 and coalesce(p_categoria, '') <> '' then
    v_nivel := 'categoria';
  elsif v_total = 0 then
    return jsonb_build_object('nivel', null, 'total', 0);
  end if;

  return (
    with base as (
      select categoria, asc_code, asc_nome, sintoma
        from gspn_os
       where reparado
         and case v_nivel
               when 'modelo' then modelo = p_modelo
               when 'familia' then familia = p_familia
               when 'serie' then serie_modelo(familia) = p_serie
               else categoria = p_categoria
             end
    )
    select jsonb_build_object(
      'nivel', v_nivel,
      'total', (select count(*) from base),
      'categoria', (select categoria from base group by categoria order by count(*) desc limit 1),
      'unidades', coalesce((
        select jsonb_agg(jsonb_build_object('nome', coalesce(n.nome, u.asc_nome, u.asc_code), 'os', u.q) order by u.q desc)
          from (select asc_code, max(asc_nome) as asc_nome, count(*) as q from base group by asc_code) u
          left join gspn_unidades_nome n on n.asc_code = u.asc_code), '[]'::jsonb),
      'sintomas', coalesce((
        select jsonb_agg(jsonb_build_object('codigo', s, 'os', q) order by q desc)
          from (select upper(sintoma) as s, count(*) as q from base
                 where coalesce(sintoma, '') <> '' group by 1 order by 2 desc limit 12) x), '[]'::jsonb)
    )
  );
end;
$$;
revoke execute on function public.triagem_perfil_modelo(text, text, text, text) from public, anon;
grant execute on function public.triagem_perfil_modelo(text, text, text, text) to authenticated;

-- 3) Perguntas de confirmação (editáveis: Supabase > Table Editor > perguntas_triagem)
--    sintoma '*' = vale para qualquer defeito da categoria
--    favorece_sim / favorece_nao = tipo de peça (igual ao "tipo" da Triagem) que sobe para 1º lugar
create table if not exists public.perguntas_triagem (
  id bigint generated always as identity primary key,
  categoria text not null,
  sintoma text not null default '*',
  ordem integer not null default 1,
  texto text not null,
  como text,
  porque text,
  icone text,                        -- som | lanterna | led | controle | relogio | cabo | teste | trinca | agua | carga | barulho | frio | porta | display
  favorece_sim text,
  favorece_nao text,
  aviso_sim text,
  aviso_nao text,
  ativo boolean not null default true,
  unique (categoria, sintoma, ordem)
);
alter table public.perguntas_triagem enable row level security;
drop policy if exists "perguntas_triagem_select" on public.perguntas_triagem;
create policy "perguntas_triagem_select" on public.perguntas_triagem for select to authenticated using (true);
revoke insert, update, delete on public.perguntas_triagem from authenticated, anon;

insert into public.perguntas_triagem (categoria, sintoma, ordem, texto, como, porque, icone, favorece_sim, favorece_nao, aviso_sim, aviso_nao) values
-- TV
('DTV','AE1',1,'A TV tem som?','Ligue a TV e aumente o volume. Mesmo com a tela preta, dá para ouvir?','Se tem som, a placa principal está funcionando: o problema fica na imagem (tela ou iluminação).','som',null,'Placa Principal',null,null),
('DTV','AE1',2,'Teste da lanterna: aparece imagem fraca?','Com a TV ligada, aponte a lanterna do celular bem perto da tela e olhe de lado.','Se aparece imagem fraca, a tela está boa e o que apagou foi a iluminação por trás (barras de LED). Isso muda a peça!','lanterna','Iluminação da Tela (LED)','Tela / Painel',null,null),
('DTV','AB8',1,'Teste da lanterna: aparece imagem fraca?','Com a TV ligada, aponte a lanterna do celular bem perto da tela.','Imagem fraca com a lanterna confirma iluminação (barras de LED) apagada.','lanterna','Iluminação da Tela (LED)',null,null,null),
('DTV','AE9',1,'A imagem continua escura com brilho no máximo e modo econômico desligado?','Menu > Imagem > Brilho no máximo; desligue o modo econômico.','Se continua escura, as barras de LED estão fracas ou queimadas.','lanterna','Iluminação da Tela (LED)',null,null,'Pode ser só configuração: ajuste o brilho e teste de novo antes de pedir peça.'),
('DTV','AA1',1,'O LED de standby (luz vermelha) acende?','Olhe embaixo da tela, no centro, com a TV na tomada.','LED apagado aponta para a fonte de energia; LED aceso e tela preta aponta para tela ou placa principal.','led','Tela / Painel','Placa de Fonte',null,null),
('DTV','AA1',2,'A TV responde ao controle (o LED pisca)?','Aperte o botão de ligar no controle e veja se a luz pisca.','Se responde, a TV recebe energia e comandos: o defeito está na imagem.','controle','Tela / Painel','Placa Principal',null,null),
('DTV','AA3',1,'Desliga sozinha depois de alguns segundos ou minutos?','Pergunte ao cliente quanto tempo fica ligada antes de desligar.','Liga e desliga em ciclo costuma ser tela (painel) ou placa principal.','relogio','Tela / Painel',null,null,null),
('DTV','AA3',2,'Continua desligando sem nada conectado (HDMI/USB)?','Desconecte todos os cabos e aparelhos e teste de novo.','Um aparelho externo com defeito pode fazer a TV reiniciar.','cabo',null,null,null,'Se parou de desligar sem os cabos, o problema é o aparelho externo: talvez nem precise de peça.'),
('DTV','AE3',1,'As linhas aparecem no Teste de imagem?','Menu > Suporte > Autodiagnóstico > Teste de imagem.','Se aparecem no teste, o defeito está na tela (painel). Se somem, suspeite da placa principal.','teste','Tela / Painel','Placa Principal',null,null),
('DTV','AE3',2,'Tem marca de pancada ou trinca na tela?','Olhe a tela desligada contra a luz, nos cantos e bordas.','Dano físico não é coberto pela garantia.','trinca',null,null,'Dano físico: normalmente fica FORA da garantia (OW). Registre fotos.',null),
('DTV','AE4',1,'As linhas aparecem no Teste de imagem?','Menu > Suporte > Autodiagnóstico > Teste de imagem.','Linhas fixas no teste indicam tela (painel); se mudam ou somem, placa principal / T-Con.','teste','Tela / Painel','Placa Principal',null,null),
('DTV','AE7',1,'As manchas são claras (brilhantes)?','Coloque uma imagem toda branca ou cinza e observe.','Manchas claras = luz de fundo / difusor; escuras = tela (painel).','lanterna','Iluminação da Tela (LED)','Tela / Painel',null,null),
('DTV','AM3',1,'A TV responde a outro controle ou ao botão da TV?','Teste outro controle Samsung ou o botão físico da TV.','Se responde, o defeito é só no controle remoto.','controle','Controle Remoto',null,null,null),
('DTV','TLA',1,'A TV encontra alguma rede Wi-Fi na lista?','Menu > Conexão > Rede > Configurações de rede.','Se não aparece nenhuma rede, o módulo Wi-Fi está com defeito.','controle',null,'Módulo Wi-Fi',null,null),
-- Celular
('HHP','T9C',1,'Carrega com outro carregador e outro cabo?','Teste com carregador e cabo originais que você sabe que funcionam.','Se carrega com outro, o defeito é no carregador do cliente, não no aparelho.','carga',null,'Placa de Carga (USB)','O problema é o carregador/cabo do cliente: talvez não precise de peça.',null),
('HHP','T9C',2,'O conector tem sujeira, umidade ou oxidação?','Olhe o conector USB-C com lanterna.','Oxidação ou dano no conector leva à troca da placa de carga (sub).','agua','Placa de Carga (USB)',null,'Umidade/oxidação: verifique a cobertura da garantia.',null),
('HHP','T12',1,'Liga conectado ao carregador?','Deixe 15 minutos no carregador e tente ligar.','Se liga no carregador, a bateria pode estar ruim.','carga','Bateria','Placa Principal',null,null),
('HHP','T21',1,'Vibra ou faz som ao ligar, mesmo com a tela apagada?','Ligue e espere o som/vibração de inicialização.','Se vibra, o aparelho funciona e o defeito está na tela.','som','Tela / Painel','Placa Principal',null,null),
('HHP','T33',1,'A tampa traseira está estufada ou descolando?','Olhe o aparelho de lado sobre a mesa.','Bateria estufada deve ser trocada (e às vezes a tampa).','trinca','Bateria',null,'Bateria estufada: risco de segurança. Não carregue o aparelho.',null),
('HHP','T71',1,'A tela tem trinca ou pancada?','Olhe a tela contra a luz.','Touch falhando com trinca = troca da tela completa.','trinca','Tela / Painel',null,'Dano físico: normalmente fica FORA da garantia (OW).',null),
-- Lava e seca
('WSM','HG3',1,'Aparece água parada no tambor no fim do ciclo?','Abra a porta depois do ciclo e veja se ficou água.','Água parada indica bomba de drenagem com defeito ou entupida.','agua','Bomba',null,null,null),
('WSM','HG3',2,'O filtro da bomba estava sujo ou com objetos?','Abra a tampinha frontal inferior e limpe o filtro.','Objetos no filtro travam a bomba; às vezes só a limpeza resolve.','agua',null,'Bomba','Limpe o filtro e teste antes de pedir a peça.',null),
('WSM','MA9',1,'O barulho é alto principalmente na centrifugação?','Rode um ciclo de centrifugação vazio.','Barulho forte na centrifugação aponta rolamento ou amortecedores.','barulho','Rolamento / Vedação',null,null,null),
('WSM','MA9',2,'Ao girar o tambor com a mão, ele está duro ou faz ruído?','Com a máquina desligada, gire o tambor devagar.','Tambor duro/ruidoso confirma rolamento com defeito.','barulho','Rolamento / Vedação','Suspensão / Amortecedor',null,null),
('WSM','HLE',1,'A máquina balança muito ou "anda" durante a centrifugação?','Observe a máquina centrifugando com carga média.','Balanço excessivo aponta amortecedores / suspensão.','barulho','Suspensão / Amortecedor',null,null,null),
('WSM','HG1',1,'A água vaza pela porta (borracha)?','Rode um ciclo curto e veja de onde sai a água.','Vazamento na porta costuma ser a borracha de vedação.','agua','Borracha de Vedação',null,null,null),
('WSM','HA1',1,'O painel acende algum LED ou display?','Ligue na tomada e aperte o botão de ligar.','Painel apagado aponta para a placa eletrônica / fonte.','display','Placa Principal',null,null,null),
('WSM','HLN',1,'A porta continua travada com a máquina desligada há 5 minutos?','Desligue, espere 5 minutos e tente abrir.','A trava libera sozinha após alguns minutos; se continuar presa, a trava está com defeito.','porta','Porta',null,null,null),
-- Geladeira
('REF','HE1',1,'O compressor (motor de trás, embaixo) funciona?','Encoste a mão no compressor: deve vibrar e esquentar.','Compressor parado aponta para compressor ou placa inversora.','frio','Placa Inversora','Sensor',null,null),
('REF','HE1',2,'O ventilador do congelador gira?','Abra o congelador e aperte o interruptor da porta: deve sair vento.','Sem vento, o frio não chega ao refrigerador: ventilador ou degelo.','frio','Ventilador',null,null,null),
('REF','HE3',1,'Tem muito gelo no fundo do congelador (atrás da tampa)?','Retire a tampa do fundo do congelador.','Acúmulo de gelo indica falha no degelo (resistência / sensor).','frio','Sensor',null,null,null),
('REF','HF6',1,'A água sai normalmente no dispenser?','Teste o dispenser de água.','Se a água sai mas não faz gelo, o defeito está no fabricador de gelo.','agua','Fabricador de Gelo',null,null,null),
-- Ar-condicionado
('ACN','HE1',1,'A unidade externa (condensadora) liga?','Ligue no modo frio e veja se o ventilador de fora gira.','Unidade externa parada aponta para placa, compressor ou alimentação.','frio','Placa Inversora','Compressor',null,null),
('ACN','HE1',2,'Tem gelo ou óleo nas conexões dos tubos?','Olhe as porcas/conexões das duas unidades.','Óleo nas conexões indica vazamento de gás (tubulação).','agua','Tubulação',null,'Vazamento de gás: confirme com o manômetro antes de pedir peça.',null),
('ACN','HLB',1,'O código de erro aparece de novo depois de desligar da tomada por 5 minutos?','Desligue o disjuntor, espere 5 minutos e ligue.','Erro que volta é defeito real; anote o código para a busca.','display','Placa Eletrônica',null,null,'Se o erro sumiu, pode ter sido oscilação de energia.')
on conflict (categoria, sintoma, ordem) do nothing;

-- 4) Triagens vinculadas a uma OS (para medir o acerto real)
create table if not exists public.triagem_registros (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.usuarios (id),
  os text,
  modelo text,
  categoria text,
  sintoma text,
  defeito text,
  respostas jsonb not null default '[]'::jsonb,
  sugestao_codigos text[] not null default '{}',
  sugestao_nome text,
  percentual numeric,
  confianca text
);
create index if not exists triagem_registros_os_idx on public.triagem_registros (os);
alter table public.triagem_registros enable row level security;
drop policy if exists "triagem_registros_select" on public.triagem_registros;
create policy "triagem_registros_select" on public.triagem_registros for select to authenticated using (true);
revoke insert, update, delete on public.triagem_registros from authenticated, anon;

-- acerto: a OS já fechou (Produto Entregue) e alguma peça sugerida foi usada?
create or replace view public.triagem_acerto with (security_invoker = on) as
select r.*,
       g.status as os_status,
       g.reparado as os_reparada,
       (select array_agg(p->>'c') from jsonb_array_elements(coalesce(g.pecas, '[]'::jsonb)) p) as pecas_usadas,
       case
         when g.os is null or not coalesce(g.entregue, false) then null
         else exists (select 1 from jsonb_array_elements(coalesce(g.pecas, '[]'::jsonb)) p
                       where (p->>'c') = any (r.sugestao_codigos))
       end as acertou
  from public.triagem_registros r
  left join public.gspn_os g on g.os = r.os;

-- Conferência (cada linha deve mostrar ok = 1)
select 'função triagem_perfil_modelo' as item, (to_regprocedure('public.triagem_perfil_modelo(text,text,text,text)') is not null)::int as ok
union all select 'tabela perguntas_triagem', (select (count(*) > 0)::int from public.perguntas_triagem)
union all select 'tabela triagem_registros', (to_regclass('public.triagem_registros') is not null)::int
union all select 'nomes das unidades', (to_regclass('public.gspn_unidades_nome') is not null)::int;
