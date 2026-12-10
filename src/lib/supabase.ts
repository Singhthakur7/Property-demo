import { createClient } from '@supabase/supabase-js';
import { appConfig, getResolvedPublicApiConfig } from '../config/appConfig';

export const SUPABASE_URL = appConfig.supabase.url;
export const SUPABASE_PUBLISHABLE_KEY = appConfig.supabase.anonKey;
export const isSupabaseConfigured = appConfig.supabase.isConfigured;

export const supabase = createClient(
  SUPABASE_URL || 'https://ekkxtgbbqohqgczwxbgz.supabase.co',
  SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_cgruKDSsmobTKe_YrT70XA_E14aMYOk',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  }
);

export const PRODUCT_IMAGES_BUCKET = appConfig.supabase.storageBucket;

/**
 * Uploads a listing photo, walkthrough video, brand logo, favicon, or partner image
 * directly to Supabase Storage and returns its public URL.
 */
export async function uploadImageToSupabaseStorage(
  file: File,
  folder: 'products' | 'branding' | 'couriers' = 'products'
): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase Storage is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
    );
  }

  const bucket =
    getResolvedPublicApiConfig().supabaseStorageBucket || PRODUCT_IMAGES_BUCKET;

  const safeExt =
    file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') ||
    'jpg';
  const cleanBase = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .slice(0, 36);
  const filePath = `${folder}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}-${cleanBase || 'image'}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'image/jpeg',
    });

  if (uploadError) {
    throw new Error('Unable to upload media file. Please try again.');
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error('Unable to generate public media URL.');
  }

  return data.publicUrl;
}
