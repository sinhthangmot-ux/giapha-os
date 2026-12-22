-- Site settings: name, place and the "about the clan" texts, editable by an administrator.
-- One row only (id is always true). Everyone who can see the site may read it
-- (the landing page shows the name); only administrators write it. Anonymous
-- visitors get the name and place columns only.
CREATE TABLE IF NOT EXISTS public.site_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  site_name text CHECK (char_length(site_name) <= 100),
  site_place text CHECK (char_length(site_place) <= 100),
  about_clan text CHECK (char_length(about_clan) <= 8000),
  about_history text CHECK (char_length(about_history) <= 8000),
  about_notables text CHECK (char_length(about_notables) <= 8000),
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Everyone can view site settings" ON public.site_settings;
CREATE POLICY "Everyone can view site settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins can insert site settings" ON public.site_settings;
CREATE POLICY "Admins can insert site settings" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update site settings" ON public.site_settings;
CREATE POLICY "Admins can update site settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- The landing page (anon) only needs the name and place; the clan texts are
-- for signed-in members.
-- Supabase grants new public tables to anon by default; take that back first.
REVOKE ALL ON public.site_settings FROM anon;
GRANT SELECT (id, site_name, site_place) ON public.site_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
