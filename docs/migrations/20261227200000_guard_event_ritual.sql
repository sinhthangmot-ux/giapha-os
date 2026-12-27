-- Only admins and elders may set an event's portions and offerings flag. The
-- form already hides these fields from others; this enforces it in the
-- database too. Safe to run twice.
CREATE OR REPLACE FUNCTION public.guard_event_ritual()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.can_manage_clan() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.portions <> 0 OR NEW.pay_portions <> 0 OR NEW.has_offerings THEN
      RAISE EXCEPTION 'Only admins and elders can set portions and offerings.';
    END IF;
  ELSIF (NEW.portions, NEW.pay_portions, NEW.has_offerings)
     IS DISTINCT FROM (OLD.portions, OLD.pay_portions, OLD.has_offerings) THEN
    RAISE EXCEPTION 'Only admins and elders can set portions and offerings.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS tr_custom_events_guard_ritual ON public.custom_events;
CREATE TRIGGER tr_custom_events_guard_ritual BEFORE INSERT OR UPDATE ON public.custom_events
  FOR EACH ROW EXECUTE PROCEDURE public.guard_event_ritual();
