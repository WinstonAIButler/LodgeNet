-- Officer forms: a fill-in link for each district body's secretary (District tab → Officers → "Fill-in link").
-- The secretary opens /officer-form?t=<token>, types the year's officers and sends it; the roster goes straight into
-- the lodge's data (districtOfficers[district][body][year]), which the District tab and the Blue Book read.
-- Every sending is also kept in officer_submissions, so a dashboard that was open (and saved its older copy over it)
-- puts it back the next time it loads (assets/district.js applies any id not in data.districtFormLog).
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.officer_forms (
  token text primary key default replace(replace(encode(extensions.gen_random_bytes(18),'base64'),'/','_'),'+','-'),
  lodge_id uuid not null references public.lodges(id) on delete cascade,
  district text not null,
  body_id text not null,
  body_name text not null,
  year int not null,
  offices jsonb not null default '[]'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists officer_forms_lodge on public.officer_forms(lodge_id);

create table if not exists public.officer_submissions (
  id uuid primary key default gen_random_uuid(),
  token text not null references public.officer_forms(token) on delete cascade,
  lodge_id uuid not null references public.lodges(id) on delete cascade,
  district text not null,
  body_id text not null,
  year int not null,
  roster jsonb not null,
  sent_by text not null,
  contact text,
  created_at timestamptz not null default now()
);
create index if not exists officer_submissions_lodge on public.officer_submissions(lodge_id, created_at);

alter table public.officer_forms enable row level security;
alter table public.officer_submissions enable row level security;
revoke all on public.officer_forms, public.officer_submissions from anon, authenticated;
grant select on public.officer_forms, public.officer_submissions to authenticated;
grant update (revoked_at) on public.officer_forms to authenticated;

drop policy if exists "members see officer forms" on public.officer_forms;
create policy "members see officer forms" on public.officer_forms for select to authenticated
  using (public.lodge_role(lodge_id) is not null);
drop policy if exists "officers turn off officer forms" on public.officer_forms;
create policy "officers turn off officer forms" on public.officer_forms for update to authenticated
  using (public.lodge_role(lodge_id) in ('owner','officer')) with check (public.lodge_role(lodge_id) in ('owner','officer'));
drop policy if exists "members see officer submissions" on public.officer_submissions;
create policy "members see officer submissions" on public.officer_submissions for select to authenticated
  using (public.lodge_role(lodge_id) is not null);

-- an officer of the lodge gets (or reuses) the fill-in link for one body and year
create or replace function public.officer_form_link(lid uuid, dist text, bid text, bname text, yr int, offs jsonb)
returns text language plpgsql security definer set search_path=public as $$
declare t text;
begin
  if public.lodge_role(lid) not in ('owner','officer') then raise exception 'Only the lodge''s officers can make officer forms.'; end if;
  if coalesce(trim(bid),'')='' or coalesce(trim(bname),'')='' or yr not between 2000 and 2100 then raise exception 'Missing body or year.'; end if;
  select token into t from public.officer_forms
    where lodge_id=lid and district=dist and body_id=bid and year=yr and revoked_at is null order by created_at desc limit 1;
  if t is null then
    insert into public.officer_forms(lodge_id,district,body_id,body_name,year,offices)
      values(lid,dist,left(bid,120),left(bname,200),yr,case when jsonb_typeof(offs)='array' then offs else '[]'::jsonb end)
      returning token into t;
  end if;
  return t;
end $$;
revoke execute on function public.officer_form_link(uuid,text,text,text,int,jsonb) from public, anon;
grant execute on function public.officer_form_link(uuid,text,text,text,int,jsonb) to authenticated;

-- the form page: which body and year, and the list to start from (what's saved for that year, else the usual offices)
create or replace function public.officer_form_get(tok text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare f public.officer_forms; l public.lodges; cur jsonb;
begin
  select * into f from public.officer_forms where token=tok and revoked_at is null;
  if f.token is null then return null; end if;
  select * into l from public.lodges where id=f.lodge_id;
  cur:=l.data->'districtOfficers'->f.district->f.body_id->(f.year::text);
  return jsonb_build_object('body',f.body_name,'year',f.year,'lodge',l.name,
    'roster',case when jsonb_typeof(cur)='array' and jsonb_array_length(cur)>0 then cur
      else (select coalesce(jsonb_agg(jsonb_build_object('t',o,'n','','p','')),'[]'::jsonb) from jsonb_array_elements_text(f.offices) o) end,
    'last',(select jsonb_build_object('by',sent_by,'at',created_at) from public.officer_submissions where token=tok order by created_at desc limit 1));
end $$;
revoke execute on function public.officer_form_get(text) from public;
grant execute on function public.officer_form_get(text) to anon, authenticated;

-- the secretary sends the form: cleaned up, saved as the year's roster, and kept as a sending
create or replace function public.officer_form_submit(tok text, rows jsonb, who text, reach text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare f public.officer_forms; clean jsonb; sid uuid; n int;
begin
  select * into f from public.officer_forms where token=tok and revoked_at is null;
  if f.token is null then raise exception 'This form link has been turned off. Ask the lodge for a new one.'; end if;
  if coalesce(trim(who),'')='' then raise exception 'Please put your name at the bottom.'; end if;
  if jsonb_typeof(rows)<>'array' or jsonb_array_length(rows)>40 then raise exception 'That list doesn''t look right.'; end if;
  select count(*) into n from public.officer_submissions where token=tok and created_at>now()-interval '1 hour';
  if n>=20 then raise exception 'Too many sendings in the last hour. Try again later.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('t',left(trim(coalesce(r->>'t','')),80),'n',left(trim(coalesce(r->>'n','')),80),'p',left(trim(coalesce(r->>'p','')),40)) order by i),'[]'::jsonb)
    into clean from jsonb_array_elements(rows) with ordinality x(r,i)
    where trim(coalesce(r->>'t',''))<>'' or trim(coalesce(r->>'n',''))<>'';
  if not exists (select 1 from jsonb_array_elements(clean) r where r->>'n'<>'') then raise exception 'Fill in at least one officer.'; end if;
  insert into public.officer_submissions(token,lodge_id,district,body_id,year,roster,sent_by,contact)
    values(tok,f.lodge_id,f.district,f.body_id,f.year,clean,left(trim(who),80),nullif(left(trim(coalesce(reach,'')),120),''))
    returning id into sid;
  update public.lodges set data=
    jsonb_set(
      jsonb_set(coalesce(data,'{}'::jsonb),'{districtOfficers}',
        jsonb_set(coalesce(data->'districtOfficers','{}'::jsonb),array[f.district],
          jsonb_set(coalesce(data->'districtOfficers'->f.district,'{}'::jsonb),array[f.body_id],
            jsonb_set(coalesce(data->'districtOfficers'->f.district->f.body_id,'{}'::jsonb),array[f.year::text],clean)))),
      '{districtFormLog}',coalesce(data->'districtFormLog','[]'::jsonb)||to_jsonb(sid::text))
    where id=f.lodge_id;
  return jsonb_build_object('ok',true,'body',f.body_name,'year',f.year);
end $$;
revoke execute on function public.officer_form_submit(text,jsonb,text,text) from public;
grant execute on function public.officer_form_submit(text,jsonb,text,text) to anon, authenticated;
