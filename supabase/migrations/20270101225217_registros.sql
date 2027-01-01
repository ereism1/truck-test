-- Registro de uso, pra segurança e manutenção. O que entra aqui está escrito em privacidade.html: mudou um, muda o outro.
-- Com conta: cada acesso e cada partida online. Sem conta: só soma, nunca uma linha por pessoa.

create table privado.acessos (
  id uuid primary key default gen_random_uuid(),
  jogador uuid not null references privado.perfis(id) on delete cascade,
  inicio timestamptz not null default now(), visto timestamptz not null default now(), saiu boolean not null default false,
  pais text not null default '', fuso text not null default '', aparelho text not null default '', sistema text not null default '', navegador text not null default '', onde text not null default '', versao text not null default ''
);
create index acessos_jogador on privado.acessos (jogador, visto desc);
create index acessos_inicio on privado.acessos (inicio);

create table privado.acessos_ip (          -- trancada: só sai pelo painel, e cada consulta fica anotada
  acesso uuid not null references privado.acessos(id) on delete cascade, ip inet not null, quando timestamptz not null default now(),
  primary key (acesso, ip)
);
create index acessos_ip_quando on privado.acessos_ip (quando);

create table privado.partidas_feitas (     -- sobra depois que a sala some
  id uuid primary key, modo smallint not null, rapida boolean not null, robos smallint not null,
  inicio timestamptz not null default now(), fim timestamptz, pts int[], venc smallint, como text not null default 'andando' check (como in ('andando', 'fim', 'wo', 'parada'))
);
create index partidas_feitas_inicio on privado.partidas_feitas (inicio);
create table privado.partidas_quem (
  partida uuid not null references privado.partidas_feitas(id) on delete cascade, jogador uuid not null references privado.perfis(id) on delete cascade,
  assento smallint not null, abandonou boolean not null default false, primary key (partida, jogador)
);
create index partidas_quem_jogador on privado.partidas_quem (jogador);

create table privado.contagem (            -- contra o computador: só soma por dia
  dia date not null, tipo text not null check (tipo in ('abertura', 'computador')), rival text not null default '', modo smallint not null default 0,
  pais text not null default '', aparelho text not null default '', sistema text not null default '', navegador text not null default '', onde text not null default '', versao text not null default '',
  n int not null default 0, terminadas int not null default 0, segundos bigint not null default 0,
  primary key (dia, tipo, rival, modo, pais, aparelho, sistema, navegador, onde, versao)
);

create table privado.erros (
  assinatura text primary key, mensagem text not null, lugar text not null default '', onde text not null default '', versao text not null default '', sistema text not null default '', navegador text not null default '',
  n int not null default 1, primeira timestamptz not null default now(), ultima timestamptz not null default now()
);

create table privado.admins (id uuid primary key references auth.users(id) on delete cascade, fator uuid);      -- quem entra no painel e com qual autenticador
create table privado.painel_visitas (id bigint generated always as identity primary key, quem uuid, o_que text not null, alvo uuid, quando timestamptz not null default now());

alter table privado.acessos enable row level security; alter table privado.acessos_ip enable row level security; alter table privado.partidas_feitas enable row level security; alter table privado.partidas_quem enable row level security;
alter table privado.contagem enable row level security; alter table privado.erros enable row level security; alter table privado.admins enable row level security; alter table privado.painel_visitas enable row level security;
revoke all on all tables in schema privado from public, anon, authenticated;

-- ---------- entrada de dados (só o servidor chama) ----------
create function public.sv_presenca(p_quem uuid, p_acesso uuid, p_ip text, p_d jsonb, p_fim boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare i uuid;
begin
  if not exists (select 1 from privado.perfis where id = p_quem) then return null; end if;
  update privado.acessos set visto = now(), saiu = p_fim where id = p_acesso and jogador = p_quem and visto > now() - interval '10 minutes' returning id into i;
  if i is null then
    if p_fim then return null; end if;
    if (select count(*) from privado.acessos where jogador = p_quem and inicio > now() - interval '1 day') >= 100 then return null; end if;
    insert into privado.acessos (jogador, pais, fuso, aparelho, sistema, navegador, onde, versao)
      values (p_quem, left(coalesce(p_d ->> 'pais', ''), 2), left(coalesce(p_d ->> 'fuso', ''), 40), left(coalesce(p_d ->> 'aparelho', ''), 20), left(coalesce(p_d ->> 'sistema', ''), 20), left(coalesce(p_d ->> 'navegador', ''), 20), left(coalesce(p_d ->> 'onde', ''), 10), left(coalesce(p_d ->> 'versao', ''), 12)) returning id into i;
  end if;
  if p_ip is not null then
    begin insert into privado.acessos_ip (acesso, ip) values (i, p_ip::inet) on conflict do nothing; exception when invalid_text_representation then null; end;
  end if;
  return i;
end $$;

create function public.sv_conta(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; cheio boolean;
begin
  cheio := (select count(*) from privado.contagem where dia = hoje) >= 3000;      -- alguém inventando dado não enche o banco
  insert into privado.contagem as c (dia, tipo, rival, modo, pais, aparelho, sistema, navegador, onde, versao, n, terminadas, segundos)
    values (hoje, p ->> 'tipo', coalesce(p ->> 'rival', ''), coalesce((p ->> 'modo')::int, 0), case when cheio then '' else coalesce(p ->> 'pais', '') end, case when cheio then '' else coalesce(p ->> 'aparelho', '') end, case when cheio then '' else coalesce(p ->> 'sistema', '') end,
      case when cheio then '' else coalesce(p ->> 'navegador', '') end, case when cheio then '' else coalesce(p ->> 'onde', '') end, case when cheio then '' else coalesce(p ->> 'versao', '') end,
      coalesce((p ->> 'n')::int, 0), coalesce((p ->> 'terminadas')::int, 0), least(greatest(coalesce((p ->> 'segundos')::int, 0), 0), 14400))
  on conflict (dia, tipo, rival, modo, pais, aparelho, sistema, navegador, onde, versao) do update set n = c.n + excluded.n, terminadas = c.terminadas + excluded.terminadas, segundos = c.segundos + excluded.segundos;
end $$;

create function public.sv_erro(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare a text := md5(concat_ws('|', p ->> 'mensagem', p ->> 'lugar', p ->> 'versao'));
begin
  update privado.erros set n = n + 1, ultima = now() where assinatura = a; if found then return; end if;
  if (select count(*) from privado.erros where primeira > now() - interval '1 day') >= 200 then return; end if;
  insert into privado.erros (assinatura, mensagem, lugar, onde, versao, sistema, navegador) values (a, left(p ->> 'mensagem', 300), left(coalesce(p ->> 'lugar', ''), 80), left(coalesce(p ->> 'onde', ''), 10), left(coalesce(p ->> 'versao', ''), 12), left(coalesce(p ->> 'sistema', ''), 20), left(coalesce(p ->> 'navegador', ''), 20)) on conflict do nothing;
end $$;

-- ---------- partidas: anotadas por gatilho, sem encostar na regra do jogo. Se falhar, a partida segue ----------
create function privado.anota_comeco() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    insert into privado.partidas_feitas (id, modo, rapida, robos) select s.id, s.modo, s.publica, s.modo - (select count(*) from privado.lugares where sala = s.id and not saiu) from privado.salas s where s.id = new.sala on conflict do nothing;
    insert into privado.partidas_quem (partida, jogador, assento) select l.sala, l.jogador, l.assento from privado.lugares l where l.sala = new.sala and not l.saiu on conflict do nothing;
  exception when others then raise warning 'anota_comeco: %', sqlerrm; end;
  return null;
end $$;
create trigger anota_comeco after insert on privado.partidas for each row execute function privado.anota_comeco();

create function privado.anota_fim() returns trigger language plpgsql security definer set search_path = '' as $$
declare e jsonb; w int;
begin
  begin
    select estado into e from privado.partidas where sala = new.id; w := (e -> 's' ->> 'vencedor')::int;
    update privado.partidas_feitas set fim = case when w is null then old.mexida else now() end, venc = w, pts = array[(e -> 's' -> 'pts' ->> 0)::int, (e -> 's' -> 'pts' ->> 1)::int],
      como = case when w is null then 'parada' when e -> 's' -> 'resumo' -> 0 ->> 'motivo' = 'wo' then 'wo' else 'fim' end where id = new.id and como = 'andando';
    update privado.partidas_quem q set abandonou = true where q.partida = new.id and coalesce((e -> 'gente' -> q.assento::int ->> 'saiu')::boolean, false);
  exception when others then raise warning 'anota_fim: %', sqlerrm; end;
  return null;
end $$;
create trigger anota_fim after update of situacao on privado.salas for each row when (old.situacao = 'jogo' and new.situacao = 'fim') execute function privado.anota_fim();

create function privado.anota_saida() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin update privado.partidas_quem set abandonou = true where partida = new.sala and jogador = new.jogador and exists (select 1 from privado.salas where id = new.sala and situacao = 'jogo');
  exception when others then raise warning 'anota_saida: %', sqlerrm; end;
  return null;
end $$;
create trigger anota_saida after update of saiu on privado.lugares for each row when (new.saiu and not old.saiu) execute function privado.anota_saida();

-- ---------- prazo de validade: roda todo dia ----------
create function privado.esquece() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.faxina();
  delete from privado.acessos_ip where quando < now() - interval '6 months';
  delete from privado.acessos where visto < now() - interval '12 months';
  delete from privado.partidas_feitas where inicio < now() - interval '12 months';
  delete from privado.erros where ultima < now() - interval '3 months';
  delete from privado.painel_visitas where quando < now() - interval '12 months';
end $$;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('esquece', '17 6 * * *', 'select privado.esquece()');
  end if;
end $$;

-- ---------- painel: precisa ser da casa E ter passado o código do autenticador, sempre o mesmo autenticador ----------
create function privado.da_casa(p_o_que text, p_alvo uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); a privado.admins; f uuid;
begin
  select * into a from privado.admins where id = u;
  if a.id is null then perform privado.erro('essa conta não abre o painel'); end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then perform privado.erro('falta o código do autenticador'); end if;
  if a.fator is null then
    select id into f from auth.mfa_factors where user_id = u and status = 'verified' order by created_at limit 1;
    update privado.admins set fator = f where id = u and fator is null; a.fator := f;
  end if;
  if not exists (select 1 from auth.mfa_factors where id = a.fator and user_id = u and status = 'verified') then perform privado.erro('esse não é o autenticador cadastrado'); end if;
  insert into privado.painel_visitas (quem, o_que, alvo) values (u, p_o_que, p_alvo);
end $$;

create function public.painel_resumo(p_dias int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d int := least(greatest(coalesce(p_dias, 30), 1), 365); hoje date := (now() at time zone 'America/Sao_Paulo')::date; de date; t0 timestamptz;
begin
  perform privado.da_casa('resumo'); de := hoje - d + 1; t0 := de::timestamp at time zone 'America/Sao_Paulo';
  return jsonb_build_object(
    'agora', (select count(distinct jogador) from privado.acessos where visto > now() - interval '3 minutes' and not saiu),
    'contas', (select count(*) from privado.perfis), 'novas', (select count(*) from privado.perfis where criado >= t0),
    'ativos', (select count(distinct jogador) from privado.acessos where inicio >= t0), 'acessos', (select count(*) from privado.acessos where inicio >= t0),
    'media', (select coalesce(round(avg(extract(epoch from visto - inicio))), 0) from privado.acessos where inicio >= t0),
    'online', (select count(*) from privado.partidas_feitas where inicio >= t0), 'abandonadas', (select count(distinct q.partida) from privado.partidas_quem q join privado.partidas_feitas p on p.id = q.partida where p.inicio >= t0 and q.abandonou),
    'aberturas', (select coalesce(sum(n), 0) from privado.contagem where dia >= de and tipo = 'abertura'),
    'computador', (select jsonb_build_object('n', coalesce(sum(n), 0), 'terminadas', coalesce(sum(terminadas), 0), 'segundos', coalesce(sum(segundos), 0)) from privado.contagem where dia >= de and tipo = 'computador'),
    'erros', (select count(*) from privado.erros where ultima >= t0),
    'dias', (select jsonb_agg(jsonb_build_object('dia', g.dia, 'online', (select count(*) from privado.partidas_feitas p where (p.inicio at time zone 'America/Sao_Paulo')::date = g.dia), 'computador', (select coalesce(sum(c.n), 0) from privado.contagem c where c.dia = g.dia and c.tipo = 'computador')) order by g.dia) from (select generate_series(de, hoje, interval '1 day')::date dia) g),
    'quebra', (select jsonb_object_agg(x.k, x.l) from (select y.k, jsonb_agg(jsonb_build_object('nome', y.v, 'n', y.n) order by y.n desc) l from (
        select z.k, z.v, sum(z.n) n, row_number() over (partition by z.k order by sum(z.n) desc) r from (
          select 'pais' k, pais v, n from privado.contagem where dia >= de and tipo = 'abertura' union all select 'aparelho', aparelho, n from privado.contagem where dia >= de and tipo = 'abertura'
          union all select 'sistema', sistema, n from privado.contagem where dia >= de and tipo = 'abertura' union all select 'navegador', navegador, n from privado.contagem where dia >= de and tipo = 'abertura'
          union all select 'onde', onde, n from privado.contagem where dia >= de and tipo = 'abertura' union all select 'rival', rival, n from privado.contagem where dia >= de and tipo = 'computador'
          union all select 'modo', modo::text, n from privado.contagem where dia >= de and tipo = 'computador' union all select 'versao', versao, n from privado.contagem where dia >= de and tipo = 'abertura') z group by 1, 2) y where y.r <= 8 group by y.k) x));
end $$;

create function public.painel_jogadores(p_busca text, p_pula int) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform privado.da_casa('jogadores');
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.visto desc nulls last, x.criado desc), '[]') from (
    select p.id, p.usuario, p.criado, a.visto, a.pais, a.fuso, a.aparelho, a.sistema, a.navegador, (a.visto > now() - interval '3 minutes' and not a.saiu) agora,
      (select count(*) from privado.acessos where jogador = p.id) acessos, (select coalesce(sum(extract(epoch from visto - inicio)), 0)::int from privado.acessos where jogador = p.id) segundos,
      (select count(*) from privado.partidas_quem where jogador = p.id) partidas, (select count(*) from privado.partidas_quem where jogador = p.id and abandonou) abandonos
    from privado.perfis p left join lateral (select * from privado.acessos where jogador = p.id order by visto desc limit 1) a on true
    where position(lower(trim(coalesce(p_busca, ''))) in lower(p.usuario)) > 0 order by a.visto desc nulls last, p.criado desc limit 50 offset greatest(coalesce(p_pula, 0), 0)) x);
end $$;

create function public.painel_jogador(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform privado.da_casa('jogador', p_id);
  return (select jsonb_build_object('id', p.id, 'usuario', p.usuario, 'criado', p.criado, 'pontos', p.pontos,
    'acessos', coalesce((select jsonb_agg(to_jsonb(a) - 'jogador' order by a.inicio desc) from (select * from privado.acessos where jogador = p.id order by inicio desc limit 50) a), '[]'),
    'partidas', coalesce((select jsonb_agg(to_jsonb(m) order by m.inicio desc) from (select f.*, q.assento, q.abandonou, (select jsonb_agg(jsonb_build_object('usuario', o.usuario, 'assento', r.assento, 'abandonou', r.abandonou) order by r.assento) from privado.partidas_quem r join privado.perfis o on o.id = r.jogador where r.partida = f.id and r.jogador <> p.id) outros
      from privado.partidas_quem q join privado.partidas_feitas f on f.id = q.partida where q.jogador = p.id order by f.inicio desc limit 50) m), '[]')) from privado.perfis p where p.id = p_id);
end $$;

create function public.painel_ips(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform privado.da_casa('ips', p_id);
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.ultimo desc), '[]') from (select host(i.ip) ip, count(*) acessos, min(i.quando) primeiro, max(a.visto) ultimo,
    (select count(distinct b.jogador) from privado.acessos_ip j join privado.acessos b on b.id = j.acesso where j.ip = i.ip and b.jogador <> p_id) outras_contas
    from privado.acessos_ip i join privado.acessos a on a.id = i.acesso where a.jogador = p_id group by i.ip order by 4 desc limit 50) x);
end $$;

create function public.painel_erros() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform privado.da_casa('erros');
  return (select coalesce(jsonb_agg(to_jsonb(e) - 'assinatura' order by e.ultima desc), '[]') from (select * from privado.erros order by ultima desc limit 100) e);
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.sv_presenca(uuid, uuid, text, jsonb, boolean), public.sv_conta(jsonb), public.sv_erro(jsonb), public.painel_resumo(int), public.painel_jogadores(text, int), public.painel_jogador(uuid), public.painel_ips(uuid), public.painel_erros() from public, anon, authenticated;
grant execute on function public.sv_presenca(uuid, uuid, text, jsonb, boolean), public.sv_conta(jsonb), public.sv_erro(jsonb) to service_role;
grant execute on function public.painel_resumo(int), public.painel_jogadores(text, int), public.painel_jogador(uuid), public.painel_ips(uuid), public.painel_erros() to authenticated;
