-- Truco Gaudério online. Todas as tabelas ficam no esquema "privado", que a internet não enxerga.
-- O jogo fala com o banco só pelas funções de "public" abaixo; as que começam com sv_ são só do servidor.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create table privado.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  usuario text not null check (usuario ~ '^[A-Za-z0-9_]{3,16}$'),
  foto bigint,                         -- versão da foto; nulo = sem foto
  pontos int not null default 1000,    -- ranking
  criado timestamptz not null default now()
);
create unique index perfis_usuario on privado.perfis (lower(usuario));
create index perfis_pontos on privado.perfis (pontos desc);

create table privado.numeros (           -- estatísticas por tamanho de mesa
  id uuid not null references privado.perfis(id) on delete cascade,
  modo smallint not null check (modo in (2, 4, 6)),
  jogos int not null default 0, vitorias int not null default 0, derrotas int not null default 0, abandonos int not null default 0,
  tentos_feitos int not null default 0, tentos_tomados int not null default 0, envidos int not null default 0, flores int not null default 0,
  sequencia int not null default 0, melhor int not null default 0,
  ranqueadas int not null default 0,
  primary key (id, modo)
);

create table privado.salas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  modo smallint not null check (modo in (2, 4, 6)),
  flor boolean not null default true, testa boolean not null default true,
  publica boolean not null default false,
  dono uuid references privado.perfis(id) on delete set null,
  situacao text not null default 'espera' check (situacao in ('espera', 'jogo', 'fim')),
  criada timestamptz not null default now(), mexida timestamptz not null default now()
);
create index salas_busca on privado.salas (situacao, publica, modo, criada);

create table privado.lugares (
  sala uuid not null references privado.salas(id) on delete cascade,
  assento smallint not null check (assento between 0 and 5),
  jogador uuid not null references privado.perfis(id) on delete cascade,
  saiu boolean not null default false,
  visto timestamptz not null default now(),
  primary key (sala, assento)
);
create unique index lugares_um_por_vez on privado.lugares (jogador) where not saiu;

create table privado.partidas (          -- as cartas de todo mundo moram aqui: ninguém lê, só o servidor
  sala uuid primary key references privado.salas(id) on delete cascade,
  versao bigint not null default 1, estado jsonb not null, mexida timestamptz not null default now()
);

create table privado.recados (
  id bigint generated always as identity primary key,
  sala uuid not null references privado.salas(id) on delete cascade,
  autor uuid not null references privado.perfis(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 80), quando timestamptz not null default now()
);
create index recados_autor on privado.recados (autor, quando desc);

create table privado.bloqueios (
  quem uuid not null references privado.perfis(id) on delete cascade, alvo uuid not null references privado.perfis(id) on delete cascade,
  primary key (quem, alvo), check (quem <> alvo)
);
create table privado.denuncias (
  id bigint generated always as identity primary key,
  quem uuid references privado.perfis(id) on delete set null, alvo uuid references privado.perfis(id) on delete set null,
  usuario_alvo text not null, motivo text not null, texto text, prova jsonb, quando timestamptz not null default now(), resolvida boolean not null default false
);

alter table privado.perfis enable row level security; alter table privado.numeros enable row level security; alter table privado.salas enable row level security;
alter table privado.lugares enable row level security; alter table privado.partidas enable row level security; alter table privado.recados enable row level security;
alter table privado.bloqueios enable row level security; alter table privado.denuncias enable row level security;

-- ---------- miudezas ----------
create function privado.eu() returns uuid language plpgsql stable set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'precisa entrar' using errcode = 'P0001'; end if;
  return u;
end $$;
create function privado.erro(t text) returns void language plpgsql set search_path = '' as $$ begin raise exception '%', t using errcode = 'P0001'; end $$;

create function privado.resumo(p privado.perfis) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'usuario', p.usuario, 'foto', p.foto, 'pontos', p.pontos)
$$;

create function privado.sala_json(p_sala uuid) returns jsonb language sql set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'codigo', s.codigo, 'modo', s.modo, 'flor', s.flor, 'testa', s.testa, 'publica', s.publica, 'dono', s.dono, 'situacao', s.situacao,
    'espera', extract(epoch from now() - s.criada)::int,
    'lugares', coalesce((select jsonb_agg(privado.resumo(p) || jsonb_build_object('assento', l.assento) order by l.assento) from privado.lugares l join privado.perfis p on p.id = l.jogador where l.sala = s.id and not l.saiu), '[]'))
  from privado.salas s where s.id = p_sala
$$;

-- avisa cada pessoa no canal particular dela
create function privado.avisa(p_sala uuid) returns void language plpgsql set search_path = '' as $$
declare r record; j jsonb := privado.sala_json(p_sala);
begin
  for r in select jogador from privado.lugares where sala = p_sala and not saiu loop
    perform realtime.send(j, 'sala', 'jogador:' || r.jogador, true);
  end loop;
end $$;

create function privado.manda(p_envios jsonb) returns void language plpgsql set search_path = '' as $$
declare e jsonb;
begin
  for e in select * from jsonb_array_elements(coalesce(p_envios, '[]')) loop
    perform realtime.send(e -> 'corpo', e ->> 'evento', 'jogador:' || (e ->> 'para'), true);
  end loop;
end $$;

-- tira de cena sala parada, gente que fechou o jogo sem sair e recado velho
create function privado.faxina() returns void language plpgsql set search_path = '' as $$
begin
  delete from privado.lugares l using privado.salas s where s.id = l.sala and s.situacao = 'espera' and l.visto < now() - interval '60 seconds';
  delete from privado.salas s where s.situacao = 'espera' and not exists (select 1 from privado.lugares l where l.sala = s.id);
  update privado.salas s set situacao = 'fim' where s.situacao = 'jogo' and s.mexida < now() - interval '30 minutes';
  update privado.lugares l set saiu = true from privado.salas s where s.id = l.sala and s.situacao = 'fim' and not l.saiu and s.mexida < now() - interval '30 minutes';
  delete from privado.salas s where s.situacao = 'fim' and s.mexida < now() - interval '7 days';
end $$;

-- ---------- perfil ----------
create function public.meu_perfil() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu();
begin
  return (select privado.resumo(p) || jsonb_build_object(
    'numeros', coalesce((select jsonb_agg(to_jsonb(n) - 'id' order by n.modo) from privado.numeros n where n.id = u), '[]'),
    'bloqueados', coalesce((select jsonb_agg(jsonb_build_object('id', b.alvo, 'usuario', q.usuario)) from privado.bloqueios b join privado.perfis q on q.id = b.alvo where b.quem = u), '[]'),
    'sala', (select privado.sala_json(l.sala) from privado.lugares l where l.jogador = u and not l.saiu))
    from privado.perfis p where p.id = u);
end $$;

create function public.salva_usuario(p_usuario text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu();
begin
  p_usuario := trim(p_usuario);
  if p_usuario !~ '^[A-Za-z0-9_]{3,16}$' then perform privado.erro('usa de 3 a 16 letras, números ou _'); end if;
  if lower(p_usuario) ~ '(admin|moderador|suporte|oficial|macaco|viad|hitler|nazi)' then perform privado.erro('esse nome não dá'); end if;
  begin
    insert into privado.perfis (id, usuario) values (u, p_usuario) on conflict (id) do update set usuario = excluded.usuario;
  exception when unique_violation then perform privado.erro('esse nome já tem dono');
  end;
  return public.meu_perfil();
end $$;

create function public.marca_foto(p_tem boolean) returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu(); f bigint;
begin
  update privado.perfis set foto = case when p_tem then extract(epoch from clock_timestamp())::bigint end where id = u returning foto into f;
  return f;
end $$;

create function public.ver_perfil(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu();
begin
  return (select privado.resumo(p) || jsonb_build_object('numeros', coalesce((select jsonb_agg(to_jsonb(n) - 'id' order by n.modo) from privado.numeros n where n.id = p.id), '[]'),
    'bloqueado', exists (select 1 from privado.bloqueios b where b.quem = u and b.alvo = p.id)) from privado.perfis p where p.id = p_id);
end $$;

create function public.ranking() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu();
begin
  return (with j as (select p.*, rank() over (order by p.pontos desc) as lugar from privado.perfis p where exists (select 1 from privado.numeros n where n.id = p.id and n.ranqueadas > 0))
    select jsonb_build_object('lista', coalesce((select jsonb_agg(privado.resumo(p) || jsonb_build_object('lugar', j.lugar) order by j.lugar, j.usuario) from (select * from j order by lugar, usuario limit 50) j join privado.perfis p on p.id = j.id), '[]'),
      'eu', (select lugar from j where id = u)));
end $$;

create function public.bloqueia(p_id uuid, p_sim boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu();
begin
  if p_sim then insert into privado.bloqueios (quem, alvo) select u, p.id from privado.perfis p where p.id = p_id and p_id <> u on conflict do nothing;
  else delete from privado.bloqueios where quem = u and alvo = p_id; end if;
end $$;

create function public.denuncia(p_id uuid, p_motivo text, p_texto text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu(); n text;
begin
  select usuario into n from privado.perfis where id = p_id;
  if n is null or p_id = u then perform privado.erro('jogador não encontrado'); end if;
  if p_motivo not in ('ofensa', 'racismo', 'nome', 'foto', 'trapaça', 'outro') then perform privado.erro('escolhe um motivo'); end if;
  if (select count(*) from privado.denuncias where quem = u and quando > now() - interval '1 day') >= 20 then perform privado.erro('muitas denúncias hoje'); end if;
  insert into privado.denuncias (quem, alvo, usuario_alvo, motivo, texto, prova) values (u, p_id, n, p_motivo, left(p_texto, 500),
    (select jsonb_agg(jsonb_build_object('quando', r.quando, 'texto', r.texto) order by r.quando) from (select * from privado.recados where autor = p_id order by quando desc limit 30) r));
end $$;

-- ---------- salas ----------
create function privado.livra(u uuid) returns void language plpgsql set search_path = '' as $$
declare l record;
begin
  select l2.*, s.situacao into l from privado.lugares l2 join privado.salas s on s.id = l2.sala where l2.jogador = u and not l2.saiu for update of s;
  if not found then return; end if;
  if l.situacao = 'jogo' then perform privado.erro('tu tá numa partida: volta ou abandona ela antes'); end if;
  if l.situacao = 'fim' then update privado.lugares set saiu = true where sala = l.sala and jogador = u; return; end if;
  delete from privado.lugares where sala = l.sala and jogador = u;
  if exists (select 1 from privado.lugares where sala = l.sala) then
    update privado.salas set mexida = now(), dono = (select jogador from privado.lugares where sala = l.sala order by assento limit 1) where id = l.sala and dono is not distinct from u;
    perform privado.avisa(l.sala);
  else delete from privado.salas where id = l.sala; end if;
end $$;

create function privado.cria(u uuid, p_modo int, p_flor boolean, p_testa boolean, p_publica boolean) returns uuid language plpgsql set search_path = '' as $$
declare c text; i uuid;
begin
  if p_modo not in (2, 4, 6) then perform privado.erro('mesa de 2, 4 ou 6'); end if;
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 5));
    insert into privado.salas (codigo, modo, flor, testa, publica, dono) values (c, p_modo, p_flor, p_testa, p_publica, u) on conflict (codigo) do nothing returning id into i;
    exit when i is not null;
  end loop;
  insert into privado.lugares (sala, assento, jogador) values (i, 0, u);
  return i;
end $$;

create function privado.senta(u uuid, p_sala uuid) returns boolean language plpgsql set search_path = '' as $$
declare s privado.salas; a int;
begin
  select * into s from privado.salas where id = p_sala for update;
  if s.id is null or s.situacao <> 'espera' then return false; end if;
  select g into a from generate_series(0, s.modo - 1) g where not exists (select 1 from privado.lugares l where l.sala = s.id and l.assento = g) order by g limit 1;
  if a is null then return false; end if;
  insert into privado.lugares (sala, assento, jogador) values (s.id, a, u);
  update privado.salas set mexida = now() where id = s.id;
  perform privado.avisa(s.id);
  return true;
end $$;

create function privado.com_perfil() returns uuid language plpgsql stable set search_path = '' as $$
declare u uuid := privado.eu();
begin
  if not exists (select 1 from privado.perfis where id = u) then perform privado.erro('escolhe um nome de usuário primeiro'); end if;
  return u;
end $$;

create function public.criar_sala(p_modo int, p_flor boolean, p_testa boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.com_perfil();
begin
  perform privado.faxina(); perform privado.livra(u);
  return privado.sala_json(privado.cria(u, p_modo, p_flor, p_testa, false));
end $$;

create function public.entrar_sala(p_codigo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.com_perfil(); s uuid;
begin
  perform privado.faxina();
  select id into s from privado.salas where codigo = upper(trim(p_codigo)) and situacao = 'espera';
  if s is null then perform privado.erro('não achei essa sala'); end if;
  if exists (select 1 from privado.lugares where sala = s and jogador = u) then return privado.sala_json(s); end if;
  if exists (select 1 from privado.lugares l join privado.bloqueios b on (b.quem = u and b.alvo = l.jogador) or (b.quem = l.jogador and b.alvo = u) where l.sala = s) then perform privado.erro('não achei essa sala'); end if;
  perform privado.livra(u);
  if not privado.senta(u, s) then perform privado.erro('a sala encheu'); end if;
  return privado.sala_json(s);
end $$;

create function public.partida_rapida(p_modo int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.com_perfil(); s uuid;
begin
  perform privado.faxina(); perform privado.livra(u);
  perform pg_advisory_xact_lock(hashtext('rapida'), p_modo);      -- um de cada vez na fila, pra ninguém abrir sala repetida
  for s in select x.id from privado.salas x where x.situacao = 'espera' and x.publica and x.modo = p_modo
      and not exists (select 1 from privado.lugares l join privado.bloqueios b on (b.quem = u and b.alvo = l.jogador) or (b.quem = l.jogador and b.alvo = u) where l.sala = x.id)
      order by x.criada limit 10 loop
    if privado.senta(u, s) then return privado.sala_json(s); end if;
  end loop;
  return privado.sala_json(privado.cria(u, p_modo, true, true, true));
end $$;

create function public.sentar(p_assento int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu(); s privado.salas;
begin
  select x.* into s from privado.salas x join privado.lugares l on l.sala = x.id where l.jogador = u and not l.saiu for update of x;
  if s.id is null or s.situacao <> 'espera' or s.publica or p_assento not between 0 and s.modo - 1 then perform privado.erro('não dá pra trocar agora'); end if;
  if exists (select 1 from privado.lugares where sala = s.id and assento = p_assento) then perform privado.erro('lugar ocupado'); end if;
  update privado.lugares set assento = p_assento where sala = s.id and jogador = u;
  perform privado.avisa(s.id);
  return privado.sala_json(s.id);
end $$;

create function public.minha_sala() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.eu(); s uuid;
begin
  update privado.lugares set visto = now() where jogador = u and not saiu returning sala into s;
  if s is null then return null; end if;
  return privado.sala_json(s);
end $$;

create function public.sair_sala() returns void language plpgsql security definer set search_path = '' as $$ begin perform privado.livra(privado.eu()); end $$;

-- ---------- só do servidor ----------
create function public.sv_sala(p_quem uuid) returns jsonb language sql security definer set search_path = '' as $$
  select privado.sala_json(l.sala) from privado.lugares l where l.jogador = p_quem and not l.saiu
$$;

create function public.sv_abre(p_sala uuid, p_estado jsonb, p_gente int, p_envios jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
declare s privado.salas;
begin
  select * into s from privado.salas where id = p_sala for update;
  if s.situacao is distinct from 'espera' or (select count(*) from privado.lugares where sala = p_sala and not saiu) <> p_gente then return false; end if;
  insert into privado.partidas (sala, estado) values (p_sala, p_estado);
  update privado.salas set situacao = 'jogo', mexida = now() where id = p_sala;
  perform privado.avisa(p_sala); perform privado.manda(p_envios);
  return true;
end $$;

create function public.sv_partida(p_quem uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('sala', m.sala, 'versao', m.versao, 'estado', m.estado, 'situacao', s.situacao) from privado.lugares l join privado.partidas m on m.sala = l.sala join privado.salas s on s.id = l.sala
  where l.jogador = p_quem and not l.saiu
$$;

/* resultado: {modo, ranqueada, venc, pts:[a,b], jogadores:[{id, time, abandono, envidos, flores}]} */
create function privado.fecha(r jsonb) returns void language plpgsql set search_path = '' as $$
declare j record; m int := (r ->> 'modo')::int; w int := (r ->> 'venc')::int; media numeric[]; esperado numeric; g boolean; d int;
begin
  if (r ->> 'ranqueada')::boolean then
    select array_agg(x.a order by x.t) into media from (select (e ->> 'time')::int t, avg(coalesce(p.pontos, 1000)) a from jsonb_array_elements(r -> 'jogadores') e left join privado.perfis p on p.id = (e ->> 'id')::uuid group by 1) x;
  end if;
  for j in select (e ->> 'id')::uuid id, (e ->> 'time')::int t, (e ->> 'abandono')::boolean ab, (e ->> 'envidos')::int en, (e ->> 'flores')::int fl from jsonb_array_elements(r -> 'jogadores') e loop
    g := j.t = w and not j.ab;
    insert into privado.numeros as n (id, modo, jogos, vitorias, derrotas, abandonos, tentos_feitos, tentos_tomados, envidos, flores, sequencia, melhor, ranqueadas)
      select j.id, m, 1, g::int, (not g)::int, j.ab::int, (r -> 'pts' ->> j.t)::int, (r -> 'pts' ->> (1 - j.t))::int, j.en, j.fl, g::int, g::int, (r ->> 'ranqueada')::boolean::int
      where exists (select 1 from privado.perfis where id = j.id)
    on conflict (id, modo) do update set jogos = n.jogos + 1, vitorias = n.vitorias + excluded.vitorias, derrotas = n.derrotas + excluded.derrotas, abandonos = n.abandonos + excluded.abandonos,
      tentos_feitos = n.tentos_feitos + excluded.tentos_feitos, tentos_tomados = n.tentos_tomados + excluded.tentos_tomados, envidos = n.envidos + excluded.envidos, flores = n.flores + excluded.flores,
      sequencia = case when g then n.sequencia + 1 else 0 end, melhor = greatest(n.melhor, case when g then n.sequencia + 1 else 0 end), ranqueadas = n.ranqueadas + excluded.ranqueadas;
    if (r ->> 'ranqueada')::boolean and array_length(media, 1) = 2 then
      esperado := 1 / (1 + power(10, (media[2 - j.t] - media[j.t + 1]) / 400));
      d := round(28 * ((case when g then 1 else 0 end) - esperado));
      update privado.perfis set pontos = greatest(100, pontos + case when g then greatest(d, 1) else least(d, -1) end) where id = j.id;
    elsif (r ->> 'ranqueada')::boolean then      -- largou o time no meio: multa fixa
      update privado.perfis set pontos = greatest(100, pontos - 20) where id = j.id;
    end if;
  end loop;
end $$;

create function public.sv_grava(p_sala uuid, p_versao bigint, p_estado jsonb, p_envios jsonb, p_resultado jsonb, p_sairam uuid[], p_fim boolean) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update privado.partidas set estado = p_estado, versao = versao + 1, mexida = now() where sala = p_sala and versao = p_versao;
  if not found then return false; end if;
  update privado.salas set mexida = now(), situacao = case when p_fim then 'fim' else situacao end where id = p_sala;
  if p_resultado is not null then perform privado.fecha(p_resultado); end if;
  if p_sairam is not null then update privado.lugares set saiu = true where sala = p_sala and jogador = any (p_sairam); end if;
  perform privado.manda(p_envios);
  return true;
end $$;

-- antes de apagar a conta: tira a pessoa de qualquer sala
create function public.sv_solta(p_quem uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  delete from privado.lugares where jogador = p_quem and not saiu returning sala into s;
  if s is not null then
    update privado.salas set dono = (select jogador from privado.lugares where sala = s and not saiu order by assento limit 1) where id = s and dono = p_quem;
    perform privado.avisa(s);
  end if;
end $$;

create function public.sv_recado(p_sala uuid, p_autor uuid, p_texto text, p_envios jsonb) returns text language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from privado.recados where autor = p_autor and quando > now() - interval '1 second') or (select count(*) from privado.recados where autor = p_autor and quando > now() - interval '1 minute') >= 15 then return 'devagar'; end if;
  insert into privado.recados (sala, autor, texto) values (p_sala, p_autor, left(p_texto, 80));
  perform privado.manda((select jsonb_agg(e) from jsonb_array_elements(p_envios) e where not exists (select 1 from privado.bloqueios b where b.quem = (e ->> 'para')::uuid and b.alvo = p_autor)));
  return 'ok';
end $$;

-- ---------- quem pode chamar o quê ----------
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function public.meu_perfil(), public.salva_usuario(text), public.marca_foto(boolean), public.ver_perfil(uuid), public.ranking(), public.bloqueia(uuid, boolean), public.denuncia(uuid, text, text),
  public.criar_sala(int, boolean, boolean), public.entrar_sala(text), public.partida_rapida(int), public.sentar(int), public.minha_sala(), public.sair_sala() to authenticated;
grant execute on function public.sv_sala(uuid), public.sv_abre(uuid, jsonb, int, jsonb), public.sv_partida(uuid), public.sv_grava(uuid, bigint, jsonb, jsonb, jsonb, uuid[], boolean), public.sv_recado(uuid, uuid, text, jsonb), public.sv_solta(uuid) to service_role;

-- cada um só escuta o próprio canal, e ninguém fala direto nele
create policy "escuta o proprio canal" on realtime.messages for select to authenticated using (extension = 'broadcast' and (select realtime.topic()) = 'jogador:' || (select auth.uid()));

-- fotos de perfil: todo mundo vê, só o dono troca, até 300 KB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('fotos', 'fotos', true, 307200, array['image/jpeg']);
create policy "foto: ve a propria" on storage.objects for select to authenticated using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "foto: poe a propria" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and name = (select auth.uid())::text || '/foto.jpg');
create policy "foto: troca a propria" on storage.objects for update to authenticated using (bucket_id = 'fotos' and name = (select auth.uid())::text || '/foto.jpg') with check (bucket_id = 'fotos' and name = (select auth.uid())::text || '/foto.jpg');
create policy "foto: tira a propria" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and name = (select auth.uid())::text || '/foto.jpg');
