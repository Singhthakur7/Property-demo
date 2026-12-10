/**
 * Centralized Application & External API Configuration
 * ----------------------------------------------------
 * All external service keys and endpoints are read exclusively from environment
 * variables (`VITE_*` / `NEXT_PUBLIC_*`) in this single module so cloning or
 * re-deploying this White-Label Property Marketplace takes under a minute.
 *
 * SECURITY RULE:
 * - Only PUBLIC / CLIENT-SAFE keys belong here.
 * - Server-only secrets (SUPABASE_SERVICE_ROLE_KEY, MESSAGECENTRAL_AUTH_TOKEN,
 *   ONESIGNAL_REST_API_KEY, CLOUDINARY_API_SECRET, ZEGOCLOUD_SERVER_SECRET)
 *   must ONLY be read inside `/api/*` serverless routes from `process.env`.
 */

import { PublicApiConfig } from '../types/branding';

function readEnv(...keys: string[]): string {
  for (const key of keys) {
    try {
      const metaEnv = (
        import.meta as unknown as { env?: Record<string, string | undefined> }
      )?.env;
      const val = metaEnv?.[key];
      if (typeof val === 'string' && val.trim() !== '') {
        return val.trim();
      }
    } catch {
      // ignore in non-Vite runtimes
    }
    try {
      if (typeof process !== 'undefined' && process.env) {
        const val = process.env[key];
        if (typeof val === 'string' && val.trim() !== '') {
          return val.trim();
        }
      }
    } catch {
      // ignore in browser runtimes
    }
  }
  return '';
}

function isPlaceholder(value: string): boolean {
  if (!value) return true;
  const upper = value.toUpperCase();
  return (
    upper.startsWith('PASTE_YOUR_') ||
    upper.startsWith('YOUR_') ||
    upper.startsWith('MY_') ||
    upper.includes('EXAMPLE.COM') ||
    upper === 'REPLACE_ME'
  );
}

const supabaseUrl = readEnv('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
const supabaseAnonKey = readEnv(
  'VITE_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'
);
const supabaseStorageBucket =
  readEnv('VITE_SUPABASE_STORAGE_BUCKET', 'NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET') ||
  'product-images';

const otpProvider =
  readEnv('VITE_OTP_PROVIDER', 'NEXT_PUBLIC_OTP_PROVIDER') || 'MessageCentral';
const otpApiKey = readEnv('VITE_OTP_API_KEY', 'NEXT_PUBLIC_OTP_API_KEY');
const otpCustomerId = readEnv(
  'VITE_MESSAGECENTRAL_CUSTOMER_ID',
  'NEXT_PUBLIC_MESSAGECENTRAL_CUSTOMER_ID'
);

const firebaseChat = {
  apiKey: readEnv('VITE_FIREBASE_API_KEY', 'NEXT_PUBLIC_FIREBASE_API_KEY'),
  authDomain: readEnv(
    'VITE_FIREBASE_AUTH_DOMAIN',
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN'
  ),
  databaseURL: readEnv(
    'VITE_FIREBASE_DATABASE_URL',
    'NEXT_PUBLIC_FIREBASE_DATABASE_URL'
  ),
  projectId: readEnv(
    'VITE_FIREBASE_PROJECT_ID',
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID'
  ),
  storageBucket: readEnv(
    'VITE_FIREBASE_STORAGE_BUCKET',
    'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET'
  ),
  messagingSenderId: readEnv(
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'
  ),
  appId: readEnv('VITE_FIREBASE_APP_ID', 'NEXT_PUBLIC_FIREBASE_APP_ID'),
};

const isFirebaseChatConfigured = Boolean(
  !isPlaceholder(firebaseChat.apiKey) &&
    !isPlaceholder(firebaseChat.databaseURL) &&
    !isPlaceholder(firebaseChat.projectId)
);

const zegoAppId = readEnv(
  'VITE_ZEGO_APP_ID',
  'VITE_ZEGOCLOUD_APP_ID',
  'NEXT_PUBLIC_ZEGO_APP_ID',
  'NEXT_PUBLIC_ZEGOCLOUD_APP_ID'
);
const zegoServerSecret = readEnv(
  'VITE_ZEGO_SERVER_SECRET',
  'VITE_ZEGOCLOUD_SERVER_SECRET',
  'NEXT_PUBLIC_ZEGO_SERVER_SECRET',
  'ZEGOCLOUD_SERVER_SECRET'
);
const zegoTokenEndpoint =
  readEnv(
    'VITE_ZEGOCLOUD_TOKEN_ENDPOINT',
    'NEXT_PUBLIC_ZEGOCLOUD_TOKEN_ENDPOINT'
  ) || '/api/zego-token';

const oneSignalAppId = readEnv(
  'VITE_ONESIGNAL_APP_ID',
  'NEXT_PUBLIC_ONESIGNAL_APP_ID'
);

const cloudinaryCloudName = readEnv(
  'VITE_CLOUDINARY_CLOUD_NAME',
  'NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME'
);
const cloudinaryUploadPreset = readEnv(
  'VITE_CLOUDINARY_UPLOAD_PRESET',
  'NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET'
);

const appUrl = readEnv('VITE_APP_URL', 'NEXT_PUBLIC_APP_URL');

export const appConfig = {
  brand: {
    defaultName: 'Property',
    defaultShortName: 'Property',
    defaultTagline: 'Verified Real Estate & Property Marketplace',
    defaultLocation: 'India',
    defaultAddress: 'Business Hub, Sector 18, India',
    defaultEmail: 'support@property.com',
    defaultPhone: '+91 98765 43210',
    defaultWhatsapp: '919876543210',
    appUrl,
  },

  superAdmin: {
    email:
      readEnv('VITE_SUPER_ADMIN_EMAIL', 'NEXT_PUBLIC_SUPER_ADMIN_EMAIL') ||
      'admin@property.com',
    password:
      readEnv('VITE_SUPER_ADMIN_PASSWORD', 'NEXT_PUBLIC_SUPER_ADMIN_PASSWORD') ||
      'Admin@2026',
  },

  supabase: {
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    storageBucket: supabaseStorageBucket,
    isConfigured: Boolean(
      !isPlaceholder(supabaseUrl) &&
        supabaseUrl.startsWith('https://') &&
        !isPlaceholder(supabaseAnonKey)
    ),
  },

  smsOtp: {
    provider: otpProvider,
    apiKey: otpApiKey,
    customerId: otpCustomerId,
    sendEndpoint: '/api/send-otp',
    verifyEndpoint: '/api/verify-otp',
    isConfigured: Boolean(
      !isPlaceholder(otpCustomerId) || !isPlaceholder(otpApiKey)
    ),
  },

  firebaseChat: {
    ...firebaseChat,
    isConfigured: isFirebaseChatConfigured,
  },

  zegocloud: {
    appId: zegoAppId,
    serverSecret: zegoServerSecret,
    tokenEndpoint: zegoTokenEndpoint,
    isConfigured: Boolean(
      !isPlaceholder(zegoAppId) &&
        Number(zegoAppId) > 0 &&
        !isPlaceholder(zegoServerSecret)
    ),
  },

  pushNotifications: {
    provider: 'OneSignal',
    oneSignalAppId,
    sendEndpoint: '/api/send-notification',
    serviceWorkerPath: 'OneSignalSDKWorker.js',
    isConfigured: Boolean(!isPlaceholder(oneSignalAppId)),
  },

  mediaUpload: {
    supabaseBucket: supabaseStorageBucket,
    cloudinaryCloudName,
    cloudinaryUploadPreset,
    maxVideoMb: 25,
    isCloudinaryConfigured: Boolean(
      !isPlaceholder(cloudinaryCloudName) &&
        !isPlaceholder(cloudinaryUploadPreset)
    ),
  },

  storageKeys: {
    brandingCache: 'property_platform_branding_v1',
    storeSession: 'property_marketplace_session_v1',
    splashShown: 'property_splash_shown_v1',
    courierCache: 'property_courier_partners_v1',
    superAdminSession: 'property_super_admin_session_v1',
    vendorAdminSession: 'property_agent_admin_session_v1',
    customerAuthSession: 'property_buyer_auth_session_v1',
  },
} as const;

/**
 * Runtime non-secret public API overrides saved in `platform_branding.public_api_config`
 * fall back cleanly to environment variables from `appConfig`.
 */
let runtimePublicApiOverride: Partial<PublicApiConfig> = {};

export function setRuntimePublicApiConfig(
  override?: Partial<PublicApiConfig> | null
): void {
  runtimePublicApiOverride = override ? { ...override } : {};
}

export function getResolvedPublicApiConfig(): {
  supabaseStorageBucket: string;
  otpProviderName: string;
  oneSignalAppId: string;
  zegocloudAppId: string;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  mediaUploadProvider: 'supabase' | 'cloudinary';
  firebaseChatEnabled: boolean;
  zegocloudEnabled: boolean;
  pushNotificationsEnabled: boolean;
} {
  return {
    supabaseStorageBucket:
      runtimePublicApiOverride.supabaseStorageBucket?.trim() ||
      appConfig.supabase.storageBucket,
    otpProviderName:
      runtimePublicApiOverride.otpProviderName?.trim() ||
      appConfig.smsOtp.provider,
    oneSignalAppId:
      runtimePublicApiOverride.oneSignalAppId?.trim() ||
      appConfig.pushNotifications.oneSignalAppId,
    zegocloudAppId:
      runtimePublicApiOverride.zegocloudAppId?.trim() ||
      appConfig.zegocloud.appId,
    cloudinaryCloudName:
      runtimePublicApiOverride.cloudinaryCloudName?.trim() ||
      appConfig.mediaUpload.cloudinaryCloudName,
    cloudinaryUploadPreset:
      runtimePublicApiOverride.cloudinaryUploadPreset?.trim() ||
      appConfig.mediaUpload.cloudinaryUploadPreset,
    mediaUploadProvider:
      runtimePublicApiOverride.mediaUploadProvider || 'supabase',
    firebaseChatEnabled: Boolean(
      runtimePublicApiOverride.firebaseChatEnabled ??
        appConfig.firebaseChat.isConfigured
    ),
    zegocloudEnabled: Boolean(
      runtimePublicApiOverride.zegocloudEnabled ??
        appConfig.zegocloud.isConfigured
    ),
    pushNotificationsEnabled: Boolean(
      runtimePublicApiOverride.pushNotificationsEnabled ?? true
    ),
  };
}
