-- Settings → People: officers can add people to their lodge's dashboard, not only the account owner.
-- Run after schema.sql. Safe to run again.
--
-- Officers can see the invites waiting, invite someone as an officer or a member, send an invite again and cancel one.
-- They can't touch an account-owner invite (that's Hand over this lodge), and changing roles or taking people off
-- the dashboard stays with the account owner.

drop policy if exists "owner manages invites" on public.lodge_invites;
drop policy if exists "officers see invites" on public.lodge_invites;
drop policy if exists "officers add invites" on public.lodge_invites;
drop policy if exists "officers change invites" on public.lodge_invites;
drop policy if exists "officers cancel invites" on public.lodge_invites;

create policy "officers see invites" on public.lodge_invites for select to authenticated
  using (public.lodge_role(lodge_id)='owner' or (public.lodge_role(lodge_id)='officer' and role<>'owner'));
create policy "officers add invites" on public.lodge_invites for insert to authenticated
  with check (public.lodge_role(lodge_id)='owner' or (public.lodge_role(lodge_id)='officer' and role in ('officer','member')));
create policy "officers change invites" on public.lodge_invites for update to authenticated
  using (public.lodge_role(lodge_id)='owner' or (public.lodge_role(lodge_id)='officer' and role<>'owner'))
  with check (public.lodge_role(lodge_id)='owner' or (public.lodge_role(lodge_id)='officer' and role in ('officer','member')));
create policy "officers cancel invites" on public.lodge_invites for delete to authenticated
  using (public.lodge_role(lodge_id)='owner' or (public.lodge_role(lodge_id)='officer' and role<>'owner'));
