-- =============================================================================
-- White-Label "Property" Marketplace — Complete Supabase SQL Migration
-- Idempotent Schema: platform_branding, app_users, properties,
-- property_favorites, property_inquiries, and clear_demo_properties() RPC
-- =============================================================================

-- 1. PLATFORM BRANDING & WHITE-LABEL ENGINE (`platform_branding`)
CREATE TABLE IF NOT EXISTS public.platform_branding (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),

  -- Brand Identity (Default strictly "Property")
  app_name TEXT NOT NULL DEFAULT 'Property',
  short_name TEXT NOT NULL DEFAULT 'Property',
  tagline TEXT NOT NULL DEFAULT 'Verified Real Estate & Property Marketplace',
  logo_url TEXT NOT NULL DEFAULT '',
  dark_logo_url TEXT NOT NULL DEFAULT '',
  favicon_url TEXT NOT NULL DEFAULT '/icon.svg',
  splash_text TEXT NOT NULL DEFAULT 'Discover verified properties & trusted agents',
  copyright_text TEXT NOT NULL DEFAULT '© 2026 Property Marketplace. All rights reserved.',

  -- Full Theme Customizer
  primary_color TEXT NOT NULL DEFAULT '#0F766E',
  secondary_color TEXT NOT NULL DEFAULT '#0F172A',
  accent_color TEXT NOT NULL DEFAULT '#D97706',
  background_color TEXT NOT NULL DEFAULT '#F8FAFC',
  card_surface_color TEXT NOT NULL DEFAULT '#FFFFFF',
  text_color TEXT NOT NULL DEFAULT '#0F172A',
  button_radius TEXT NOT NULL DEFAULT 'rounded'
    CHECK (button_radius IN ('sharp', 'rounded', 'pill')),
  font_family TEXT NOT NULL DEFAULT 'Plus Jakarta Sans',
  default_theme_mode TEXT NOT NULL DEFAULT 'light'
    CHECK (default_theme_mode IN ('light', 'dark')),

  -- OLX-Style User Listing Master Toggle
  allow_user_listings BOOLEAN NOT NULL DEFAULT true,

  -- A-to-Z Dynamic Labels / Terminology (JSONB)
  custom_labels JSONB NOT NULL DEFAULT '{
    "heroTitle": "Find Your Ideal Property",
    "heroSubtitle": "Verified residential, commercial, and investment listings from trusted local agents.",
    "searchPlaceholder": "Search properties, locations, types, or agents...",
    "navHome": "Home",
    "navCategories": "Categories",
    "navCart": "Bookings",
    "navWallet": "Wallet",
    "navProfile": "Profile",
    "listingSingular": "Property",
    "listingPlural": "Properties",
    "vendorSingular": "Agent",
    "vendorPlural": "Agents",
    "buyerSingular": "Buyer",
    "buyerPlural": "Buyers",
    "inquiryButtonText": "Book Visit / Inquire",
    "categoriesHeading": "Browse by Category",
    "featuredHeading": "Featured Properties",
    "vendorFilterHeading": "Browse by Verified Agent",
    "supportPhone": "+91 98765 43210",
    "supportEmail": "support@property.com",
    "whatsappNumber": "919876543210",
    "officeAddress": "Business Hub, Sector 18, India"
  }'::jsonb,

  -- Non-Secret Public API Display & Integration Config (JSONB)
  public_api_config JSONB NOT NULL DEFAULT '{
    "supabaseStorageBucket": "product-images",
    "otpProviderName": "MessageCentral",
    "firebaseChatEnabled": true,
    "zegocloudAppId": "",
    "zegocloudEnabled": true,
    "oneSignalAppId": "",
    "pushNotificationsEnabled": true,
    "cloudinaryCloudName": "",
    "cloudinaryUploadPreset": "",
    "mediaUploadProvider": "supabase",
    "allowUserListings": true
  }'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_branding
  ADD COLUMN IF NOT EXISTS allow_user_listings BOOLEAN NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.set_platform_branding_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_platform_branding_updated_at ON public.platform_branding;
CREATE TRIGGER trg_platform_branding_updated_at
  BEFORE UPDATE ON public.platform_branding
  FOR EACH ROW
  EXECUTE FUNCTION public.set_platform_branding_updated_at();

INSERT INTO public.platform_branding (
  id,
  app_name,
  short_name,
  tagline,
  allow_user_listings
)
VALUES (
  1,
  'Property',
  'Property',
  'Verified Real Estate & Property Marketplace',
  true
)
ON CONFLICT (id) DO NOTHING;

-- 2. APP USERS TABLE (`app_users`)
CREATE TABLE IF NOT EXISTS public.app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  pincode TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'owner', 'agent', 'admin')),
  onesignal_player_id TEXT NOT NULL DEFAULT '',
  is_phone_verified BOOLEAN NOT NULL DEFAULT true,
  is_verified BOOLEAN NOT NULL DEFAULT true,
  is_blocked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS is_phone_verified BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS onesignal_player_id TEXT NOT NULL DEFAULT '';

-- 3. PROPERTIES TABLE (`properties`) + REAL ESTATE COLUMNS ON `products`
CREATE TABLE IF NOT EXISTS public.properties (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  listing_type TEXT NOT NULL DEFAULT 'Buy'
    CHECK (listing_type IN ('Buy', 'Rent', 'Commercial', 'Plot')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'sold_out', 'rented_out', 'hidden')),
  price NUMERIC NOT NULL DEFAULT 0,
  mrp NUMERIC NOT NULL DEFAULT 0,
  category_id TEXT NOT NULL DEFAULT 'residential',
  sub_category TEXT NOT NULL DEFAULT 'Luxury Villa',
  property_location TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  locality TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  area_sqft INTEGER NOT NULL DEFAULT 1450,
  bhk_rooms TEXT NOT NULL DEFAULT '3 BHK',
  bathrooms INTEGER NOT NULL DEFAULT 2,
  furnishing_status TEXT NOT NULL DEFAULT 'Semi-Furnished',
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL DEFAULT '',
  short_video_url TEXT NOT NULL DEFAULT '',
  map_url TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  show_phone BOOLEAN NOT NULL DEFAULT false,
  owner_user_id TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT 'Verified Owner',
  owner_phone TEXT NOT NULL DEFAULT '',
  vendor_id TEXT NOT NULL DEFAULT 'IN_HOUSE',
  vendor_code TEXT NOT NULL DEFAULT 'V001',
  vendor_name TEXT NOT NULL DEFAULT 'Verified Owner',
  is_demo BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  approval_status TEXT NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Also ensure legacy `products` table has all real estate & privacy columns if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'products'
  ) THEN
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS listing_type TEXT DEFAULT 'Buy';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS property_location TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS city TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS locality TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS area_sqft INTEGER DEFAULT 1450;
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS bhk_rooms TEXT DEFAULT '3 BHK';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS bathrooms INTEGER DEFAULT 2;
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS furnishing_status TEXT DEFAULT 'Semi-Furnished';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS amenities JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS short_video_url TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS map_url TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS show_phone BOOLEAN DEFAULT false;
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS owner_user_id TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS owner_phone TEXT DEFAULT '';
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT false;
  END IF;
END
$$;

-- 4. PROPERTY FAVORITES TABLE (`property_favorites`)
CREATE TABLE IF NOT EXISTS public.property_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_phone TEXT NOT NULL,
  property_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_phone, property_id)
);

-- 5. PROPERTY INQUIRIES & SITE VISITS TABLE (`property_inquiries`)
CREATE TABLE IF NOT EXISTS public.property_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id TEXT NOT NULL,
  property_title TEXT NOT NULL DEFAULT '',
  buyer_phone TEXT NOT NULL DEFAULT '',
  buyer_name TEXT NOT NULL DEFAULT '',
  visit_date TEXT NOT NULL DEFAULT '',
  visit_slot TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. 1-CLICK DEMO DATA CLEANUP RPC (`clear_demo_properties()`) & VIEW COUNTER RPC (`increment_property_view`)
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS is_phone_verified BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_property_view(p_property_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.properties
  SET views_count = COALESCE(views_count, 0) + 1,
      updated_at = NOW()
  WHERE id = p_property_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_demo_properties()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER := 0;
  extra_count INTEGER := 0;
BEGIN
  DELETE FROM public.properties WHERE is_demo = true OR id LIKE 'demo-prop-%';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'products'
  ) THEN
    DELETE FROM public.products WHERE is_demo = true OR id LIKE 'demo-prop-%';
    GET DIAGNOSTICS extra_count = ROW_COUNT;
    deleted_count := deleted_count + extra_count;
  END IF;

  RETURN deleted_count;
END;
$$;

-- 7. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.platform_branding ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_branding_public_read" ON public.platform_branding;
CREATE POLICY "platform_branding_public_read"
  ON public.platform_branding FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "platform_branding_admin_insert" ON public.platform_branding;
CREATE POLICY "platform_branding_admin_insert"
  ON public.platform_branding FOR INSERT TO anon, authenticated WITH CHECK (id = 1);

DROP POLICY IF EXISTS "platform_branding_admin_update" ON public.platform_branding;
CREATE POLICY "platform_branding_admin_update"
  ON public.platform_branding FOR UPDATE TO anon, authenticated USING (id = 1) WITH CHECK (id = 1);

DROP POLICY IF EXISTS "app_users_all_access" ON public.app_users;
CREATE POLICY "app_users_all_access"
  ON public.app_users FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "properties_public_read" ON public.properties;
CREATE POLICY "properties_public_read"
  ON public.properties FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "properties_insert_access" ON public.properties;
CREATE POLICY "properties_insert_access"
  ON public.properties FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "properties_update_access" ON public.properties;
CREATE POLICY "properties_update_access"
  ON public.properties FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "properties_admin_delete_access" ON public.properties;
CREATE POLICY "properties_admin_delete_access"
  ON public.properties FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "property_favorites_all_access" ON public.property_favorites;
CREATE POLICY "property_favorites_all_access"
  ON public.property_favorites FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "property_inquiries_all_access" ON public.property_inquiries;
CREATE POLICY "property_inquiries_all_access"
  ON public.property_inquiries FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
