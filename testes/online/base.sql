-- Imitação do pedaço do Supabase que o jogo usa, só pra teste nesta máquina.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema extensions; create schema auth; create schema realtime; create schema storage;
grant usage on schema public, auth, realtime, storage to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, senha text, confirmado boolean default false, codigo text, criado timestamptz default now());
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
create table realtime.messages (id bigserial, topic text, extension text, event text, payload jsonb, private boolean, inserted_at timestamptz default now());
alter table realtime.messages enable row level security; grant select, insert on realtime.messages to authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$
declare i bigint; begin insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) returning id into i; perform pg_notify('rt', i::text); end $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text references storage.buckets, name text, owner_id text, dado bytea, unique (bucket_id, name));
alter table storage.objects enable row level security; grant all on storage.objects to authenticated, service_role; grant select on storage.buckets to authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, factor_type text, status text, created_at timestamptz default now(), updated_at timestamptz default now());
create table auth.identities (id uuid default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, provider text);
create table auth.sessions (id uuid default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade);
