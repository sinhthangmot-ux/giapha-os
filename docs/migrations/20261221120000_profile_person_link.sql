-- Link a login account to a person in the family tree and let it have a display name.
-- Users have no UPDATE policy on profiles, so changes go through this function:
-- an active user edits their own row; an administrator can edit any row.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS display_name TEXT,
  ADD COLUMN IF NOT EXISTS person_id UUID REFERENCES public.persons(id) ON DELETE SET NULL;

-- One person belongs to at most one account.
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_person_id
  ON public.profiles(person_id) WHERE person_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.set_profile_link(
  target_user_id uuid,
  new_display_name text,
  new_person_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR NOT public.is_active_user()
     OR (target_user_id <> auth.uid() AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Access denied.';
  END IF;

  new_display_name := NULLIF(btrim(new_display_name), '');
  IF char_length(new_display_name) > 100 THEN
    RAISE EXCEPTION 'Display name is too long.';
  END IF;

  UPDATE public.profiles
  SET display_name = new_display_name, person_id = new_person_id
  WHERE id = target_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.set_profile_link(uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_profile_link(uuid, text, uuid) TO authenticated;
