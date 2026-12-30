-- Ashveil (neues Spiel unter rollenspiel/): der Feldzug im Konto. Orte, Aufträge, Beutel, Ausrüstung und Talente liegen damit nicht mehr nur
-- im Browser des Geräts. Ergänzt 002_ashveil_konto.sql. Objekte der Quizbude und des alten Spiels bleiben unberührt.
-- Wiederholbar: kann gefahrlos mehrmals eingespielt werden (Supabase: SQL Editor → einfügen → Run).
--
-- Sicherheit: Row Level Security. Lesen nur die eigene Zeile, direktes Schreiben gar nicht, geschrieben wird nur über die Funktion unten.
-- Solange diese Datei nicht eingespielt ist, bleibt der Feldzug wie bisher im Browser (js/konto/feldzug_konto.js).

create table if not exists public.ashveil_feldzug (
  von uuid primary key references auth.users on delete cascade,
  held text not null check (held ~ '^[a-z_]{2,24}/[a-z_]{2,24}$'),
  stand jsonb not null check (jsonb_typeof(stand) = 'object' and octet_length(stand::text) <= 100000),
  nr bigint not null default 1,                 -- zählt jedes Sichern: daran merkt ein Gerät, dass ein anderes weitergespielt hat
  paket uuid,                                   -- Nummer des letzten Sicherns: daran erkennt ein Gerät seinen eigenen Stand wieder
  vorher jsonb,                                 -- der Stand, den eine Wahl zwischen zwei Geräten zuletzt ersetzt hat
  aktualisiert timestamptz not null default now()
);

alter table public.ashveil_feldzug enable row level security;
revoke all on public.ashveil_feldzug from anon, authenticated;
grant select on public.ashveil_feldzug to authenticated;
do $$ begin   -- ohne „drop policy“, das der SQL Editor sonst als Löschen meldet
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ashveil_feldzug' and policyname = 'ashveil_feldzug_lesen') then
    create policy ashveil_feldzug_lesen on public.ashveil_feldzug for select to authenticated using (von = (select auth.uid()));
  end if;
end $$;

-- ---------- Den Feldzug des eigenen Kontos laden (null: noch keiner) ----------
create or replace function public.ashveil_feldzug_laden() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ich uuid := auth.uid();
begin
  if ich is null then raise exception 'Nicht angemeldet'; end if;
  return (select jsonb_build_object('held', f.held, 'stand', f.stand, 'nr', f.nr, 'paket', f.paket, 'zeit', f.aktualisiert)
          from public.ashveil_feldzug f where f.von = ich);
end $$;

-- ---------- Sichern: nur wer den letzten Stand kennt (p_nr), darf ihn ersetzen ----------
-- p_nr: Nummer des Standes, auf dem dieses Gerät aufbaut (0: noch keiner). Passt sie nicht, hat ein anderes Gerät weitergespielt:
-- dann ändert sich nichts und { konflikt, nr, paket } kommt zurück. Hat der Spieler danach diesen Stand gewählt, kommt er mit der neuen
-- Nummer und p_merken wieder: der Stand, den er damit aufgibt, bleibt in der Spalte vorher liegen.
create or replace function public.ashveil_feldzug_sichern(p_held text, p_stand jsonb, p_nr bigint, p_paket uuid, p_merken boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ich uuid := auth.uid(); f public.ashveil_feldzug;
begin
  if ich is null then raise exception 'Nicht angemeldet'; end if;
  if p_paket is null or p_nr is null then raise exception 'Nummer fehlt'; end if;
  if p_held is null or p_held !~ '^[a-z_]{2,24}/[a-z_]{2,24}$' then raise exception 'Ungültiger Held'; end if;
  if p_stand is null or jsonb_typeof(p_stand) <> 'object' or jsonb_typeof(p_stand -> 'bereiche') is distinct from 'object' then raise exception 'Ungültiger Stand'; end if;
  if octet_length(p_stand::text) > 100000 then raise exception 'Stand zu groß'; end if;
  insert into public.ashveil_feldzug (von, held, stand, paket) values (ich, p_held, p_stand, p_paket) on conflict (von) do nothing;
  if found then return jsonb_build_object('nr', 1); end if;
  select * into f from public.ashveil_feldzug where von = ich for update;
  if f.paket = p_paket then return jsonb_build_object('nr', f.nr); end if;   -- dasselbe Paket noch einmal: schon da
  if f.nr <> p_nr then return jsonb_build_object('konflikt', true, 'nr', f.nr, 'paket', f.paket); end if;
  update public.ashveil_feldzug set held = p_held, stand = p_stand, nr = f.nr + 1, paket = p_paket, aktualisiert = now(),
    vorher = case when p_merken then f.stand else f.vorher end
    where von = ich;
  return jsonb_build_object('nr', f.nr + 1);
end $$;

revoke all on function public.ashveil_feldzug_laden() from public, anon;
revoke all on function public.ashveil_feldzug_sichern(text, jsonb, bigint, uuid, boolean) from public, anon;
grant execute on function public.ashveil_feldzug_laden() to authenticated;
grant execute on function public.ashveil_feldzug_sichern(text, jsonb, bigint, uuid, boolean) to authenticated;
