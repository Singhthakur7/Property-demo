-- ============================================================================
-- Property Marketplace: Idempotent Property Listing Columns Migration
-- Adds Real Estate / Property domain columns to public.products without
-- breaking existing product rows or queries.
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS listing_type TEXT DEFAULT 'Buy',
  ADD COLUMN IF NOT EXISTS property_location TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS area_sqft NUMERIC DEFAULT 1450,
  ADD COLUMN IF NOT EXISTS bhk_rooms TEXT DEFAULT '3 BHK',
  ADD COLUMN IF NOT EXISTS bathrooms INTEGER DEFAULT 2,
  ADD COLUMN IF NOT EXISTS furnishing_status TEXT DEFAULT 'Semi-Furnished',
  ADD COLUMN IF NOT EXISTS amenities JSONB DEFAULT '["Covered Parking", "24×7 Security", "Power Backup"]'::jsonb;
