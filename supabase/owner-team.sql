-- Master dashboard → Team: the people who can open /owner (platform_admins), added and removed from the site.
-- Run after owner-hub.sql. Safe to run again.
--
-- Only someone who is already a LodgeNet owner can see or change the team. A new person's access starts only
-- once they've signed in with a confirmed email (is_platform_admin() checks that). Nobody can take themselves
-- off, and the first owner (the earliest row) can't be taken off from the site.

alter table public.platform_admins add column if not exists added_by text;

drop function if exists public.admin_team();
create function public.admin_team() returns table(
  email text, created_at timestamptz, added_by text, has_account boolean, confirmed boolean,
  last_sign_in_at timestamptz, is_me boolean, is_first boolean)
language plpgsql stable security definer set search_path=public as $$
declare first_email text;
begin
  perform public.require_platform_admin();
  select a.email into first_email from public.platform_admins a order by a.created_at, a.email limit 1;
  return query
    select a.email, a.created_at, a.added_by, u.id is not null, coalesce(u.email_confirmed_at is not null,false),
      u.last_sign_in_at, coalesce(u.id=auth.uid(),false), a.email=first_email
    from public.platform_admins a
    left join auth.users u on lower(u.email)=a.email
    order by a.created_at, a.email;
end $$;
revoke execute on function public.admin_team() from public, anon;
grant execute on function public.admin_team() to authenticated;

create or replace function public.admin_add_admin(e text) returns void
language plpgsql security definer set search_path=public as $$
declare em text := lower(trim(e));
begin
  perform public.require_platform_admin();
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(em)>254 then raise exception 'Check the email address.'; end if;
  if exists(select 1 from public.platform_admins where email=em) then raise exception '% is already on the team.', em; end if;
  insert into public.platform_admins(email,added_by)
    values(em,(select lower(email) from auth.users where id=auth.uid()));
end $$;
revoke execute on function public.admin_add_admin(text) from public, anon;
grant execute on function public.admin_add_admin(text) to authenticated;

create or replace function public.admin_remove_admin(e text) returns void
language plpgsql security definer set search_path=public as $$
declare em text := lower(trim(e)); me text; first_email text;
begin
  perform public.require_platform_admin();
  select lower(email) into me from auth.users where id=auth.uid();
  select a.email into first_email from public.platform_admins a order by a.created_at, a.email limit 1;
  if em=me then raise exception 'You can''t take yourself off the team.'; end if;
  if em=first_email then raise exception 'The first LodgeNet owner can''t be taken off from the site.'; end if;
  delete from public.platform_admins where email=em;
  if not found then raise exception 'That email isn''t on the team.'; end if;
end $$;
revoke execute on function public.admin_remove_admin(text) from public, anon;
grant execute on function public.admin_remove_admin(text) to authenticated;

-- team members can't be blocked or deleted under Accounts; take them off the team first
create or replace function public.admin_guard_user(uid uuid) returns text
language plpgsql stable security definer set search_path=public as $$
declare e text;
begin
  select lower(email) into e from auth.users where id=uid;
  if e is null then raise exception 'No such account.'; end if;
  if uid=auth.uid() then raise exception 'That''s your own account.'; end if;
  if exists(select 1 from public.platform_admins where email=e) then raise exception 'That account is on the LodgeNet team. Take it off under Team first.'; end if;
  return e;
end $$;
revoke execute on function public.admin_guard_user(uuid) from public, anon, authenticated;
