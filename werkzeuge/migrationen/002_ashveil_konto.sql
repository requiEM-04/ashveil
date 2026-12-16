-- Ashveil (neues Spiel unter rollenspiel/): fester Held und Werte je Konto. Alles trägt das Kürzel ashveil_,
-- Objekte der Quizbude und des alten Spiels (wisp_) bleiben unberührt. Konten sind dieselben wie dort (Name + Passwort).
-- Wiederholbar: kann gefahrlos mehrmals eingespielt werden (Supabase: SQL Editor → einfügen → Run).
--
-- Sicherheit: Row Level Security auf allen Tabellen. Lesen nur die eigene Zeile, direktes Schreiben gar nicht.
-- Geschrieben wird nur über die drei Funktionen unten (security definer), die Werte prüfen und kappen.
-- Der Browser kennt nur den öffentlichen Schlüssel (js/config.js), nie den service_role-Schlüssel.

-- ---------- Held: einmal erschaffen, danach fest (nur Stufe und Erfahrung wachsen) ----------
create table if not exists public.ashveil_held (
  von uuid primary key references auth.users on delete cascade,
  klasse text not null check (klasse ~ '^[a-z_]{2,24}$'),
  waffe text not null check (waffe ~ '^[a-z_0-9]{2,24}$'),
  element text not null check (element ~ '^[a-z_]{2,24}$'),
  stufe int not null default 1 check (stufe between 1 and 99),
  xp numeric not null default 0 check (xp >= 0 and xp < 10000000),
  erschaffen timestamptz not null default now(),
  aktualisiert timestamptz not null default now()
);

-- ---------- Werte: Zähler (Summen), Höchstwerte, besuchte Inseln, Fähigkeiten ----------
create table if not exists public.ashveil_werte (
  von uuid primary key references auth.users on delete cascade,
  zaehler jsonb not null default '{}'::jsonb check (octet_length(zaehler::text) <= 4000),
  hoechst jsonb not null default '{}'::jsonb check (octet_length(hoechst::text) <= 2000),
  inseln int[] not null default '{}' check (cardinality(inseln) <= 64),
  faehig jsonb not null default '{}'::jsonb check (octet_length(faehig::text) <= 4000),
  pakete uuid[] not null default '{}',          -- zuletzt verbuchte Pakete (doppelt gesendet zählt nur einmal)
  erstellt timestamptz not null default now(),
  aktualisiert timestamptz not null default now()
);

-- ---------- Letzte Feldzüge (je Konto die neuesten 20) ----------
create table if not exists public.ashveil_sitzung (
  von uuid not null references auth.users on delete cascade,
  id uuid not null,
  beginn timestamptz not null,
  ende timestamptz not null default now(),
  werte jsonb not null default '{}'::jsonb check (octet_length(werte::text) <= 1500),
  primary key (von, id)
);
create index if not exists ashveil_sitzung_neu on public.ashveil_sitzung (von, beginn desc);

-- ---------- Rechte: lesen nur die eigene Zeile, schreiben nur über die Funktionen ----------
alter table public.ashveil_held enable row level security;
alter table public.ashveil_werte enable row level security;
alter table public.ashveil_sitzung enable row level security;
revoke all on public.ashveil_held, public.ashveil_werte, public.ashveil_sitzung from anon, authenticated;
grant select on public.ashveil_held, public.ashveil_werte, public.ashveil_sitzung to authenticated;

drop policy if exists ashveil_held_lesen on public.ashveil_held;
create policy ashveil_held_lesen on public.ashveil_held for select to authenticated using (von = (select auth.uid()));
drop policy if exists ashveil_werte_lesen on public.ashveil_werte;
create policy ashveil_werte_lesen on public.ashveil_werte for select to authenticated using (von = (select auth.uid()));
drop policy if exists ashveil_sitzung_lesen on public.ashveil_sitzung;
create policy ashveil_sitzung_lesen on public.ashveil_sitzung for select to authenticated using (von = (select auth.uid()));

-- Hilfe: Zahl aus jsonb, auf 0 … obergrenze gekappt (alles andere zählt 0)
create or replace function public.ashveil_zahl(p jsonb, p_max numeric) returns numeric
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'number' then least(greatest((p #>> '{}')::numeric, 0), p_max) else 0 end
$$;
revoke all on function public.ashveil_zahl(jsonb, numeric) from public, anon, authenticated;

-- ---------- Alles des eigenen Kontos auf einmal laden ----------
create or replace function public.ashveil_laden() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ich uuid := auth.uid();
begin
  if ich is null then raise exception 'Nicht angemeldet'; end if;
  return jsonb_build_object(
    'held', (select jsonb_build_object('klasse', h.klasse, 'waffe', h.waffe, 'element', h.element, 'stufe', h.stufe, 'xp', h.xp, 'erschaffen', h.erschaffen)
             from public.ashveil_held h where h.von = ich),
    'werte', (select jsonb_build_object('zaehler', w.zaehler, 'hoechst', w.hoechst, 'inseln', to_jsonb(w.inseln), 'faehig', w.faehig, 'seit', w.erstellt)
              from public.ashveil_werte w where w.von = ich),
    'sitzungen', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'beginn', s.beginn, 'ende', s.ende, 'werte', s.werte) order by s.beginn desc)
                  from (select * from public.ashveil_sitzung where von = ich order by beginn desc limit 10) s), '[]'::jsonb)
  );
end $$;

-- ---------- Held erschaffen: geht genau einmal. Gibt es schon einen, bleibt er und kommt zurück (schon = true) ----------
create or replace function public.ashveil_held_erschaffen(p_klasse text, p_waffe text, p_element text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ich uuid := auth.uid(); neu boolean;
begin
  if ich is null then raise exception 'Nicht angemeldet'; end if;
  if p_klasse !~ '^[a-z_]{2,24}$' or p_waffe !~ '^[a-z_0-9]{2,24}$' or p_element !~ '^[a-z_]{2,24}$' then raise exception 'Ungültiger Held'; end if;
  insert into public.ashveil_held (von, klasse, waffe, element) values (ich, p_klasse, p_waffe, p_element) on conflict (von) do nothing;
  get diagnostics neu = row_count;
  return (select jsonb_build_object('klasse', h.klasse, 'waffe', h.waffe, 'element', h.element, 'stufe', h.stufe, 'xp', h.xp, 'erschaffen', h.erschaffen, 'schon', not neu)
          from public.ashveil_held h where h.von = ich);
end $$;

-- ---------- Werte melden: ein Paket mit dem, was seit dem letzten Mal dazukam ----------
-- p_paket: Nummer des Pakets (kommt es doppelt an, zählt es nur einmal). p_zaehler: Zuwachs je Zähler (wird addiert, je Paket gekappt).
-- p_hoechst: Höchstwerte (der größere bleibt). p_inseln: besuchte Inseln. p_faehig: Zuwachs je Fähigkeit (Name → Anzahl).
-- p_sitzung: { id, beginn, werte } des laufenden Feldzugs (ersetzt den Stand dieser Sitzung). p_held: { stufe, xp } (nur aufwärts).
create or replace function public.ashveil_melden(p_paket uuid, p_zaehler jsonb default '{}', p_hoechst jsonb default '{}', p_inseln int[] default '{}',
  p_faehig jsonb default '{}', p_sitzung jsonb default null, p_held jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  ich uuid := auth.uid();
  w public.ashveil_werte;
  -- Obergrenze je Paket (ein Paket umfasst höchstens die Zeit seit dem letzten, offline auch mehrere Tage)
  grenzen constant jsonb := '{"spielzeit":604800,"besiegt":20000,"gross":200,"tode":5000,"schaden":20000000,"krit":200000,"ultis":5000,"xp":5000000,
    "beute":500,"feldzuege":200,"strecke":2000000,"spruenge":200000,"dashes":100000,"raeume":500,"gemeinsam":604800,"faehig":100000}';
  hgrenzen constant jsonb := '{"treffer":100000,"stufe":99,"insel":99}';
  z jsonb; h jsonb; f jsonb; k text; v numeric; n int; s_id uuid; s_beginn timestamptz;
begin
  if ich is null then raise exception 'Nicht angemeldet'; end if;
  if p_paket is null then raise exception 'Paket fehlt'; end if;
  insert into public.ashveil_werte (von) values (ich) on conflict (von) do nothing;
  select * into w from public.ashveil_werte where von = ich for update;
  if p_paket = any (w.pakete) then
    return jsonb_build_object('zaehler', w.zaehler, 'hoechst', w.hoechst, 'inseln', to_jsonb(w.inseln), 'faehig', w.faehig, 'doppelt', true);
  end if;
  if w.aktualisiert > now() - interval '2 seconds' and cardinality(w.pakete) > 0 then raise exception 'Zu schnell gemeldet'; end if;

  -- Zähler addieren (nur bekannte Namen)
  z := w.zaehler;
  if jsonb_typeof(p_zaehler) = 'object' then
    for k in select jsonb_object_keys(grenzen) loop
      v := public.ashveil_zahl(p_zaehler -> k, (grenzen ->> k)::numeric);
      if v > 0 then z := jsonb_set(z, array[k], to_jsonb(trim_scale(round(coalesce((z ->> k)::numeric, 0) + v, 2)))); end if;
    end loop;
  end if;
  -- Höchstwerte: der größere bleibt
  h := w.hoechst;
  if jsonb_typeof(p_hoechst) = 'object' then
    for k in select jsonb_object_keys(hgrenzen) loop
      v := public.ashveil_zahl(p_hoechst -> k, (hgrenzen ->> k)::numeric);
      if v > coalesce((h ->> k)::numeric, 0) then h := jsonb_set(h, array[k], to_jsonb(trim_scale(round(v, 2)))); end if;
    end loop;
  end if;
  -- Inseln: Menge, nur 1 … 99
  w.inseln := coalesce((select array_agg(distinct i order by i) from unnest(w.inseln || coalesce(p_inseln, '{}')) i where i between 1 and 99), '{}');
  if cardinality(w.inseln) > 64 then w.inseln := w.inseln[1:64]; end if;
  -- Fähigkeiten: Name → Anzahl, höchstens 40 Namen
  f := w.faehig;
  if jsonb_typeof(p_faehig) = 'object' then
    for k in select jsonb_object_keys(p_faehig) limit 40 loop
      if length(k) between 1 and 40 and (f ? k or (select count(*) from jsonb_object_keys(f)) < 40) then
        v := public.ashveil_zahl(p_faehig -> k, 10000);
        if v > 0 then f := jsonb_set(f, array[k], to_jsonb(coalesce((f ->> k)::numeric, 0) + round(v))); end if;
      end if;
    end loop;
  end if;

  update public.ashveil_werte set zaehler = z, hoechst = h, inseln = w.inseln, faehig = f,
    pakete = (array_append(w.pakete, p_paket))[greatest(1, cardinality(w.pakete) - 48):], aktualisiert = now()
    where von = ich;

  -- Laufender Feldzug: Stand ersetzen, nur die neuesten 20 behalten
  if jsonb_typeof(p_sitzung) = 'object' and (p_sitzung ->> 'id') ~ '^[0-9a-f-]{36}$' then
    s_id := (p_sitzung ->> 'id')::uuid;
    begin s_beginn := least(now(), greatest(now() - interval '30 days', (p_sitzung ->> 'beginn')::timestamptz)); exception when others then s_beginn := now(); end;
    insert into public.ashveil_sitzung (von, id, beginn, ende, werte)
      values (ich, s_id, s_beginn, now(), jsonb_build_object(
        'dauer', public.ashveil_zahl(p_sitzung #> '{werte,dauer}', 86400), 'besiegt', public.ashveil_zahl(p_sitzung #> '{werte,besiegt}', 20000),
        'tode', public.ashveil_zahl(p_sitzung #> '{werte,tode}', 5000), 'xp', round(public.ashveil_zahl(p_sitzung #> '{werte,xp}', 5000000)),
        'insel', public.ashveil_zahl(p_sitzung #> '{werte,insel}', 99), 'stufe', public.ashveil_zahl(p_sitzung #> '{werte,stufe}', 99),
        'gemeinsam', public.ashveil_zahl(p_sitzung #> '{werte,gemeinsam}', 1)))
      on conflict (von, id) do update set ende = excluded.ende, werte = excluded.werte;
    delete from public.ashveil_sitzung where von = ich and id in (select id from public.ashveil_sitzung where von = ich order by beginn desc offset 20);
  end if;

  -- Held: Stufe und Erfahrung nur aufwärts
  if jsonb_typeof(p_held) = 'object' then
    n := least(greatest(coalesce(public.ashveil_zahl(p_held -> 'stufe', 99), 1), 1), 99)::int;
    v := public.ashveil_zahl(p_held -> 'xp', 9999999);
    update public.ashveil_held set stufe = n, xp = v, aktualisiert = now() where von = ich and (n, v) > (stufe, xp);
  end if;

  return jsonb_build_object('zaehler', z, 'hoechst', h, 'inseln', to_jsonb(w.inseln), 'faehig', f);
end $$;

revoke all on function public.ashveil_laden() from public, anon;
revoke all on function public.ashveil_held_erschaffen(text, text, text) from public, anon;
revoke all on function public.ashveil_melden(uuid, jsonb, jsonb, int[], jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.ashveil_laden() to authenticated;
grant execute on function public.ashveil_held_erschaffen(text, text, text) to authenticated;
grant execute on function public.ashveil_melden(uuid, jsonb, jsonb, int[], jsonb, jsonb, jsonb) to authenticated;
