import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  CustomLabels,
  DEFAULT_PLATFORM_BRANDING,
  PlatformBranding,
} from '../types/branding';
import {
  applyBrandingToDocument,
  brandingService,
  loadCachedBranding,
} from '../services/brandingService';

interface BrandingContextValue {
  branding: PlatformBranding;
  labels: CustomLabels;
  isLoading: boolean;
  isSaving: boolean;
  source: 'supabase' | 'cache';
  effectiveLogoUrl: string;
  previewBranding: (next: PlatformBranding) => void;
  saveBranding: (next: PlatformBranding) => Promise<{
    branding: PlatformBranding;
    savedToSupabase: boolean;
    warning?: string;
  }>;
  resetBranding: () => Promise<{
    branding: PlatformBranding;
    savedToSupabase: boolean;
    warning?: string;
  }>;
  refreshBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [branding, setBranding] = useState<PlatformBranding>(() => {
    const initial = loadCachedBranding();
    applyBrandingToDocument(initial);
    return initial;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [source, setSource] = useState<'supabase' | 'cache'>('cache');

  const refreshBranding = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await brandingService.fetchPlatformBranding();
      setBranding(res.branding);
      setSource(res.source);
      applyBrandingToDocument(res.branding);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBranding();
    const unsubscribe = brandingService.subscribeToBrandingChanges((next) => {
      setBranding(next);
      setSource('supabase');
    });
    return () => unsubscribe();
  }, [refreshBranding]);

  const previewBranding = useCallback((next: PlatformBranding) => {
    setBranding(next);
    applyBrandingToDocument(next);
  }, []);

  const saveBranding = useCallback(async (next: PlatformBranding) => {
    setIsSaving(true);
    try {
      const res = await brandingService.savePlatformBranding(next);
      setBranding(res.branding);
      if (res.savedToSupabase) {
        setSource('supabase');
      }
      return res;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const resetBranding = useCallback(async () => {
    return saveBranding({
      ...DEFAULT_PLATFORM_BRANDING,
      customLabels: { ...DEFAULT_PLATFORM_BRANDING.customLabels },
      publicApiConfig: { ...DEFAULT_PLATFORM_BRANDING.publicApiConfig },
    });
  }, [saveBranding]);

  const effectiveLogoUrl = useMemo(() => {
    if (branding.defaultThemeMode === 'dark' && branding.darkLogoUrl) {
      return branding.darkLogoUrl;
    }
    return branding.logoUrl || '';
  }, [branding.defaultThemeMode, branding.darkLogoUrl, branding.logoUrl]);

  const value = useMemo<BrandingContextValue>(
    () => ({
      branding,
      labels: branding.customLabels,
      isLoading,
      isSaving,
      source,
      effectiveLogoUrl,
      previewBranding,
      saveBranding,
      resetBranding,
      refreshBranding,
    }),
    [
      branding,
      isLoading,
      isSaving,
      source,
      effectiveLogoUrl,
      previewBranding,
      saveBranding,
      resetBranding,
      refreshBranding,
    ]
  );

  return (
    <BrandingContext.Provider value={value}>
      {children}
    </BrandingContext.Provider>
  );
};

export function useBranding(): BrandingContextValue {
  const ctx = useContext(BrandingContext);
  if (!ctx) {
    return {
      branding: DEFAULT_PLATFORM_BRANDING,
      labels: DEFAULT_PLATFORM_BRANDING.customLabels,
      isLoading: false,
      isSaving: false,
      source: 'cache',
      effectiveLogoUrl: '',
      previewBranding: () => {},
      saveBranding: async (next) => ({
        branding: next,
        savedToSupabase: false,
      }),
      resetBranding: async () => ({
        branding: DEFAULT_PLATFORM_BRANDING,
        savedToSupabase: false,
      }),
      refreshBranding: async () => {},
    };
  }
  return ctx;
}
