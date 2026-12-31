-- O cadastro por e-mail não confere se o e-mail é da pessoa. O Google confere.
-- Então, quando o dono do e-mail entra pelo Google numa conta que já existia com senha,
-- a senha antiga deixa de valer e quem estava com a conta aberta sai. Pra ter senha de novo, é só pedir em "Esqueci a senha".
create function privado.google_assume() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.identities i where i.user_id = new.user_id and i.provider = 'email') then
    update auth.users set encrypted_password = null where id = new.user_id;
    delete from auth.sessions where user_id = new.user_id;
  end if;
  return new;
end $$;
revoke execute on function privado.google_assume() from public, anon, authenticated;
create trigger google_assume after insert on auth.identities for each row when (new.provider = 'google') execute function privado.google_assume();
