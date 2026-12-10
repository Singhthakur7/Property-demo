import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Database,
  Eye,
  Globe,
  ImagePlus,
  Loader2,
  Moon,
  Palette,
  PlusCircle,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import {
  ButtonRadiusOption,
  CustomLabels,
  DEFAULT_PLATFORM_BRANDING,
  FONT_FAMILY_OPTIONS,
  FontFamilyOption,
  PlatformBranding,
  THEME_PRESETS,
  ThemeModeOption,
  ThemePreset,
} from '../types/branding';
import { uploadImageToSupabaseStorage } from '../lib/supabaseClient';
import { marketplaceService } from '../services/marketplaceService';

interface WhiteLabelBrandingTabProps {
  onShowToast: (text: string, type?: 'success' | 'info' | 'error') => void;
  onSyncLegacySettings?: (branding: PlatformBranding) => Promise<void> | void;
}

type EditorSection = 'identity' | 'theme' | 'labels';

const RADIUS_OPTIONS: Array<{
  value: ButtonRadiusOption;
  label: string;
  previewClass: string;
  px: string;
}> = [
  { value: 'sharp', label: 'Sharp', previewClass: 'rounded-[4px]', px: '4px' },
  { value: 'rounded', label: 'Rounded', previewClass: 'rounded-xl', px: '12px' },
  { value: 'pill', label: 'Pill', previewClass: 'rounded-full', px: '9999px' },
];

export const WhiteLabelBrandingTab: React.FC<WhiteLabelBrandingTabProps> = ({
  onShowToast,
  onSyncLegacySettings,
}) => {
  const {
    branding,
    source,
    isSaving,
    previewBranding,
    saveBranding,
    resetBranding,
  } = useBranding();

  const [activeSection, setActiveSection] = useState<EditorSection>('identity');
  const [draft, setDraft] = useState<PlatformBranding>(() => ({
    ...branding,
    customLabels: { ...branding.customLabels },
    publicApiConfig: { ...branding.publicApiConfig },
  }));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [uploadingField, setUploadingField] = useState<
    'logoUrl' | 'darkLogoUrl' | 'faviconUrl' | null
  >(null);
  const [clearingDemo, setClearingDemo] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const darkLogoInputRef = useRef<HTMLInputElement | null>(null);
  const faviconInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!hasUnsavedChanges) {
      setDraft({
        ...branding,
        customLabels: { ...branding.customLabels },
        publicApiConfig: { ...branding.publicApiConfig },
      });
    }
  }, [branding, hasUnsavedChanges]);

  const updateField = <K extends keyof PlatformBranding>(
    key: K,
    value: PlatformBranding[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setHasUnsavedChanges(true);
  };

  const handleToggleAllowUserListings = async (nextAllowed: boolean) => {
    const nextDraft: PlatformBranding = {
      ...draft,
      allowUserListings: nextAllowed,
      publicApiConfig: {
        ...draft.publicApiConfig,
        allowUserListings: nextAllowed,
      },
    };
    setDraft(nextDraft);
    previewBranding(nextDraft);
    try {
      await saveBranding(nextDraft);
      setHasUnsavedChanges(false);
      onShowToast(
        nextAllowed
          ? 'OLX-Style User Listings enabled: Normal users can now post properties (+ Post Property visible).'
          : 'User Listings disabled: Only Admin & authorized agents can post properties.',
        'success'
      );
    } catch {
      setHasUnsavedChanges(true);
    }
  };

  const handleClearDemoProperties = async () => {
    setClearingDemo(true);
    try {
      const res = await marketplaceService.clearDemoProperties();
      onShowToast(
        `All demo listings cleared (${res.clearedCount} sample listings removed).`,
        'success'
      );
    } catch (err) {
      onShowToast(
        err instanceof Error
          ? err.message
          : 'Could not clear demo properties.',
        'error'
      );
    } finally {
      setClearingDemo(false);
    }
  };

  const updateLabel = <K extends keyof CustomLabels>(
    key: K,
    value: CustomLabels[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      customLabels: {
        ...prev.customLabels,
        [key]: value,
      },
    }));
    setHasUnsavedChanges(true);
  };

  const applyPreset = (preset: ThemePreset) => {
    const next: PlatformBranding = {
      ...draft,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      accentColor: preset.accentColor,
      backgroundColor: preset.backgroundColor,
      cardSurfaceColor: preset.cardSurfaceColor,
      textColor: preset.textColor,
      defaultThemeMode: preset.defaultThemeMode,
      buttonRadius: preset.buttonRadius,
      fontFamily: preset.fontFamily,
    };
    setDraft(next);
    setHasUnsavedChanges(true);
    previewBranding(next);
    onShowToast(`Applied "${preset.name}" palette preview`, 'info');
  };

  const handleImageUpload = async (
    field: 'logoUrl' | 'darkLogoUrl' | 'faviconUrl',
    file?: File
  ) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const publicUrl = await uploadImageToSupabaseStorage(file, 'branding');
      updateField(field, publicUrl);
      onShowToast('Brand asset uploaded cleanly.', 'success');
    } catch (err) {
      // Fall back to a data URL preview if storage bucket isn't ready yet
      try {
        const reader = new FileReader();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Read failed'));
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          updateField(field, dataUrl);
          onShowToast(
            'Loaded asset locally. Configure Supabase Storage bucket for CDN URLs.',
            'info'
          );
          return;
        }
      } catch {
        // ignore fallback read error
      }
      onShowToast(
        err instanceof Error ? err.message : 'Could not upload brand asset.',
        'error'
      );
    } finally {
      setUploadingField(null);
    }
  };

  const handleLivePreview = () => {
    previewBranding(draft);
    onShowToast('Live theme & branding applied to current browser session.', 'info');
  };

  const handleSave = async () => {
    try {
      const res = await saveBranding(draft);
      setHasUnsavedChanges(false);
      if (onSyncLegacySettings) {
        try {
          await onSyncLegacySettings(res.branding);
        } catch {
          // non-blocking legacy app_settings sync
        }
      }
      if (res.savedToSupabase) {
        onShowToast(
          'White-label branding saved to Supabase and applied globally.',
          'success'
        );
      } else {
        onShowToast(
          res.warning ||
            'Branding applied locally. Run the platform_branding SQL script in Supabase to persist across devices.',
          'info'
        );
      }
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : 'Failed to save branding.',
        'error'
      );
    }
  };

  const handleReset = async () => {
    const res = await resetBranding();
    setDraft({
      ...res.branding,
      customLabels: { ...res.branding.customLabels },
      publicApiConfig: { ...res.branding.publicApiConfig },
    });
    setHasUnsavedChanges(false);
    onShowToast('Restored default Property white-label branding.', 'info');
  };

  const previewBtnRadius =
    draft.buttonRadius === 'sharp'
      ? '4px'
      : draft.buttonRadius === 'pill'
      ? '9999px'
      : '12px';

  const previewCardRadius =
    draft.buttonRadius === 'sharp' ? '6px' : '16px';

  const previewLogo =
    draft.defaultThemeMode === 'dark' && draft.darkLogoUrl
      ? draft.darkLogoUrl
      : draft.logoUrl;

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-white tracking-tight">
              White-Label Branding &amp; Theme Engine
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                source === 'supabase'
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}
            >
              <Database size={12} />
              {source === 'supabase'
                ? 'Synced with Supabase'
                : 'Local Cache Active'}
            </span>
            {hasUnsavedChanges && (
              <span className="text-[11px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 rounded-full">
                Unsaved edits
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Customize brand identity, color tokens, typography, theme mode, and
            every storefront label live without touching code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLivePreview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Eye size={14} />
            Apply Preview
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RotateCcw size={14} />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-white transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 disabled:opacity-50"
            style={{ backgroundColor: draft.primaryColor || '#0F766E' }}
          >
            {isSaving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Save size={14} />
            )}
            {isSaving ? 'Saving...' : 'Save & Publish'}
          </button>
        </div>
      </div>

      {/* OLX-Style User Listing Master Toggle + 1-Click Demo Data Cleanup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-extrabold text-white">
                Allow Normal Users to Post Properties (OLX-Style Mode)
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {draft.allowUserListings
                ? 'ON — Normal users see "+ Post Property" in their navbar & profile to list their own properties.'
                : 'OFF — Only Admin & authorized agents can post listings; public "+ Post Property" is hidden.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.allowUserListings}
            onClick={() =>
              void handleToggleAllowUserListings(!draft.allowUserListings)
            }
            className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
              draft.allowUserListings ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                draft.allowUserListings ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
              <h3 className="text-sm font-extrabold text-white">
                1-Click Demo Data Cleanup
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Calls <code className="text-slate-300">clear_demo_properties()</code>{' '}
              to wipe all 10 sample demo listings in one click before going live.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleClearDemoProperties()}
            disabled={clearingDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {clearingDemo ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Trash2 size={14} />
            )}
            <span>Clear All Demo Listings</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        {(
          [
            { id: 'identity', label: 'Brand Identity & Assets', icon: Globe },
            { id: 'theme', label: 'Theme, Colors & Typography', icon: Palette },
            { id: 'labels', label: 'A-to-Z Labels & Contact', icon: Tag },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                active
                  ? 'bg-slate-100 text-slate-950 border-white'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Workspace: Editor + Sticky Live Storefront Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Controls (8 cols) */}
        <div className="xl:col-span-8 space-y-5">
          {/* SECTION 1: BRAND IDENTITY */}
          {activeSection === 'identity' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Brand Identity &amp; Metadata
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Updates header branding, browser tab title, favicon, splash
                  loader, and footer copyright immediately.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    App / Website Name
                  </label>
                  <input
                    type="text"
                    value={draft.appName}
                    onChange={(e) => updateField('appName', e.target.value)}
                    placeholder="Property"
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Short Name (Monogram / PWA)
                  </label>
                  <input
                    type="text"
                    value={draft.shortName}
                    onChange={(e) => updateField('shortName', e.target.value)}
                    placeholder="Property"
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Brand Tagline
                  </label>
                  <input
                    type="text"
                    value={draft.tagline}
                    onChange={(e) => updateField('tagline', e.target.value)}
                    placeholder="Verified Real Estate & Property Marketplace"
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    App Splash / Loader Text
                  </label>
                  <input
                    type="text"
                    value={draft.splashText}
                    onChange={(e) => updateField('splashText', e.target.value)}
                    placeholder="Discover verified properties & trusted agents"
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Copyright Footer Text
                  </label>
                  <input
                    type="text"
                    value={draft.copyrightText}
                    onChange={(e) =>
                      updateField('copyrightText', e.target.value)
                    }
                    placeholder="© 2026 Property Marketplace. All rights reserved."
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 space-y-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Logos &amp; Favicon
                </h4>

                {/* Header Logo */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(
                    [
                      {
                        field: 'logoUrl' as const,
                        label: 'Header Logo (Light Mode)',
                        hint: 'PNG / SVG transparent logo',
                        ref: logoInputRef,
                      },
                      {
                        field: 'darkLogoUrl' as const,
                        label: 'Dark-Mode Logo (Optional)',
                        hint: 'Light-colored logo for dark backgrounds',
                        ref: darkLogoInputRef,
                      },
                      {
                        field: 'faviconUrl' as const,
                        label: 'Browser Favicon URL',
                        hint: 'Square SVG / PNG icon (32x32+)',
                        ref: faviconInputRef,
                      },
                    ] as const
                  ).map((item) => {
                    const value = draft[item.field];
                    const uploading = uploadingField === item.field;
                    return (
                      <div
                        key={item.field}
                        className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-200">
                            {item.label}
                          </span>
                          <input
                            ref={item.ref}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleImageUpload(item.field, e.target.files?.[0])
                            }
                          />
                          <button
                            type="button"
                            onClick={() => item.ref.current?.click()}
                            disabled={uploading}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-700 whitespace-nowrap shrink-0"
                          >
                            {uploading ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Upload size={12} />
                            )}
                            Upload
                          </button>
                        </div>

                        <div className="h-14 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center overflow-hidden p-2">
                          {value ? (
                            <img
                              src={value}
                              alt={item.label}
                              className="max-h-10 max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                              <ImagePlus size={13} />
                              No asset set
                            </span>
                          )}
                        </div>

                        <input
                          type="text"
                          value={value}
                          onChange={(e) =>
                            updateField(item.field, e.target.value)
                          }
                          placeholder={item.hint}
                          className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-slate-600"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: THEME, COLORS & TYPOGRAPHY */}
          {activeSection === 'theme' && (
            <div className="space-y-5">
              {/* One-Click Presets */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Sparkles size={15} className="text-amber-400" />
                      One-Click Theme Presets
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Instantly switch palettes, surfaces, radius, and fonts,
                      then fine-tune any token below.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {THEME_PRESETS.map((preset) => {
                    const isSelected =
                      draft.primaryColor.toLowerCase() ===
                        preset.primaryColor.toLowerCase() &&
                      draft.backgroundColor.toLowerCase() ===
                        preset.backgroundColor.toLowerCase() &&
                      draft.defaultThemeMode === preset.defaultThemeMode;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`text-left p-3.5 rounded-xl border transition-colors ${
                          isSelected
                            ? 'bg-slate-800 border-white/60'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-extrabold text-white">
                            {preset.name}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {preset.defaultThemeMode}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mb-2">
                          {[
                            preset.primaryColor,
                            preset.secondaryColor,
                            preset.accentColor,
                            preset.backgroundColor,
                            preset.cardSurfaceColor,
                          ].map((hex, i) => (
                            <span
                              key={`${preset.id}-${i}`}
                              className="w-5 h-5 rounded-md border border-white/15 shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Color Pickers */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-white">
                  Custom Color Tokens (CSS Variables)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {(
                    [
                      {
                        key: 'primaryColor' as const,
                        label: 'Primary Color',
                        cssVar: '--brand-primary',
                      },
                      {
                        key: 'secondaryColor' as const,
                        label: 'Secondary Color',
                        cssVar: '--brand-secondary',
                      },
                      {
                        key: 'accentColor' as const,
                        label: 'Accent Color',
                        cssVar: '--brand-accent',
                      },
                      {
                        key: 'backgroundColor' as const,
                        label: 'Background Canvas',
                        cssVar: '--brand-bg',
                      },
                      {
                        key: 'cardSurfaceColor' as const,
                        label: 'Card Surface Color',
                        cssVar: '--brand-surface',
                      },
                      {
                        key: 'textColor' as const,
                        label: 'Primary Text Color',
                        cssVar: '--brand-text',
                      },
                    ] as const
                  ).map((token) => (
                    <div
                      key={token.key}
                      className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200">
                          {token.label}
                        </span>
                        <code className="text-[10px] text-slate-500 font-mono">
                          {token.cssVar}
                        </code>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={draft[token.key]}
                          onChange={(e) =>
                            updateField(token.key, e.target.value)
                          }
                          className="w-10 h-9 rounded-lg border border-slate-700 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={draft[token.key]}
                          onChange={(e) =>
                            updateField(token.key, e.target.value)
                          }
                          className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-white uppercase focus:outline-none focus:border-slate-600"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Typography, Button Radius & Default Theme Mode */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Font Family */}
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <Type size={14} className="text-slate-400" />
                    Font Family
                  </label>
                  <select
                    value={draft.fontFamily}
                    onChange={(e) =>
                      updateField(
                        'fontFamily',
                        e.target.value as FontFamilyOption
                      )
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-white focus:outline-none focus:border-slate-500"
                  >
                    {FONT_FAMILY_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label} ({f.category})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500">
                    Loaded automatically from Google Fonts on app launch.
                  </p>
                </div>

                {/* Button Border Radius */}
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-slate-200">
                    Button Border Radius
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {RADIUS_OPTIONS.map((opt) => {
                      const active = draft.buttonRadius === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateField('buttonRadius', opt.value)}
                          className={`py-2 px-2 text-xs font-bold border transition-colors ${
                            opt.previewClass
                          } ${
                            active
                              ? 'bg-white text-slate-950 border-white'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Default Theme Mode */}
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-slate-200">
                    Default Theme Mode
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { value: 'light', label: 'Light', icon: Sun },
                        { value: 'dark', label: 'Dark', icon: Moon },
                      ] as Array<{
                        value: ThemeModeOption;
                        label: string;
                        icon: typeof Sun;
                      }>
                    ).map((mode) => {
                      const Icon = mode.icon;
                      const active = draft.defaultThemeMode === mode.value;
                      return (
                        <button
                          key={mode.value}
                          type="button"
                          onClick={() => {
                            const nextBg =
                              mode.value === 'dark'
                                ? '#0B1120'
                                : '#F8FAFC';
                            const nextSurface =
                              mode.value === 'dark'
                                ? '#131C31'
                                : '#FFFFFF';
                            const nextText =
                              mode.value === 'dark'
                                ? '#F8FAFC'
                                : '#0F172A';
                            setDraft((prev) => ({
                              ...prev,
                              defaultThemeMode: mode.value,
                              backgroundColor: nextBg,
                              cardSurfaceColor: nextSurface,
                              textColor: nextText,
                            }));
                            setHasUnsavedChanges(true);
                          }}
                          className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition-colors ${
                            active
                              ? 'bg-white text-slate-950 border-white'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <Icon size={14} />
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: A-TO-Z DYNAMIC LABELS & CONTACT */}
          {activeSection === 'labels' && (
            <div className="space-y-5">
              {/* Hero & Search */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    Storefront Hero, Search &amp; Section Headings
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Saved in <code className="text-slate-300">custom_labels</code>{' '}
                    JSONB and applied everywhere immediately.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Hero Title
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.heroTitle}
                      onChange={(e) => updateLabel('heroTitle', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Search Placeholder
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.searchPlaceholder}
                      onChange={(e) =>
                        updateLabel('searchPlaceholder', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Hero Subtitle
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.heroSubtitle}
                      onChange={(e) =>
                        updateLabel('heroSubtitle', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Categories Heading
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.categoriesHeading}
                      onChange={(e) =>
                        updateLabel('categoriesHeading', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Featured Listings Heading
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.featuredHeading}
                      onChange={(e) =>
                        updateLabel('featuredHeading', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Agent / Vendor Directory Heading
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.vendorFilterHeading}
                      onChange={(e) =>
                        updateLabel('vendorFilterHeading', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                </div>
              </div>

              {/* Navigation Tab Names */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-white">
                  Bottom Navigation Tab Labels
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {(
                    [
                      { key: 'navHome' as const, label: 'Tab 1 (Home)' },
                      {
                        key: 'navCategories' as const,
                        label: 'Tab 2 (Categories)',
                      },
                      { key: 'navCart' as const, label: 'Tab 3 (Bookings)' },
                      { key: 'navWallet' as const, label: 'Tab 4 (Wallet)' },
                      { key: 'navProfile' as const, label: 'Tab 5 (Profile)' },
                    ] as const
                  ).map((item) => (
                    <div key={item.key}>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">
                        {item.label}
                      </label>
                      <input
                        type="text"
                        value={draft.customLabels[item.key]}
                        onChange={(e) => updateLabel(item.key, e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Marketplace Terminology */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-white">
                  Marketplace Terminology &amp; CTA Labels
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(
                    [
                      {
                        key: 'listingSingular' as const,
                        label: 'Listing Label (Singular)',
                        placeholder: 'Property',
                      },
                      {
                        key: 'listingPlural' as const,
                        label: 'Listing Label (Plural)',
                        placeholder: 'Properties',
                      },
                      {
                        key: 'vendorSingular' as const,
                        label: 'Agent / Vendor (Singular)',
                        placeholder: 'Agent',
                      },
                      {
                        key: 'vendorPlural' as const,
                        label: 'Agent / Vendor (Plural)',
                        placeholder: 'Agents',
                      },
                      {
                        key: 'buyerSingular' as const,
                        label: 'Buyer / User (Singular)',
                        placeholder: 'Buyer',
                      },
                      {
                        key: 'buyerPlural' as const,
                        label: 'Buyer / User (Plural)',
                        placeholder: 'Buyers',
                      },
                    ] as const
                  ).map((item) => (
                    <div key={item.key}>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        {item.label}
                      </label>
                      <input
                        type="text"
                        value={draft.customLabels[item.key]}
                        onChange={(e) => updateLabel(item.key, e.target.value)}
                        placeholder={item.placeholder}
                        className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                      />
                    </div>
                  ))}
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Primary Inquiry / Booking Button Text
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.inquiryButtonText}
                      onChange={(e) =>
                        updateLabel('inquiryButtonText', e.target.value)
                      }
                      placeholder="Book Visit / Inquire"
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                </div>
              </div>

              {/* Support & Office Contact Details */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-white">
                  Support &amp; Office Contact Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Support Phone
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.supportPhone}
                      onChange={(e) =>
                        updateLabel('supportPhone', e.target.value)
                      }
                      placeholder="+91 98765 43210"
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Support Email
                    </label>
                    <input
                      type="email"
                      value={draft.customLabels.supportEmail}
                      onChange={(e) =>
                        updateLabel('supportEmail', e.target.value)
                      }
                      placeholder="support@property.com"
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      WhatsApp Number (with country code)
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.whatsappNumber}
                      onChange={(e) =>
                        updateLabel('whatsappNumber', e.target.value)
                      }
                      placeholder="919876543210"
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Office Address
                    </label>
                    <input
                      type="text"
                      value={draft.customLabels.officeAddress}
                      onChange={(e) =>
                        updateLabel('officeAddress', e.target.value)
                      }
                      placeholder="Business Hub, Sector 18, India"
                      className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Live Storefront Preview (4 cols) */}
        <div className="xl:col-span-4 xl:sticky xl:top-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Live Storefront Preview
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                {draft.fontFamily} · {draft.defaultThemeMode}
              </span>
            </div>

            {/* Simulated Mobile Viewport */}
            <div
              className="rounded-2xl overflow-hidden border border-slate-700 shadow-lg"
              style={{
                backgroundColor: draft.backgroundColor,
                color: draft.textColor,
                fontFamily: `'${draft.fontFamily}', system-ui, sans-serif`,
              }}
            >
              {/* Preview Header */}
              <div
                className="px-3.5 py-3 flex items-center justify-between border-b"
                style={{
                  backgroundColor: draft.cardSurfaceColor,
                  borderColor:
                    draft.defaultThemeMode === 'dark'
                      ? 'rgba(148,163,184,0.16)'
                      : 'rgba(15,23,42,0.08)',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {previewLogo ? (
                    <img
                      src={previewLogo}
                      alt={draft.appName}
                      className="w-7 h-7 rounded-lg object-contain shrink-0"
                    />
                  ) : (
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-extrabold text-[11px] shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${draft.primaryColor}, ${draft.accentColor})`,
                      }}
                    >
                      {(draft.shortName || draft.appName || 'PR')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">
                      {draft.appName || DEFAULT_PLATFORM_BRANDING.appName}
                    </p>
                    <p className="text-[10px] opacity-65 truncate">
                      {draft.tagline}
                    </p>
                  </div>
                </div>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 text-white shrink-0"
                  style={{
                    backgroundColor: draft.primaryColor,
                    borderRadius: previewBtnRadius,
                  }}
                >
                  {draft.customLabels.listingPlural}
                </span>
              </div>

              {/* Preview Body */}
              <div className="p-3.5 space-y-3">
                {/* Search Bar */}
                <div
                  className="flex items-center gap-2 px-3 py-2 text-[11px] border"
                  style={{
                    backgroundColor: draft.cardSurfaceColor,
                    borderRadius: previewBtnRadius,
                    borderColor:
                      draft.defaultThemeMode === 'dark'
                        ? 'rgba(148,163,184,0.2)'
                        : 'rgba(15,23,42,0.1)',
                  }}
                >
                  <Search size={12} className="opacity-50 shrink-0" />
                  <span className="opacity-55 truncate">
                    {draft.customLabels.searchPlaceholder}
                  </span>
                </div>

                {/* Hero Card */}
                <div
                  className="p-3.5 text-white"
                  style={{
                    background: `linear-gradient(135deg, ${draft.secondaryColor}, ${draft.primaryColor})`,
                    borderRadius: previewCardRadius,
                  }}
                >
                  <p className="text-sm font-extrabold leading-tight">
                    {draft.customLabels.heroTitle}
                  </p>
                  <p className="text-[11px] text-white/80 mt-1 leading-snug">
                    {draft.customLabels.heroSubtitle}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-extrabold text-white"
                      style={{
                        backgroundColor: draft.accentColor,
                        borderRadius: previewBtnRadius,
                      }}
                    >
                      <Check size={11} />
                      {draft.customLabels.inquiryButtonText}
                    </span>
                  </div>
                </div>

                {/* Sample Listing Card */}
                <div
                  className="p-3 border space-y-2"
                  style={{
                    backgroundColor: draft.cardSurfaceColor,
                    borderRadius: previewCardRadius,
                    borderColor:
                      draft.defaultThemeMode === 'dark'
                        ? 'rgba(148,163,184,0.16)'
                        : 'rgba(15,23,42,0.08)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                      {draft.customLabels.featuredHeading}
                    </span>
                    <span
                      className="text-[10px] font-bold"
                      style={{ color: draft.primaryColor }}
                    >
                      Verified {draft.customLabels.vendorSingular}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold">
                    3 BHK Sky Villa · Sector 18
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-extrabold tabular-nums">
                      ₹1.25 Cr
                    </span>
                    <span
                      className="px-2.5 py-1 text-[10px] font-bold text-white"
                      style={{
                        backgroundColor: draft.primaryColor,
                        borderRadius: previewBtnRadius,
                      }}
                    >
                      {draft.customLabels.inquiryButtonText}
                    </span>
                  </div>
                </div>

                {/* Mini Footer */}
                <p className="text-[10px] opacity-55 text-center pt-1">
                  {draft.copyrightText}
                </p>
              </div>

              {/* Preview Bottom Nav */}
              <div
                className="grid grid-cols-5 border-t px-1 py-2 text-center"
                style={{
                  backgroundColor: draft.cardSurfaceColor,
                  borderColor:
                    draft.defaultThemeMode === 'dark'
                      ? 'rgba(148,163,184,0.16)'
                      : 'rgba(15,23,42,0.08)',
                }}
              >
                {[
                  draft.customLabels.navHome,
                  draft.customLabels.navCategories,
                  draft.customLabels.navCart,
                  draft.customLabels.navWallet,
                  draft.customLabels.navProfile,
                ].map((navLabel, idx) => (
                  <span
                    key={`${navLabel}-${idx}`}
                    className="text-[9px] font-bold truncate px-0.5"
                    style={{
                      color: idx === 0 ? draft.primaryColor : undefined,
                      opacity: idx === 0 ? 1 : 0.6,
                    }}
                  >
                    {navLabel}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
