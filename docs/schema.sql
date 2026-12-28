-- ==========================================
-- GIAPHA-OS DATABASE SCHEMA
-- ==========================================

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ENUMS
-- Gender types for family members
DO $$ BEGIN
    CREATE TYPE public.gender_enum AS ENUM ('male', 'female', 'other');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Relationship types between family members
DO $$ BEGIN
    CREATE TYPE public.relationship_type_enum AS ENUM ('marriage', 'biological_child', 'adopted_child');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- System user roles
DO $$ BEGIN
    CREATE TYPE public.user_role_enum AS ENUM ('admin', 'editor', 'member');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ==========================================
-- UTILITY FUNCTIONS
-- ==========================================

-- Function to automatically update 'updated_at' timestamps
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ==========================================
-- TABLES (Data Preservation: No DROP TABLE commands)
-- ==========================================

-- PROFILES (Application users linked to Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role public.user_role_enum DEFAULT 'member' NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT false,
  locked_at TIMESTAMPTZ, -- Set while an admin has locked the account (not just waiting for approval)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- One-time approval links sent to the administrator.
-- The raw token is never stored in the database.
CREATE TABLE IF NOT EXISTS public.user_approval_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  notified_at TIMESTAMPTZ,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- PERSONS (Core entity for family tree)
CREATE TABLE IF NOT EXISTS public.persons (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name TEXT NOT NULL,
  gender public.gender_enum NOT NULL,
  
  -- Date components (allows for partial dates where only year is known)
  birth_year INT,
  birth_month INT,
  birth_day INT,
  death_year INT,
  death_month INT,
  death_day INT,
  death_lunar_year INT,
  death_lunar_month INT,
  death_lunar_day INT,
  
  is_deceased BOOLEAN NOT NULL DEFAULT FALSE,
  is_in_law BOOLEAN NOT NULL DEFAULT FALSE,
  birth_order INT,
  generation INT,
  other_names TEXT,
  avatar_url TEXT,
  note TEXT,
  burial_place TEXT, -- Nơi an táng (public, like the dates of death)

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- PERSON_DETAILS_PRIVATE (Sensitive data with restricted RLS)
CREATE TABLE IF NOT EXISTS public.person_details_private (
  person_id UUID REFERENCES public.persons(id) ON DELETE CASCADE PRIMARY KEY,
  phone_number TEXT,
  occupation TEXT,
  current_residence TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RELATIONSHIPS (Links between persons)
CREATE TABLE IF NOT EXISTS public.relationships (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  type public.relationship_type_enum NOT NULL,
  person_a UUID REFERENCES public.persons(id) ON DELETE CASCADE NOT NULL,
  person_b UUID REFERENCES public.persons(id) ON DELETE CASCADE NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Prevent self-relationships
  CONSTRAINT no_self_relationship CHECK (person_a != person_b),
  
  -- Ensure unique relationships between pairs for a specific type
  UNIQUE(person_a, person_b, type)
);

-- CUSTOM_EVENTS (User-created events)
CREATE TABLE IF NOT EXISTS public.custom_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  content TEXT,
  event_date DATE NOT NULL,
  location TEXT,
  -- 'none' = once; yearly_solar / yearly_lunar = every year on the solar or
  -- lunar day and month of event_date.
  recurrence TEXT NOT NULL DEFAULT 'none'
    CONSTRAINT custom_events_recurrence_check
    CHECK (recurrence IN ('none', 'yearly_solar', 'yearly_lunar')),
  created_by UUID REFERENCES public.profiles(id) DEFAULT auth.uid(),
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- INDEXES
-- ==========================================

-- Relationship lookups
CREATE INDEX IF NOT EXISTS idx_relationships_person_a ON public.relationships(person_a);
CREATE INDEX IF NOT EXISTS idx_relationships_person_b ON public.relationships(person_b);
CREATE INDEX IF NOT EXISTS idx_relationships_type ON public.relationships(type);

-- Person filtering and sorting
CREATE INDEX IF NOT EXISTS idx_persons_full_name ON public.persons(full_name);
CREATE INDEX IF NOT EXISTS idx_persons_generation ON public.persons(generation);
CREATE INDEX IF NOT EXISTS idx_persons_gender ON public.persons(gender);
CREATE INDEX IF NOT EXISTS idx_persons_is_deceased ON public.persons(is_deceased);
CREATE INDEX IF NOT EXISTS idx_persons_birth_year ON public.persons(birth_year);

-- Profile lookups
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

CREATE INDEX IF NOT EXISTS idx_user_approval_requests_expires_at
  ON public.user_approval_requests(expires_at);

-- Custom events lookups
CREATE INDEX IF NOT EXISTS idx_custom_events_date ON public.custom_events(event_date);
CREATE INDEX IF NOT EXISTS idx_custom_events_created_by ON public.custom_events(created_by);

-- ==========================================
-- RLS POLICIES
-- ==========================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.person_details_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relationships ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Helper function to check if the current user has been approved.
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND is_active = true
  );
$$;
REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO authenticated;

-- Helper function to check if user is editor
CREATE OR REPLACE FUNCTION PUBLIC.IS_EDITOR()
RETURNS BOOLEAN
LANGUAGE PLPGSQL
SECURITY DEFINER
SET SEARCH_PATH = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'editor' AND is_active = true
  );
END;
$$;
revoke all on function public.is_editor() from public;
grant execute on function public.is_editor() to authenticated;

-- PROFILES POLICIES
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.is_admin());

-- PERSONS POLICIES
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.persons;
DROP POLICY IF EXISTS "Active users can view persons" ON public.persons;
CREATE POLICY "Active users can view persons" ON public.persons FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Admins can manage persons" ON public.persons;
DROP POLICY IF EXISTS "Admins can insert persons" ON public.persons;
DROP POLICY IF EXISTS "Admins can update persons" ON public.persons;
DROP POLICY IF EXISTS "Admins can delete persons" ON public.persons;
DROP POLICY IF EXISTS "Admins and Editors can insert persons" ON public.persons;
DROP POLICY IF EXISTS "Admins and Editors can update persons" ON public.persons;
DROP POLICY IF EXISTS "Admins and Editors can delete persons" ON public.persons;

CREATE POLICY "Admins and Editors can insert persons" ON public.persons FOR INSERT TO authenticated WITH CHECK (public.is_admin() OR public.is_editor());
CREATE POLICY "Admins and Editors can update persons" ON public.persons FOR UPDATE TO authenticated USING (public.is_admin() OR public.is_editor()) WITH CHECK (public.is_admin() OR public.is_editor());
CREATE POLICY "Admins and Editors can delete persons" ON public.persons FOR DELETE TO authenticated USING (public.is_admin() OR public.is_editor());

-- PERSON_DETAILS_PRIVATE POLICIES
DROP POLICY IF EXISTS "Admins can view private details" ON public.person_details_private;
CREATE POLICY "Admins can view private details" ON public.person_details_private FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage private details" ON public.person_details_private;
CREATE POLICY "Admins can manage private details" ON public.person_details_private FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- RELATIONSHIPS POLICIES
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.relationships;
DROP POLICY IF EXISTS "Active users can view relationships" ON public.relationships;
CREATE POLICY "Active users can view relationships" ON public.relationships FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Admins can manage relationships" ON public.relationships;
DROP POLICY IF EXISTS "Admins can insert relationships" ON public.relationships;
DROP POLICY IF EXISTS "Admins can update relationships" ON public.relationships;
DROP POLICY IF EXISTS "Admins can delete relationships" ON public.relationships;
DROP POLICY IF EXISTS "Admins and Editors can insert relationships" ON public.relationships;
DROP POLICY IF EXISTS "Admins and Editors can update relationships" ON public.relationships;
DROP POLICY IF EXISTS "Admins and Editors can delete relationships" ON public.relationships;

CREATE POLICY "Admins and Editors can insert relationships" ON public.relationships FOR INSERT TO authenticated WITH CHECK (public.is_admin() OR public.is_editor());
CREATE POLICY "Admins and Editors can update relationships" ON public.relationships FOR UPDATE TO authenticated USING (public.is_admin() OR public.is_editor()) WITH CHECK (public.is_admin() OR public.is_editor());
CREATE POLICY "Admins and Editors can delete relationships" ON public.relationships FOR DELETE TO authenticated USING (public.is_admin() OR public.is_editor());

-- CUSTOM_EVENTS POLICIES
ALTER TABLE public.custom_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.custom_events;
DROP POLICY IF EXISTS "Active users can view custom events" ON public.custom_events;
CREATE POLICY "Active users can view custom events" ON public.custom_events FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Authenticated users can insert custom events" ON public.custom_events;
DROP POLICY IF EXISTS "Active users can insert custom events" ON public.custom_events;
CREATE POLICY "Active users can insert custom events" ON public.custom_events FOR INSERT TO authenticated WITH CHECK (public.is_active_user() AND auth.uid() = created_by);

DROP POLICY IF EXISTS "Users can update own custom events" ON public.custom_events;
DROP POLICY IF EXISTS "Active users can update own custom events" ON public.custom_events;
CREATE POLICY "Active users can update own custom events" ON public.custom_events FOR UPDATE TO authenticated USING (public.is_active_user() AND (auth.uid() = created_by OR public.is_admin())) WITH CHECK (public.is_active_user() AND (auth.uid() = created_by OR public.is_admin()));

DROP POLICY IF EXISTS "Users can delete own custom events" ON public.custom_events;
DROP POLICY IF EXISTS "Active users can delete own custom events" ON public.custom_events;
CREATE POLICY "Active users can delete own custom events" ON public.custom_events FOR DELETE TO authenticated USING (public.is_active_user() AND (auth.uid() = created_by OR public.is_admin()));

-- ==========================================
-- TRIGGERS
-- ==========================================

-- 1. Updated At Triggers
DROP TRIGGER IF EXISTS tr_profiles_updated_at ON public.profiles;
CREATE TRIGGER tr_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();

DROP TRIGGER IF EXISTS tr_persons_updated_at ON public.persons;
CREATE TRIGGER tr_persons_updated_at BEFORE UPDATE ON public.persons FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();

DROP TRIGGER IF EXISTS tr_person_details_private_updated_at ON public.person_details_private;
CREATE TRIGGER tr_person_details_private_updated_at BEFORE UPDATE ON public.person_details_private FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();

DROP TRIGGER IF EXISTS tr_relationships_updated_at ON public.relationships;
CREATE TRIGGER tr_relationships_updated_at BEFORE UPDATE ON public.relationships FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();

DROP TRIGGER IF EXISTS tr_custom_events_updated_at ON public.custom_events;
CREATE TRIGGER tr_custom_events_updated_at BEFORE UPDATE ON public.custom_events FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();

-- 2. Handle new user signup (Profile creation)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger 
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public, auth
AS $$
DECLARE
  is_first_user boolean;
BEGIN
  -- Serialize bootstrap so concurrent signups cannot create two administrators.
  PERFORM pg_advisory_xact_lock(hashtext('giapha_os_first_user'));
  SELECT NOT EXISTS (SELECT 1 FROM auth.users WHERE id <> NEW.id) INTO is_first_user;

  INSERT INTO public.profiles (id, role, is_active)
  VALUES (
    new.id, 
    CASE WHEN is_first_user THEN 'admin'::public.user_role_enum ELSE 'member'::public.user_role_enum END,
    CASE WHEN is_first_user THEN true ELSE false END
  );

  RETURN new;
END;
$$;

-- 3. Auto-confirm first user (Email verification)
CREATE OR REPLACE FUNCTION public.handle_first_user_confirmation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = auth
AS $$
BEGIN
  -- Serialize bootstrap so concurrent signups cannot create two administrators.
  PERFORM pg_advisory_xact_lock(hashtext('giapha_os_first_user'));
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id <> NEW.id) THEN
    NEW.email_confirmed_at := NOW();
    NEW.last_sign_in_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger for profile creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Trigger for auto-confirmation
DROP TRIGGER IF EXISTS on_auth_user_created_confirm ON auth.users;
CREATE TRIGGER on_auth_user_created_confirm
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_first_user_confirmation();

-- ==========================================
-- STORAGE POLICIES
-- ==========================================

-- Initialize 'avatars' bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars', 'avatars', false, 2097152,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']::text[];

DROP POLICY IF EXISTS "Avatar images are publicly accessible." ON storage.objects;
DROP POLICY IF EXISTS "Active users can view avatars" ON storage.objects;
CREATE POLICY "Active users can view avatars" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'avatars' AND public.is_active_user());

DROP POLICY IF EXISTS "Users can upload avatars." ON storage.objects;
DROP POLICY IF EXISTS "Admins and editors can upload avatars" ON storage.objects;
CREATE POLICY "Admins and editors can upload avatars" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND (public.is_admin() OR public.is_editor()));

DROP POLICY IF EXISTS "Users can update avatars." ON storage.objects;
DROP POLICY IF EXISTS "Admins and editors can update avatars" ON storage.objects;
CREATE POLICY "Admins and editors can update avatars" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND (public.is_admin() OR public.is_editor()))
  WITH CHECK (bucket_id = 'avatars' AND (public.is_admin() OR public.is_editor()));

DROP POLICY IF EXISTS "Users can delete avatars." ON storage.objects;
DROP POLICY IF EXISTS "Admins and editors can delete avatars" ON storage.objects;
CREATE POLICY "Admins and editors can delete avatars" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (public.is_admin() OR public.is_editor()));

-- ==========================================
-- ADMIN RPC FUNCTIONS
-- ==========================================

-- Custom type for get_admin_users
DROP TYPE IF EXISTS public.admin_user_data CASCADE;
CREATE TYPE public.admin_user_data AS (
    id uuid,
    email text,
    role public.user_role_enum,
    created_at timestamptz,
    is_active boolean
);

-- 1. Get List of Users for Admin
CREATE OR REPLACE FUNCTION public.get_admin_users()
RETURNS SETOF public.admin_user_data
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Access denied.';
    END IF;

    RETURN QUERY
    SELECT au.id, au.email::text, p.role, au.created_at, p.is_active
    FROM auth.users au
    LEFT JOIN public.profiles p ON au.id = p.id
    ORDER BY au.created_at DESC;
END;
$$;

-- 2. Update User Role
CREATE OR REPLACE FUNCTION public.set_user_role(target_user_id uuid, new_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Access denied.';
    END IF;

    IF target_user_id = auth.uid() THEN
        RAISE EXCEPTION 'Cannot change your own role.';
    END IF;

    IF new_role::public.user_role_enum <> 'admin'::public.user_role_enum
       AND (SELECT role FROM public.profiles WHERE id = target_user_id) = 'admin'::public.user_role_enum
       AND (SELECT count(*) FROM public.profiles WHERE role = 'admin' AND is_active) <= 1 THEN
        RAISE EXCEPTION 'Cannot remove the last active administrator.';
    END IF;

    UPDATE public.profiles
    SET role = new_role::public.user_role_enum
    WHERE id = target_user_id;
END;
$$;

-- 3. Delete User Account
CREATE OR REPLACE FUNCTION public.delete_user(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Access denied.';
    END IF;
    
    IF auth.uid() = target_user_id THEN
        RAISE EXCEPTION 'Cannot delete yourself.';
    END IF;

    DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

-- 4. Admin Create New User
-- IMPORTANT: All token/string columns MUST be set to '' (empty string), NOT NULL.
-- Supabase Auth's Go scanner crashes with "converting NULL to string is unsupported"
-- if any of these fields are NULL.
CREATE OR REPLACE FUNCTION public.admin_create_user(
  new_email text, 
  new_password text, 
  new_role text,
  new_active boolean
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
DECLARE
    new_id uuid;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Access denied.';
    END IF;

    IF length(trim(new_email)) < 3 OR position('@' IN new_email) < 2 THEN
        RAISE EXCEPTION 'Invalid email.';
    END IF;
    IF length(new_password) < 8 THEN
        RAISE EXCEPTION 'Password must be at least 8 characters.';
    END IF;

    new_id := gen_random_uuid();

    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at,         -- Auto-verify: skip email confirmation
        confirmation_token,         -- Must be '' not NULL (Supabase Auth Go scanner)
        recovery_token,             -- Must be '' not NULL
        email_change_token_new,     -- Must be '' not NULL
        email_change_token_current, -- Must be '' not NULL
        reauthentication_token,     -- Must be '' not NULL
        email_change,               -- Must be '' not NULL
        phone_change,               -- Must be '' not NULL
        phone_change_token,         -- Must be '' not NULL
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    )
    VALUES (
        new_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        new_email, extensions.crypt(new_password, extensions.gen_salt('bf')),
        now(),
        '', '', '', '', '', '', '', '',
        '{"provider":"email","providers":["email"]}', '{}', now(), now()
    );

    INSERT INTO public.profiles (id, role, is_active, created_at, updated_at)
    VALUES (new_id, new_role::public.user_role_enum, new_active, now(), now())
    ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, is_active = EXCLUDED.is_active;
    
    RETURN new_id;
END;
$function$;

-- 5. Set User Active Status (Approve/Block)
CREATE OR REPLACE FUNCTION public.set_user_active_status(target_user_id uuid, new_status boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Access denied.';
    END IF;

    IF target_user_id = auth.uid() THEN
        RAISE EXCEPTION 'Cannot change your own active status.';
    END IF;

    IF new_status = false
       AND (SELECT role FROM public.profiles WHERE id = target_user_id) = 'admin'::public.user_role_enum
       AND (SELECT count(*) FROM public.profiles WHERE role = 'admin' AND is_active) <= 1 THEN
        RAISE EXCEPTION 'Cannot deactivate the last active administrator.';
    END IF;

    UPDATE public.profiles
    SET is_active = new_status
    WHERE id = target_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_users() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_user_role(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_user(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_create_user(text, text, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_user_active_status(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_role(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_user(text, text, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_active_status(uuid, boolean) TO authenticated;

-- ========================================================
-- 9. GALLERY MODULE
-- ========================================================

-- Add gallery table
CREATE TABLE IF NOT EXISTS public.gallery_items (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  description text,
  image_url text NOT NULL,
  event_date date,
  created_at timestamptz DEFAULT now() NOT NULL,
  created_by uuid REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;

-- Policy: Chỉ tài khoản đã được admin duyệt mới xem được
DROP POLICY IF EXISTS "Enable read access for all users" ON public.gallery_items;
DROP POLICY IF EXISTS "Active users can view gallery" ON public.gallery_items;
CREATE POLICY "Active users can view gallery" ON public.gallery_items FOR SELECT TO authenticated USING (public.is_active_user());

-- Policy: chỉ admin quản lý file gallery; member/editor chỉ xem.
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.gallery_items;
DROP POLICY IF EXISTS "Active users can insert gallery" ON public.gallery_items;
DROP POLICY IF EXISTS "Admins can insert gallery" ON public.gallery_items;
CREATE POLICY "Admins can insert gallery" ON public.gallery_items FOR INSERT TO authenticated WITH CHECK (public.is_admin() AND auth.uid() = created_by);

-- Policy: Chỉ admin hoặc người tạo mới được sửa
DROP POLICY IF EXISTS "Enable update for admin and owner" ON public.gallery_items;
DROP POLICY IF EXISTS "Active users can update gallery" ON public.gallery_items;
DROP POLICY IF EXISTS "Admins can update gallery" ON public.gallery_items;
CREATE POLICY "Admins can update gallery" ON public.gallery_items FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Policy: Chỉ admin hoặc người tạo mới được xóa
DROP POLICY IF EXISTS "Enable delete for admin and owner" ON public.gallery_items;
DROP POLICY IF EXISTS "Active users can delete gallery" ON public.gallery_items;
DROP POLICY IF EXISTS "Admins can delete gallery" ON public.gallery_items;
CREATE POLICY "Admins can delete gallery" ON public.gallery_items FOR DELETE TO authenticated USING (public.is_admin());

-- Members tagged in a gallery photo (many to many). Same access as gallery_items.
CREATE TABLE IF NOT EXISTS public.gallery_item_persons (
  gallery_item_id uuid NOT NULL REFERENCES public.gallery_items(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES public.persons(id) ON DELETE CASCADE,
  PRIMARY KEY (gallery_item_id, person_id)
);
CREATE INDEX IF NOT EXISTS gallery_item_persons_person_id_idx ON public.gallery_item_persons (person_id);
ALTER TABLE public.gallery_item_persons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active users can view gallery tags" ON public.gallery_item_persons;
CREATE POLICY "Active users can view gallery tags" ON public.gallery_item_persons FOR SELECT TO authenticated USING (public.is_active_user());
DROP POLICY IF EXISTS "Admins can insert gallery tags" ON public.gallery_item_persons;
CREATE POLICY "Admins can insert gallery tags" ON public.gallery_item_persons FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update gallery tags" ON public.gallery_item_persons;
CREATE POLICY "Admins can update gallery tags" ON public.gallery_item_persons FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete gallery tags" ON public.gallery_item_persons;
CREATE POLICY "Admins can delete gallery tags" ON public.gallery_item_persons FOR DELETE TO authenticated USING (public.is_admin());

-- ========================================================
-- 10. STORAGE BUCKETS
-- ========================================================

-- Create storage bucket for gallery
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gallery', 'gallery', false, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']::text[];

-- Storage policies
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Active users can view gallery files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can view gallery files" ON storage.objects;
CREATE POLICY "Active users can view gallery files"
ON storage.objects FOR SELECT
TO authenticated
USING ( bucket_id = 'gallery' AND public.is_active_user() );

DROP POLICY IF EXISTS "Authenticated users can upload" ON storage.objects;
DROP POLICY IF EXISTS "Active users can upload gallery files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload gallery files" ON storage.objects;
CREATE POLICY "Admins can upload gallery files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id = 'gallery' AND public.is_admin() );

DROP POLICY IF EXISTS "Admin and owner can update" ON storage.objects;
DROP POLICY IF EXISTS "Active users can update gallery files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update gallery files" ON storage.objects;
CREATE POLICY "Admins can update gallery files"
ON storage.objects FOR UPDATE
TO authenticated
USING ( bucket_id = 'gallery' AND public.is_admin() )
WITH CHECK ( bucket_id = 'gallery' AND public.is_admin() );

DROP POLICY IF EXISTS "Admin and owner can delete" ON storage.objects;
DROP POLICY IF EXISTS "Active users can delete gallery files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete gallery files" ON storage.objects;
CREATE POLICY "Admins can delete gallery files"
ON storage.objects FOR DELETE
TO authenticated
USING ( bucket_id = 'gallery' AND public.is_admin() );

-- ========================================================
-- 11. TABLE GRANTS FOR THE DATA API
-- ========================================================

-- Supabase projects created after 2026-05-30 no longer auto-grant table
-- privileges in the public schema to anon, authenticated, and service_role,
-- so PostgREST fails with 42501 "permission denied" even though the RLS
-- policies above are in place. The matrix mirrors the policies: anon gets
-- nothing (the app is login-only and every policy is TO authenticated),
-- authenticated gets the operations a policy allows, service_role gets ALL
-- for the server-side approval and notification flows (BYPASSRLS does not
-- replace GRANT). Future migrations that create a table in public must add
-- explicit grants too — see docs/migrations/20260904000000_add_data_api_table_grants.sql.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

REVOKE ALL ON public.profiles FROM anon;
-- Profiles are written only by the signup trigger and admin RPCs, so
-- clients only ever need to read them.
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.persons TO authenticated;
GRANT ALL ON public.persons TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.person_details_private TO authenticated;
GRANT ALL ON public.person_details_private TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.relationships TO authenticated;
GRANT ALL ON public.relationships TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_events TO authenticated;
GRANT ALL ON public.custom_events TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gallery_items TO authenticated;
GRANT ALL ON public.gallery_items TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gallery_item_persons TO authenticated;
GRANT ALL ON public.gallery_item_persons TO service_role;

-- Server-only table: the deny-by-default RLS policy keeps clients out, but
-- the one-time approval links read and claim rows through service_role.
REVOKE ALL ON public.user_approval_requests FROM anon, authenticated;
GRANT ALL ON public.user_approval_requests TO service_role;

-- ========================================================
-- 12. SITE SETTINGS
-- ========================================================

-- Site settings: name, place and the "about the clan" texts, editable by an administrator.
-- One row only (id is always true). Everyone who can see the site may read it
-- (the landing page shows the name); only administrators write it.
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

-- ============================================================
-- 12b. Account linked to a member (migration 20261221120000)
-- ============================================================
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

-- ============================================================
-- 13. Joined clan and descendant editing (migration 20261223100000)
-- ============================================================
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

-- ============================================================
-- 14. Elders, joined date and ceremony lists (migration 20261225100000)
-- ============================================================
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

-- ============================================================
-- 15. Ceremony lists per yearly occurrence (migration 20261225200000)
-- ============================================================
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

-- ============================================================
-- 16. Portions paid in money (migration 20261227100000)
-- ============================================================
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

-- ============================================================
-- 17. Guard portions and offerings (migration 20261227200000)
-- ============================================================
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

-- ============================================================
-- 18. Links wait for approval (migration 20261228200000)
-- ============================================================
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

-- When approvers were last mailed about this member's "who I am" request.
-- Only the service role writes it (clients have no UPDATE on profiles), so a
-- member cannot reset it by withdrawing the request. Safe to run twice.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS link_request_notified_at TIMESTAMPTZ;
