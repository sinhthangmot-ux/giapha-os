-- "Vào họ" attribute and the admin option that lets members edit their descendants.
-- Safe to run twice.

-- 1. Has the member joined the clan (xuất đinh, đóng góp, chia lộc tổ).
ALTER TABLE public.persons
  ADD COLUMN IF NOT EXISTS joined_clan BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Admin option, off by default. Anonymous visitors cannot read it: the
--    column grants of site_settings (migration 20261222100000) only list
--    id, site_name and site_place.
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS allow_descendant_edit BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. May the signed-in user edit this person? True when the option is on, the
--    user is active, linked to a member (profiles.person_id) and the target is
--    one of that member's descendants (child links, any depth; own or adopted).
CREATE OR REPLACE FUNCTION public.can_edit_descendant(target UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
           (SELECT s.allow_descendant_edit FROM public.site_settings s WHERE s.id),
           FALSE
         )
         AND public.is_active_user()
         AND EXISTS (
           WITH RECURSIVE below(id) AS (
             SELECT r.person_b
               FROM public.relationships r
              WHERE r.person_a = (SELECT p.person_id FROM public.profiles p WHERE p.id = auth.uid())
                AND r.type IN ('biological_child', 'adopted_child')
             UNION
             SELECT r.person_b
               FROM public.relationships r
               JOIN below b ON r.person_a = b.id
              WHERE r.type IN ('biological_child', 'adopted_child')
           )
           SELECT 1 FROM below WHERE below.id = target
         );
$$;

REVOKE ALL ON FUNCTION public.can_edit_descendant(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_descendant(UUID) TO authenticated;

-- 4. Update only (no insert, no delete). The row must still be a descendant
--    after the change. Relationships and private details stay admin/editor only.
DROP POLICY IF EXISTS "Members can update their descendants" ON public.persons;
CREATE POLICY "Members can update their descendants" ON public.persons
  FOR UPDATE TO authenticated
  USING (public.can_edit_descendant(id))
  WITH CHECK (public.can_edit_descendant(id));
