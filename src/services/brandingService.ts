import {
  ButtonRadiusOption,
  CustomLabels,
  DEFAULT_CUSTOM_LABELS,
  DEFAULT_PLATFORM_BRANDING,
  DEFAULT_PUBLIC_API_CONFIG,
  FONT_FAMILY_OPTIONS,
  FontFamilyOption,
  PlatformBranding,
  PublicApiConfig,
  ThemeModeOption,
} from '../types/branding';
import { appConfig, setRuntimePublicApiConfig } from '../config/appConfig';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const CACHE_KEY = appConfig.storageKeys.brandingCache;
const VALID_RADII: ButtonRadiusOption[] = ['sharp', 'rounded', 'pill'];
const VALID_MODES: ThemeModeOption[] = ['light', 'dark'];
const VALID_FONTS = new Set<string>(FONT_FAMILY_OPTIONS.map((f) => f.value));

function safeHex(val: unknown, fallback: string): string {
  const s = String(val || '').trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s : fallback;
}

function normalizeCustomLabels(raw: unknown): CustomLabels {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const merged: CustomLabels = { ...DEFAULT_CUSTOM_LABELS };
  (Object.keys(DEFAULT_CUSTOM_LABELS) as Array<keyof CustomLabels>).forEach(
    (key) => {
      const candidate = obj[key];
      if (typeof candidate === 'string' && candidate.trim() !== '') {
        merged[key] = candidate.trim();
      }
    }
  );
  return merged;
}

function normalizePublicApiConfig(raw: unknown): PublicApiConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    supabaseStorageBucket:
      typeof obj.supabaseStorageBucket === 'string' &&
      obj.supabaseStorageBucket.trim()
        ? obj.supabaseStorageBucket.trim()
        : DEFAULT_PUBLIC_API_CONFIG.supabaseStorageBucket,
    otpProviderName:
      typeof obj.otpProviderName === 'string' && obj.otpProviderName.trim()
        ? obj.otpProviderName.trim()
        : DEFAULT_PUBLIC_API_CONFIG.otpProviderName,
    firebaseChatEnabled: Boolean(
      obj.firebaseChatEnabled ?? DEFAULT_PUBLIC_API_CONFIG.firebaseChatEnabled
    ),
    zegocloudAppId:
      typeof obj.zegocloudAppId === 'string' ? obj.zegocloudAppId.trim() : '',
    zegocloudEnabled: Boolean(
      obj.zegocloudEnabled ?? DEFAULT_PUBLIC_API_CONFIG.zegocloudEnabled
    ),
    oneSignalAppId:
      typeof obj.oneSignalAppId === 'string' ? obj.oneSignalAppId.trim() : '',
    pushNotificationsEnabled: Boolean(
      obj.pushNotificationsEnabled ??
        DEFAULT_PUBLIC_API_CONFIG.pushNotificationsEnabled
    ),
    cloudinaryCloudName:
      typeof obj.cloudinaryCloudName === 'string'
        ? obj.cloudinaryCloudName.trim()
        : '',
    cloudinaryUploadPreset:
      typeof obj.cloudinaryUploadPreset === 'string'
        ? obj.cloudinaryUploadPreset.trim()
        : '',
    mediaUploadProvider:
      obj.mediaUploadProvider === 'cloudinary' ? 'cloudinary' : 'supabase',
    allowUserListings: Boolean(
      obj.allowUserListings ?? DEFAULT_PUBLIC_API_CONFIG.allowUserListings ?? true
    ),
  };
}

export function mapDbRowToPlatformBranding(
  row?: Record<string, unknown> | null
): PlatformBranding {
  if (!row) return { ...DEFAULT_PLATFORM_BRANDING };

  const rawRadius = String(row.button_radius || '').toLowerCase();
  const buttonRadius: ButtonRadiusOption = VALID_RADII.includes(
    rawRadius as ButtonRadiusOption
  )
    ? (rawRadius as ButtonRadiusOption)
    : DEFAULT_PLATFORM_BRANDING.buttonRadius;

  const rawMode = String(row.default_theme_mode || '').toLowerCase();
  const defaultThemeMode: ThemeModeOption = VALID_MODES.includes(
    rawMode as ThemeModeOption
  )
    ? (rawMode as ThemeModeOption)
    : DEFAULT_PLATFORM_BRANDING.defaultThemeMode;

  const rawFont = String(row.font_family || '').trim();
  const fontFamily: FontFamilyOption = VALID_FONTS.has(rawFont)
    ? (rawFont as FontFamilyOption)
    : DEFAULT_PLATFORM_BRANDING.fontFamily;

  const publicApiConfig = normalizePublicApiConfig(row.public_api_config);
  const allowUserListings =
    typeof row.allow_user_listings === 'boolean'
      ? row.allow_user_listings
      : typeof publicApiConfig.allowUserListings === 'boolean'
        ? publicApiConfig.allowUserListings
        : DEFAULT_PLATFORM_BRANDING.allowUserListings;

  return {
    id: Number(row.id ?? 1),
    appName:
      String(row.app_name || '').trim() || DEFAULT_PLATFORM_BRANDING.appName,
    shortName:
      String(row.short_name || '').trim() ||
      DEFAULT_PLATFORM_BRANDING.shortName,
    tagline:
      String(row.tagline || '').trim() || DEFAULT_PLATFORM_BRANDING.tagline,
    logoUrl: String(row.logo_url || '').trim(),
    darkLogoUrl: String(row.dark_logo_url || '').trim(),
    faviconUrl:
      String(row.favicon_url || '').trim() ||
      DEFAULT_PLATFORM_BRANDING.faviconUrl,
    splashText:
      String(row.splash_text || '').trim() ||
      DEFAULT_PLATFORM_BRANDING.splashText,
    copyrightText:
      String(row.copyright_text || '').trim() ||
      DEFAULT_PLATFORM_BRANDING.copyrightText,
    allowUserListings,
    primaryColor: safeHex(
      row.primary_color,
      DEFAULT_PLATFORM_BRANDING.primaryColor
    ),
    secondaryColor: safeHex(
      row.secondary_color,
      DEFAULT_PLATFORM_BRANDING.secondaryColor
    ),
    accentColor: safeHex(
      row.accent_color,
      DEFAULT_PLATFORM_BRANDING.accentColor
    ),
    backgroundColor: safeHex(
      row.background_color,
      DEFAULT_PLATFORM_BRANDING.backgroundColor
    ),
    cardSurfaceColor: safeHex(
      row.card_surface_color,
      DEFAULT_PLATFORM_BRANDING.cardSurfaceColor
    ),
    textColor: safeHex(row.text_color, DEFAULT_PLATFORM_BRANDING.textColor),
    buttonRadius,
    fontFamily,
    defaultThemeMode,
    customLabels: normalizeCustomLabels(row.custom_labels),
    publicApiConfig: {
      ...publicApiConfig,
      allowUserListings,
    },
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function mapPlatformBrandingToDbRow(branding: PlatformBranding) {
  const allowUserListings = Boolean(branding.allowUserListings ?? true);
  return {
    id: 1,
    app_name: branding.appName.trim() || DEFAULT_PLATFORM_BRANDING.appName,
    short_name:
      branding.shortName.trim() ||
      branding.appName.trim() ||
      DEFAULT_PLATFORM_BRANDING.shortName,
    tagline: branding.tagline.trim() || DEFAULT_PLATFORM_BRANDING.tagline,
    logo_url: branding.logoUrl.trim(),
    dark_logo_url: branding.darkLogoUrl.trim(),
    favicon_url: branding.faviconUrl.trim() || '/icon.svg',
    splash_text:
      branding.splashText.trim() || DEFAULT_PLATFORM_BRANDING.splashText,
    copyright_text:
      branding.copyrightText.trim() || DEFAULT_PLATFORM_BRANDING.copyrightText,
    allow_user_listings: allowUserListings,
    primary_color: safeHex(
      branding.primaryColor,
      DEFAULT_PLATFORM_BRANDING.primaryColor
    ),
    secondary_color: safeHex(
      branding.secondaryColor,
      DEFAULT_PLATFORM_BRANDING.secondaryColor
    ),
    accent_color: safeHex(
      branding.accentColor,
      DEFAULT_PLATFORM_BRANDING.accentColor
    ),
    background_color: safeHex(
      branding.backgroundColor,
      DEFAULT_PLATFORM_BRANDING.backgroundColor
    ),
    card_surface_color: safeHex(
      branding.cardSurfaceColor,
      DEFAULT_PLATFORM_BRANDING.cardSurfaceColor
    ),
    text_color: safeHex(
      branding.textColor,
      DEFAULT_PLATFORM_BRANDING.textColor
    ),
    button_radius: branding.buttonRadius,
    font_family: branding.fontFamily,
    default_theme_mode: branding.defaultThemeMode,
    custom_labels: branding.customLabels,
    public_api_config: {
      ...branding.publicApiConfig,
      allowUserListings,
    },
    updated_at: new Date().toISOString(),
  };
}

export function loadCachedBranding(): PlatformBranding {
  if (typeof window === 'undefined') return { ...DEFAULT_PLATFORM_BRANDING };
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...DEFAULT_PLATFORM_BRANDING };
    const parsed = JSON.parse(raw) as Partial<PlatformBranding>;
    return {
      ...DEFAULT_PLATFORM_BRANDING,
      ...parsed,
      customLabels: normalizeCustomLabels(parsed.customLabels),
      publicApiConfig: normalizePublicApiConfig(parsed.publicApiConfig),
    };
  } catch {
    return { ...DEFAULT_PLATFORM_BRANDING };
  }
}

export function saveCachedBranding(branding: PlatformBranding): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(branding));
  } catch {
    // ignore quota / private mode
  }
}

function ensureGoogleFontLoaded(fontFamily: FontFamilyOption): void {
  if (typeof document === 'undefined') return;
  const meta = FONT_FAMILY_OPTIONS.find((f) => f.value === fontFamily);
  if (!meta) return;
  const linkId = `wl-font-${meta.value.toLowerCase().replace(/\s+/g, '-')}`;
  if (document.getElementById(linkId)) return;
  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${meta.googleQuery}&display=swap`;
  document.head.appendChild(link);
}

/**
 * Applies the active White-Label Branding & Theme immediately to `:root` CSS variables,
 * `document.documentElement` dark mode class, `document.title`, favicon, and theme-color meta.
 */
export function applyBrandingToDocument(branding: PlatformBranding): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const btnRadiusMap: Record<ButtonRadiusOption, string> = {
    sharp: '4px',
    rounded: '12px',
    pill: '9999px',
  };
  const cardRadiusMap: Record<ButtonRadiusOption, string> = {
    sharp: '6px',
    rounded: '16px',
    pill: '22px',
  };

  root.style.setProperty('--brand-primary', branding.primaryColor);
  root.style.setProperty('--brand-secondary', branding.secondaryColor);
  root.style.setProperty('--brand-accent', branding.accentColor);
  root.style.setProperty('--brand-bg', branding.backgroundColor);
  root.style.setProperty('--brand-surface', branding.cardSurfaceColor);
  root.style.setProperty('--brand-text', branding.textColor);
  root.style.setProperty(
    '--brand-btn-radius',
    btnRadiusMap[branding.buttonRadius] || '12px'
  );
  root.style.setProperty(
    '--brand-card-radius',
    cardRadiusMap[branding.buttonRadius] || '16px'
  );
  root.style.setProperty(
    '--brand-font-family',
    `"${branding.fontFamily}", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
  );

  if (branding.defaultThemeMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  ensureGoogleFontLoaded(branding.fontFamily);

  // Sync runtime public API configuration
  setRuntimePublicApiConfig(branding.publicApiConfig);

  // Update <title>
  const appTitle = branding.tagline
    ? `${branding.appName} — ${branding.tagline}`
    : branding.appName;
  document.title = appTitle;

  // Update <meta name="theme-color">
  let themeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (!themeMeta) {
    themeMeta = document.createElement('meta');
    themeMeta.name = 'theme-color';
    document.head.appendChild(themeMeta);
  }
  themeMeta.content = branding.primaryColor;

  // Update <link rel="icon">
  if (branding.faviconUrl) {
    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = branding.faviconUrl;
  }
}

export const brandingService = {
  async fetchPlatformBranding(): Promise<{
    branding: PlatformBranding;
    source: 'supabase' | 'cache';
  }> {
    const cached = loadCachedBranding();
    if (!isSupabaseConfigured) {
      return { branding: cached, source: 'cache' };
    }

    try {
      const { data, error } = await supabase
        .from('platform_branding')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (error || !data) {
        return { branding: cached, source: 'cache' };
      }

      const mapped = mapDbRowToPlatformBranding(
        data as Record<string, unknown>
      );
      saveCachedBranding(mapped);
      return { branding: mapped, source: 'supabase' };
    } catch {
      return { branding: cached, source: 'cache' };
    }
  },

  async savePlatformBranding(branding: PlatformBranding): Promise<{
    branding: PlatformBranding;
    savedToSupabase: boolean;
    warning?: string;
  }> {
    const normalized: PlatformBranding = {
      ...branding,
      id: 1,
      updatedAt: new Date().toISOString(),
    };

    // Always persist locally and apply to DOM immediately for instant feedback
    saveCachedBranding(normalized);
    applyBrandingToDocument(normalized);

    if (!isSupabaseConfigured) {
      return {
        branding: normalized,
        savedToSupabase: false,
        warning:
          'Saved locally for live preview. Configure Supabase env vars and run the platform_branding SQL migration to persist across devices.',
      };
    }

    try {
      const payload = mapPlatformBrandingToDbRow(normalized);
      let { error } = await supabase
        .from('platform_branding')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        const { allow_user_listings: _omit, ...legacyPayload } = payload;
        const retry = await supabase
          .from('platform_branding')
          .upsert(legacyPayload, { onConflict: 'id' });
        error = retry.error;
      }

      if (error) {
        return {
          branding: normalized,
          savedToSupabase: false,
          warning:
            'Applied live locally, but Supabase table `platform_branding` returned an error. Run the SQL migration in Supabase SQL Editor.',
        };
      }

      return { branding: normalized, savedToSupabase: true };
    } catch {
      return {
        branding: normalized,
        savedToSupabase: false,
        warning:
          'Applied live locally, but could not reach Supabase right now.',
      };
    }
  },

  subscribeToBrandingChanges(
    onUpdate: (branding: PlatformBranding) => void
  ): () => void {
    if (!isSupabaseConfigured) {
      return () => {};
    }

    const channel = supabase
      .channel('property-platform-branding-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'platform_branding' },
        (payload) => {
          const nextRow = (payload.new || null) as Record<
            string,
            unknown
          > | null;
          if (nextRow) {
            const mapped = mapDbRowToPlatformBranding(nextRow);
            saveCachedBranding(mapped);
            applyBrandingToDocument(mapped);
            onUpdate(mapped);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
