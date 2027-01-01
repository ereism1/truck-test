-- Registro de uso e painel: quem entra, quem não entra, e o que some. Roda dentro de uma transação e desfaz tudo.
begin;
do $$
declare d uuid := gen_random_uuid(); x uuid := gen_random_uuid(); y uuid := gen_random_uuid(); s uuid; a uuid; b uuid; f uuid := gen_random_uuid(); j jsonb; ok boolean;
begin
  insert into auth.users (id, email) values (d, 'dona@t.ex'), (x, 'xis@t.ex'), (y, 'ypsilon@t.ex');
  insert into privado.perfis (id, usuario) values (d, 'DonaT'), (x, 'XisT'), (y, 'YpsT'); insert into privado.admins (id) values (d);
  -- presença: abre, renova, não mistura dono, guarda ip
  a := public.sv_presenca(x, null, '203.0.113.9', '{"pais":"BR","fuso":"America/Sao_Paulo","aparelho":"Celular","sistema":"Android"}', false);
  assert a is not null; assert public.sv_presenca(x, a, '203.0.113.10', '{}', false) = a, 'mesma sessão'; assert public.sv_presenca(y, a, '203.0.113.9', '{}', false) <> a, 'sessão dos outros não vale';
  assert (select count(*) from privado.acessos_ip where acesso = a) = 2; perform public.sv_presenca(x, a, 'lixo', '{}', false);
  update privado.acessos set visto = now() - interval '11 minutes' where id = a; b := public.sv_presenca(x, a, null, '{}', false); assert b <> a, 'parada vira sessão nova';
  assert public.sv_presenca(gen_random_uuid(), null, null, '{}', false) is null;
  -- partida: começo, abandono e fim
  insert into privado.salas (codigo, modo, publica, dono) values ('TTTT1', 2, true, x) returning id into s; insert into privado.lugares (sala, assento, jogador) values (s, 0, x), (s, 1, y);
  assert public.sv_abre(s, '{"s":{"pts":[0,0],"vencedor":null},"gente":[{},{}]}', 2, '[]');
  assert (select robos = 0 and como = 'andando' from privado.partidas_feitas where id = s);
  assert public.sv_grava(s, 1, '{"s":{"pts":[3,7],"vencedor":1,"resumo":[{"motivo":"wo"}]},"gente":[{"saiu":true},{}]}', '[]', null, array[x, y], true);
  assert (select como = 'wo' and venc = 1 and pts = array[3, 7] and fim is not null from privado.partidas_feitas where id = s), 'fim anotado';
  assert (select abandonou from privado.partidas_quem where partida = s and jogador = x) and not (select abandonou from privado.partidas_quem where partida = s and jogador = y);
  -- contagem e erro somam
  for i in 1..3 loop perform public.sv_conta('{"tipo":"computador","rival":"nico","modo":2,"pais":"BR","n":1,"terminadas":1,"segundos":300}'); perform public.sv_erro('{"mensagem":"deu ruim","lugar":"jogo.js:1"}'); end loop;
  assert (select n = 3 and segundos = 900 from privado.contagem where rival = 'nico' and pais = 'BR' and aparelho = '' and dia = (now() at time zone 'America/Sao_Paulo')::date); assert (select n from privado.erros where mensagem = 'deu ruim') = 3;
  -- painel: quem não é da casa, quem não passou o código e quem trouxe outro autenticador ficam de fora
  for i in 1..4 loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', case when i = 1 then x else d end, 'aal', case when i = 2 then 'aal1' else 'aal2' end)::text, true);
    if i = 4 then insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values (f, d, 'totp', 'verified', now(), now()); perform public.painel_resumo(7); delete from auth.mfa_factors where id = f; insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values (gen_random_uuid(), d, 'totp', 'verified', now(), now()); end if;
    ok := false; begin perform public.painel_resumo(7); exception when raise_exception then ok := true; end; assert ok, 'painel abriu pra quem não devia: ' || i;
  end loop;
  update privado.admins set fator = null where id = d;
  j := public.painel_resumo(7); assert (j ->> 'online')::int >= 1 and (j -> 'computador' ->> 'n')::int >= 3 and jsonb_array_length(j -> 'dias') = 7;
  assert jsonb_array_length(public.painel_jogadores('xist', 0)) = 1; j := public.painel_jogador(x); assert jsonb_array_length(j -> 'acessos') = 2 and j -> 'partidas' -> 0 -> 'outros' -> 0 ->> 'usuario' = 'YpsT', 'adversário aparece';
  j := public.painel_ips(x); assert jsonb_array_length(j) = 2 and (select count(*) from jsonb_array_elements(j) e where (e ->> 'outras_contas')::int = 1) = 1; assert jsonb_array_length(public.painel_erros()) >= 1;
  assert (select count(*) from privado.painel_visitas where quem = d and o_que = 'ips' and alvo = x) = 1, 'consulta de ip anotada';
  -- validade e conta apagada
  update privado.acessos_ip set quando = now() - interval '7 months' where acesso = a; perform privado.esquece(); assert not exists (select 1 from privado.acessos_ip where acesso = a) and exists (select 1 from privado.acessos where id = a);
  delete from auth.users where id = x; assert not exists (select 1 from privado.acessos where jogador = x) and not exists (select 1 from privado.partidas_quem where jogador = x);
  assert not has_function_privilege('authenticated', 'public.sv_presenca(uuid,uuid,text,jsonb,boolean)', 'execute') and not has_function_privilege('anon', 'public.painel_ips(uuid)', 'execute') and not has_schema_privilege('anon', 'privado', 'usage');
  raise notice 'registros ok';
end $$;
rollback;
