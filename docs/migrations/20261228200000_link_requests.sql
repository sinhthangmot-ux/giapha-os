-- Choosing "who I am in the tree" is a request until an admin, an elder or an
-- editor approves it: the link decides whose descendants a member may edit.
-- Existing links stay. Safe to run twice.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS requested_person_id UUID REFERENCES public.persons(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.can_approve_links()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
     WHERE id = auth.uid() AND is_active = true
       AND (role IN ('admin', 'editor') OR is_elder = true)
  );
$$;
REVOKE ALL ON FUNCTION public.can_approve_links() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_approve_links() TO authenticated;

-- An admin links any account directly. Anyone else edits only their own row:
-- the name and removing the link apply at once, a new person is a request.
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

  IF public.is_admin() THEN
    UPDATE public.profiles
    SET display_name = new_display_name, person_id = new_person_id,
        requested_person_id = NULL
    WHERE id = target_user_id;
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profiles
     WHERE person_id = new_person_id AND id <> target_user_id
  ) THEN
    RAISE EXCEPTION 'This person is linked to another account.' USING ERRCODE = '23505';
  END IF;

  UPDATE public.profiles
  SET display_name = new_display_name,
      person_id = CASE WHEN new_person_id IS NULL THEN NULL ELSE person_id END,
      requested_person_id = NULLIF(new_person_id, person_id)
  WHERE id = target_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.set_profile_link(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_profile_link(uuid, text, uuid) TO authenticated;

-- Elders and editors cannot read other profiles, so the list has a function.
CREATE OR REPLACE FUNCTION public.list_link_requests()
RETURNS TABLE (
  user_id uuid, email text, display_name text,
  person_id uuid, person_name text, birth_year integer, current_name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.can_approve_links() THEN
    RAISE EXCEPTION 'Access denied.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT f.id, u.email::text, f.display_name, p.id, p.full_name::text, p.birth_year,
    c.full_name::text
  FROM public.profiles f
  JOIN public.persons p ON p.id = f.requested_person_id
  LEFT JOIN public.persons c ON c.id = f.person_id
  LEFT JOIN auth.users u ON u.id = f.id
  WHERE f.is_active AND f.id <> auth.uid()
  ORDER BY p.full_name;
END;
$$;
REVOKE ALL ON FUNCTION public.list_link_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_link_requests() TO authenticated;

-- expected_person_id is what the approver saw: a request changed meanwhile is
-- not approved by accident. Nobody approves their own.
CREATE OR REPLACE FUNCTION public.decide_link_request(
  target_user_id uuid,
  expected_person_id uuid,
  approve boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.can_approve_links() OR target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Access denied.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.profiles
  SET person_id = CASE WHEN approve THEN requested_person_id ELSE person_id END,
      requested_person_id = NULL
  WHERE id = target_user_id AND requested_person_id = expected_person_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The request has changed.' USING ERRCODE = 'P0002';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.decide_link_request(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_link_request(uuid, uuid, boolean) TO authenticated;
