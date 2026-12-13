-- Keep the officer form's settings when a dashboard save leaves them out.
-- 2026-12-11: a dashboard left open from before the officer form existed saved the lodge's data without
-- districtFormKey / districtFormDomain / districtFormBrand, and thebluebook.club stopped working.
-- These are set by LodgeNet (and the District tab's "make a new link"), never removed on purpose, so a save
-- that drops them gets the old values back. A save that changes the key (a new link) keeps the new one.
create or replace function public.keep_officer_form() returns trigger language plpgsql as $$
declare k text;
begin
  foreach k in array array['districtFormKey','districtFormDomain','districtFormBrand'] loop
    if old.data ? k and not (coalesce(new.data,'{}'::jsonb) ? k) then
      new.data := coalesce(new.data,'{}'::jsonb) || jsonb_build_object(k, old.data->k);
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists keep_officer_form on public.lodges;
create trigger keep_officer_form before update of data on public.lodges
  for each row execute function public.keep_officer_form();
