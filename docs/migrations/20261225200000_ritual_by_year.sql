-- Duties and offerings belong to one occurrence (the solar year) of a
-- recurring event, so a yearly ceremony keeps a separate list each year.
-- Safe to run twice.

ALTER TABLE public.event_duties ADD COLUMN IF NOT EXISTS year INTEGER;
ALTER TABLE public.event_offerings ADD COLUMN IF NOT EXISTS year INTEGER;

-- Rows made before this column belong to the year they were entered.
UPDATE public.event_duties SET year = EXTRACT(YEAR FROM created_at)::INTEGER WHERE year IS NULL;
UPDATE public.event_offerings SET year = EXTRACT(YEAR FROM created_at)::INTEGER WHERE year IS NULL;

ALTER TABLE public.event_duties ALTER COLUMN year SET NOT NULL;
ALTER TABLE public.event_offerings ALTER COLUMN year SET NOT NULL;

-- A man appears once per occurrence, not once per event.
ALTER TABLE public.event_duties DROP CONSTRAINT IF EXISTS event_duties_event_id_person_id_key;
ALTER TABLE public.event_duties DROP CONSTRAINT IF EXISTS event_duties_event_year_person_key;
ALTER TABLE public.event_duties ADD CONSTRAINT event_duties_event_year_person_key
  UNIQUE (event_id, year, person_id);

CREATE INDEX IF NOT EXISTS idx_event_duties_event_year ON public.event_duties(event_id, year);
CREATE INDEX IF NOT EXISTS idx_event_offerings_event_year ON public.event_offerings(event_id, year);
