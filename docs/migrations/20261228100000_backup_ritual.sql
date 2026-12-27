-- Backups also carry the ceremony data: portions, xôi hộc duties, offerings
-- and who has joined the clan. restore_backup used to drop all of it, and the
-- account-member links too. Safe to run twice.
--
-- Wraps the existing restore/append functions in the same transaction, so
-- any failure still leaves the data untouched.
CREATE OR REPLACE FUNCTION private.import_with_ritual(payload jsonb, replace_all boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  section text;
  result jsonb;
  people jsonb := payload->'persons';
  events jsonb := payload->'custom_events';
  duties jsonb := NULLIF(payload->'event_duties', 'null'::jsonb);
  offerings jsonb := NULLIF(payload->'event_offerings', 'null'::jsonb);
  links jsonb;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Access denied.' USING ERRCODE = '42501';
  END IF;
  FOREACH section IN ARRAY ARRAY['event_duties', 'event_offerings'] LOOP
    IF COALESCE(jsonb_typeof(payload->section), 'null') NOT IN ('array', 'null') THEN
      RAISE EXCEPTION 'Invalid import payload: "%" must be an array.', section
        USING ERRCODE = '22023';
    END IF;
    IF jsonb_typeof(payload->section) = 'array'
       AND jsonb_array_length(payload->section) > 100000 THEN
      RAISE EXCEPTION 'Invalid import payload: too many rows.' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  IF replace_all THEN
    -- A file made before these lists existed keeps what the database has now,
    -- for the events and members that are restored (like photo tags).
    IF duties IS NULL THEN
      SELECT jsonb_agg(to_jsonb(d)) INTO duties FROM public.event_duties d;
    END IF;
    IF offerings IS NULL THEN
      SELECT jsonb_agg(to_jsonb(o)) INTO offerings FROM public.event_offerings o;
    END IF;
    IF NOT COALESCE(jsonb_path_exists(events, '$[*].portions'), false) THEN
      SELECT jsonb_agg(to_jsonb(e)) INTO events FROM public.custom_events e;
    END IF;
    IF NOT COALESCE(jsonb_path_exists(people, '$[*].joined_clan'), false) THEN
      SELECT jsonb_agg(to_jsonb(p)) INTO people FROM public.persons p WHERE p.joined_clan;
    END IF;
    -- Deleting the members clears the account links; files never hold them.
    SELECT jsonb_agg(jsonb_build_object('id', f.id, 'person_id', f.person_id))
      INTO links FROM public.profiles f WHERE f.person_id IS NOT NULL;
    result := private.restore_backup(payload);
  ELSE
    result := private.append_import(payload);
  END IF;

  UPDATE public.persons p
     SET joined_clan = true, joined_clan_date = x.joined_clan_date
    FROM jsonb_to_recordset(COALESCE(people, '[]'::jsonb))
      AS x(id uuid, joined_clan boolean, joined_clan_date date)
   WHERE p.id = x.id AND x.joined_clan;

  UPDATE public.custom_events e
     SET portions = COALESCE(x.portions, 0),
         pay_portions = COALESCE(x.pay_portions, 0),
         has_offerings = COALESCE(x.has_offerings, false)
    FROM jsonb_to_recordset(COALESCE(events, '[]'::jsonb))
      AS x(id uuid, portions integer, pay_portions integer, has_offerings boolean)
   WHERE e.id = x.id;

  -- Rows whose event or member is not in the file (a branch) are skipped; an
  -- offering stays, under the donor's name.
  INSERT INTO public.event_duties (event_id, year, person_id, cycle, mode, done, created_at)
  SELECT x.event_id, x.year, x.person_id, x.cycle, x.mode, COALESCE(x.done, false),
    COALESCE(x.created_at, now())
  FROM jsonb_to_recordset(COALESCE(duties, '[]'::jsonb)) AS x(
    event_id uuid, year integer, person_id uuid, cycle integer, mode text,
    done boolean, created_at timestamptz
  )
  WHERE EXISTS (SELECT 1 FROM public.custom_events e WHERE e.id = x.event_id)
    AND EXISTS (SELECT 1 FROM public.persons p WHERE p.id = x.person_id)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.event_offerings (
    event_id, year, person_id, donor_name, amount, in_kind, note, created_at
  )
  SELECT x.event_id, x.year,
    (SELECT p.id FROM public.persons p WHERE p.id = x.person_id),
    x.donor_name, COALESCE(x.amount, 0), x.in_kind, x.note,
    COALESCE(x.created_at, now())
  FROM jsonb_to_recordset(COALESCE(offerings, '[]'::jsonb)) AS x(
    event_id uuid, year integer, person_id uuid, donor_name text, amount bigint,
    in_kind text, note text, created_at timestamptz
  )
  WHERE EXISTS (SELECT 1 FROM public.custom_events e WHERE e.id = x.event_id);

  UPDATE public.profiles f
     SET person_id = x.person_id
    FROM jsonb_to_recordset(COALESCE(links, '[]'::jsonb)) AS x(id uuid, person_id uuid)
   WHERE f.id = x.id
     AND EXISTS (SELECT 1 FROM public.persons p WHERE p.id = x.person_id);

  RETURN result;
END;
$function$;
REVOKE ALL ON FUNCTION private.import_with_ritual(jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.import_with_ritual(jsonb, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_backup(payload jsonb)
RETURNS jsonb
LANGUAGE sql
SET search_path TO ''
AS $function$ SELECT private.import_with_ritual(payload, true); $function$;

CREATE OR REPLACE FUNCTION public.append_import(payload jsonb)
RETURNS jsonb
LANGUAGE sql
SET search_path TO ''
AS $function$ SELECT private.import_with_ritual(payload, false); $function$;
