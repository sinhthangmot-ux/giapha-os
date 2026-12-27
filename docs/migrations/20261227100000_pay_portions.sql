-- How many of an event's xôi hộc portions are paid in money ("chiết can")
-- instead of cooked. `portions` stays the total: cooked = portions - pay_portions.
-- Safe to run twice.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'custom_events'
       AND column_name = 'pay_portions'
  ) THEN
    ALTER TABLE public.custom_events
      ADD COLUMN pay_portions INTEGER NOT NULL DEFAULT 0;

    -- Existing events: keep the split already used in their latest duty list.
    UPDATE public.custom_events e
       SET pay_portions = LEAST(e.portions, (
         SELECT COUNT(*) FROM public.event_duties d
          WHERE d.event_id = e.id AND d.mode = 'pay'
            AND d.year = (SELECT MAX(year) FROM public.event_duties WHERE event_id = e.id)
       ));

    ALTER TABLE public.custom_events
      ADD CONSTRAINT custom_events_pay_portions_check
        CHECK (pay_portions >= 0 AND pay_portions <= portions);
  END IF;
END;
$$;
