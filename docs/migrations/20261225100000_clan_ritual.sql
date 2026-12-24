-- Elders ("bô lão"), the date a man joined the clan, and the ancestral
-- ceremony lists (xôi hộc duty rotation and offerings). Safe to run twice.

-- 1. Elders: a flag next to the role, so an elder can also be member or editor.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_elder BOOLEAN NOT NULL DEFAULT FALSE;

CREATE OR REPLACE FUNCTION public.can_manage_clan()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
     WHERE id = auth.uid() AND is_active = true
       AND (role = 'admin' OR is_elder = true)
  );
$$;
REVOKE ALL ON FUNCTION public.can_manage_clan() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_clan() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_user_elder(target_user_id UUID, flag BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can assign elders.';
  END IF;
  UPDATE public.profiles SET is_elder = flag WHERE id = target_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.set_user_elder(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_elder(UUID, BOOLEAN) TO authenticated;

-- A user cannot make themselves an elder through a direct profile update.
CREATE OR REPLACE FUNCTION public.guard_profile_elder()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_elder IS DISTINCT FROM OLD.is_elder
     AND auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can assign elders.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS tr_profiles_guard_elder ON public.profiles;
CREATE TRIGGER tr_profiles_guard_elder BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.guard_profile_elder();

-- 2. Joined the clan: the date, and only admins/elders may change either field.
ALTER TABLE public.persons ADD COLUMN IF NOT EXISTS joined_clan_date DATE;

CREATE OR REPLACE FUNCTION public.guard_person_joined_clan()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.can_manage_clan() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.joined_clan OR NEW.joined_clan_date IS NOT NULL THEN
      RAISE EXCEPTION 'Only admins and elders can mark a member as joined.';
    END IF;
  ELSIF NEW.joined_clan IS DISTINCT FROM OLD.joined_clan
     OR NEW.joined_clan_date IS DISTINCT FROM OLD.joined_clan_date THEN
    RAISE EXCEPTION 'Only admins and elders can mark a member as joined.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS tr_persons_guard_joined_clan ON public.persons;
CREATE TRIGGER tr_persons_guard_joined_clan BEFORE INSERT OR UPDATE ON public.persons
  FOR EACH ROW EXECUTE PROCEDURE public.guard_person_joined_clan();

-- 3. Events: how many xôi hộc portions are needed, and whether offerings are kept.
ALTER TABLE public.custom_events
  ADD COLUMN IF NOT EXISTS portions INTEGER NOT NULL DEFAULT 0
    CONSTRAINT custom_events_portions_check CHECK (portions >= 0),
  ADD COLUMN IF NOT EXISTS has_offerings BOOLEAN NOT NULL DEFAULT FALSE;

-- 4. Duty list: who prepares a portion (cook) or pays its equivalent (pay).
--    `cycle` numbers the rotation: a man is offered again only after everyone
--    has had a turn in the current cycle.
CREATE TABLE IF NOT EXISTS public.event_duties (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES public.custom_events(id) ON DELETE CASCADE,
  person_id UUID NOT NULL REFERENCES public.persons(id) ON DELETE CASCADE,
  cycle INTEGER NOT NULL DEFAULT 1 CHECK (cycle >= 1),
  mode TEXT NOT NULL DEFAULT 'cook' CHECK (mode IN ('cook', 'pay')),
  done BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (event_id, person_id)
);
CREATE INDEX IF NOT EXISTS idx_event_duties_person ON public.event_duties(person_id);

-- 5. Offerings ("tiến cúng") of the descendants for one event.
CREATE TABLE IF NOT EXISTS public.event_offerings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES public.custom_events(id) ON DELETE CASCADE,
  person_id UUID REFERENCES public.persons(id) ON DELETE SET NULL,
  donor_name TEXT,
  amount BIGINT NOT NULL DEFAULT 0 CHECK (amount >= 0),
  in_kind TEXT,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_event_offerings_event ON public.event_offerings(event_id);

ALTER TABLE public.event_duties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_offerings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active users can view duties" ON public.event_duties;
CREATE POLICY "Active users can view duties" ON public.event_duties
  FOR SELECT TO authenticated USING (public.is_active_user());
DROP POLICY IF EXISTS "Elders manage duties" ON public.event_duties;
CREATE POLICY "Elders manage duties" ON public.event_duties
  FOR ALL TO authenticated USING (public.can_manage_clan()) WITH CHECK (public.can_manage_clan());

DROP POLICY IF EXISTS "Active users can view offerings" ON public.event_offerings;
CREATE POLICY "Active users can view offerings" ON public.event_offerings
  FOR SELECT TO authenticated USING (public.is_active_user());
DROP POLICY IF EXISTS "Elders manage offerings" ON public.event_offerings;
CREATE POLICY "Elders manage offerings" ON public.event_offerings
  FOR ALL TO authenticated USING (public.can_manage_clan()) WITH CHECK (public.can_manage_clan());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_duties, public.event_offerings TO authenticated;
GRANT ALL ON public.event_duties, public.event_offerings TO service_role;
