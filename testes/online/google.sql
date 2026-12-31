-- Alguém cria conta com o e-mail de outra pessoa; quando a dona entra pelo Google, o intruso tem que ficar de fora.
begin;
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at) values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'dona@teste.exemplo.com', 'senha-do-intruso', now()),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'outro@teste.exemplo.com', 'senha-do-outro', now());
insert into auth.identities (provider_id, user_id, identity_data, provider) select id::text, id, jsonb_build_object('sub', id, 'email', email), 'email' from auth.users where id::text like '00000000-0000-4000-8000-%';
insert into auth.sessions (id, user_id) select gen_random_uuid(), id from auth.users where id::text like '00000000-0000-4000-8000-%';
set local role supabase_auth_admin;
insert into auth.identities (provider_id, user_id, identity_data, provider) values ('g-1', '00000000-0000-4000-8000-000000000001', '{"sub":"g-1","email":"dona@teste.exemplo.com"}', 'google');
reset role;
do $$ begin
  assert (select encrypted_password is null from auth.users where id = '00000000-0000-4000-8000-000000000001'), 'a senha do intruso continua valendo';
  assert not exists (select 1 from auth.sessions where user_id = '00000000-0000-4000-8000-000000000001'), 'o intruso continua com a conta aberta';
  assert (select encrypted_password = 'senha-do-outro' from auth.users where id = '00000000-0000-4000-8000-000000000002') and exists (select 1 from auth.sessions where user_id = '00000000-0000-4000-8000-000000000002'), 'mexeu na conta de quem não tinha nada com isso';
end $$;
rollback;
