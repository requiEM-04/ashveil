-- Will-o'-the-Wisp: Spielstand pro Konto. Alles trägt das Kürzel wisp_, Quizbude-Objekte bleiben unberührt.
-- Wiederholbar: kann gefahrlos mehrmals eingespielt werden.

create table if not exists public.wisp_spielstand (
  von uuid primary key references auth.users on delete cascade,
  version int not null default 1,
  daten jsonb not null default '{}'::jsonb check (octet_length(daten::text) <= 200000),
  gespeichert timestamptz not null default now()
);
alter table public.wisp_spielstand enable row level security;
revoke all on public.wisp_spielstand from anon, authenticated;
grant select on public.wisp_spielstand to authenticated;
drop policy if exists wisp_spielstand_lesen on public.wisp_spielstand;
create policy wisp_spielstand_lesen on public.wisp_spielstand
  for select to authenticated using (von = auth.uid());

-- Schreiben nur hierüber: angemeldet, höchstens 200 KB, höchstens alle 3 Sekunden
create or replace function public.wisp_speichern(p_daten jsonb, p_version int) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare letzt timestamptz;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if p_daten is null or jsonb_typeof(p_daten) <> 'object' then raise exception 'Ungültiger Spielstand'; end if;
  if octet_length(p_daten::text) > 200000 then raise exception 'Spielstand zu groß'; end if;
  select gespeichert into letzt from public.wisp_spielstand where von = auth.uid();
  if letzt is not null and letzt > now() - interval '3 seconds' then raise exception 'Zu schnell gespeichert'; end if;
  insert into public.wisp_spielstand (von, version, daten) values (auth.uid(), coalesce(p_version, 1), p_daten)
    on conflict (von) do update set version = excluded.version, daten = excluded.daten, gespeichert = now();
  return now();
end $$;
revoke all on function public.wisp_speichern(jsonb, int) from public, anon;
grant execute on function public.wisp_speichern(jsonb, int) to authenticated;
