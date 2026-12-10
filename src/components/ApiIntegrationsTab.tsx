import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  CloudUpload,
  Database,
  KeyRound,
  Loader2,
  MessageSquare,
  Save,
  ShieldCheck,
  Smartphone,
  Video,
  AlertCircle,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { appConfig } from '../config/appConfig';
import { PublicApiConfig } from '../types/branding';

interface ApiIntegrationsTabProps {
  onShowToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

type StatusTone = 'connected' | 'partial' | 'missing';

function StatusBadge({
  tone,
  label,
}: {
  tone: StatusTone;
  label: string;
}) {
  const styles: Record<StatusTone, string> = {
    connected:
      'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    partial: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    missing: 'bg-slate-800 text-slate-400 border-slate-700',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${styles[tone]}`}
    >
      {tone === 'connected' ? (
        <CheckCircle2 size={12} />
      ) : (
        <AlertCircle size={12} />
      )}
      {label}
    </span>
  );
}

export const ApiIntegrationsTab: React.FC<ApiIntegrationsTabProps> = ({
  onShowToast,
}) => {
  const { branding, isSaving, saveBranding } = useBranding();

  const [config, setConfig] = useState<PublicApiConfig>(() => ({
    ...branding.publicApiConfig,
  }));
  const [hasUnsaved, setHasUnsaved] = useState(false);

  useEffect(() => {
    if (!hasUnsaved) {
      setConfig({ ...branding.publicApiConfig });
    }
  }, [branding.publicApiConfig, hasUnsaved]);

  const updateField = <K extends keyof PublicApiConfig>(
    key: K,
    value: PublicApiConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setHasUnsaved(true);
  };

  const handleSave = async () => {
    try {
      const res = await saveBranding({
        ...branding,
        publicApiConfig: { ...config },
      });
      setHasUnsaved(false);
      if (res.savedToSupabase) {
        onShowToast(
          'Public API display & integration settings saved to Supabase.',
          'success'
        );
      } else {
        onShowToast(
          res.warning ||
            'Saved locally. Configure Supabase env vars and run platform_branding SQL to persist.',
          'info'
        );
      }
    } catch (err) {
      onShowToast(
        err instanceof Error
          ? err.message
          : 'Could not save integration settings.',
        'error'
      );
    }
  };

  const effectiveOneSignalId =
    config.oneSignalAppId.trim() || appConfig.pushNotifications.oneSignalAppId;
  const effectiveZegoId =
    config.zegocloudAppId.trim() || appConfig.zegocloud.appId;
  const effectiveCloudName =
    config.cloudinaryCloudName.trim() ||
    appConfig.mediaUpload.cloudinaryCloudName;
  const effectiveUploadPreset =
    config.cloudinaryUploadPreset.trim() ||
    appConfig.mediaUpload.cloudinaryUploadPreset;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-white tracking-tight">
              API &amp; External Integrations Hub
            </h2>
            {hasUnsaved && (
              <span className="text-[11px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 rounded-full">
                Unsaved changes
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Centralized in{' '}
            <code className="text-slate-200">src/config/appConfig.ts</code> and{' '}
            <code className="text-slate-200">.env</code>. Update non-secret
            public client settings here while sensitive server tokens remain
            isolated in environment variables.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold text-white transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 disabled:opacity-50"
          style={{ backgroundColor: branding.primaryColor || '#0F766E' }}
        >
          {isSaving ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Save size={14} />
          )}
          {isSaving ? 'Saving...' : 'Save Integration Config'}
        </button>
      </div>

      {/* Security Notice Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-start gap-3">
        <ShieldCheck size={18} className="text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 space-y-1">
          <p className="font-bold text-white">
            Zero-Exposure Secret Architecture
          </p>
          <p className="text-slate-400 leading-relaxed">
            Private credentials (
            <code className="text-slate-300">SUPABASE_SERVICE_ROLE_KEY</code>,{' '}
            <code className="text-slate-300">MESSAGECENTRAL_AUTH_TOKEN</code>,{' '}
            <code className="text-slate-300">ONESIGNAL_REST_API_KEY</code>,{' '}
            <code className="text-slate-300">CLOUDINARY_API_SECRET</code>,{' '}
            <code className="text-slate-300">ZEGOCLOUD_SERVER_SECRET</code>)
            are never stored in the database or sent to the browser. Set them in
            your hosting environment or <code className="text-slate-300">.env</code>{' '}
            file.
          </p>
        </div>
      </div>

      {/* 6 Integration Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Supabase */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
                <Database size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Supabase Database &amp; Storage
                </h3>
                <p className="text-[11px] text-slate-400">
                  Primary Postgres database, Realtime &amp; media storage
                </p>
              </div>
            </div>
            <StatusBadge
              tone={appConfig.supabase.isConfigured ? 'connected' : 'missing'}
              label={
                appConfig.supabase.isConfigured
                  ? 'Connected via .env'
                  : 'Add .env Keys'
              }
            />
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Project URL (read-only from VITE_SUPABASE_URL)
              </label>
              <input
                type="text"
                readOnly
                value={appConfig.supabase.url || 'Not set in .env'}
                className="w-full h-9 px-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs font-mono text-slate-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                Public Storage Bucket Name
              </label>
              <input
                type="text"
                value={config.supabaseStorageBucket}
                onChange={(e) =>
                  updateField('supabaseStorageBucket', e.target.value)
                }
                placeholder="product-images"
                className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>
        </div>

        {/* 2. SMS OTP Gateway */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400 shrink-0">
                <Smartphone size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  SMS OTP Verification Gateway
                </h3>
                <p className="text-[11px] text-slate-400">
                  Server-side <code className="text-slate-300">/api/send-otp</code> &amp;{' '}
                  <code className="text-slate-300">/api/verify-otp</code>
                </p>
              </div>
            </div>
            <StatusBadge
              tone={appConfig.smsOtp.isConfigured ? 'connected' : 'partial'}
              label={
                appConfig.smsOtp.isConfigured
                  ? 'Env Configured'
                  : 'Server .env Managed'
              }
            />
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                OTP Provider Display Name
              </label>
              <input
                type="text"
                value={config.otpProviderName}
                onChange={(e) => updateField('otpProviderName', e.target.value)}
                placeholder="MessageCentral"
                className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-500"
              />
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <KeyRound size={12} className="text-slate-500 shrink-0" />
              Requires server env vars:{' '}
              <code className="text-slate-300">MESSAGECENTRAL_CUSTOMER_ID</code>,{' '}
              <code className="text-slate-300">MESSAGECENTRAL_AUTH_TOKEN</code>
            </p>
          </div>
        </div>

        {/* 3. Firebase Realtime Chat */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                <MessageSquare size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Firebase Realtime Chat
                </h3>
                <p className="text-[11px] text-slate-400">
                  Buyer-to-Agent live messaging via Firebase RTDB
                </p>
              </div>
            </div>
            <StatusBadge
              tone={
                appConfig.firebaseChat.isConfigured ? 'connected' : 'missing'
              }
              label={
                appConfig.firebaseChat.isConfigured
                  ? 'Connected via .env'
                  : 'Optional (.env)'
              }
            />
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div>
                <p className="text-xs font-bold text-white">
                  Enable Realtime Chat Module
                </p>
                <p className="text-[11px] text-slate-400">
                  Project ID:{' '}
                  <code className="text-slate-300">
                    {appConfig.firebaseChat.projectId || 'Not configured'}
                  </code>
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateField('firebaseChatEnabled', !config.firebaseChatEnabled)
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
                  config.firebaseChatEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-slate-900 text-slate-400 border-slate-700'
                }`}
              >
                {config.firebaseChatEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Reads <code className="text-slate-300">VITE_FIREBASE_*</code>{' '}
              environment keys from <code className="text-slate-300">.env</code>.
            </p>
          </div>
        </div>

        {/* 4. ZegoCloud Live Video/Voice Tours */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center text-violet-400 shrink-0">
                <Video size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  ZegoCloud Video Tours &amp; Calling
                </h3>
                <p className="text-[11px] text-slate-400">
                  Live property walkthroughs &amp; voice inquiries
                </p>
              </div>
            </div>
            <StatusBadge
              tone={effectiveZegoId ? 'connected' : 'missing'}
              label={effectiveZegoId ? 'App ID Set' : 'Not Configured'}
            />
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Public ZegoCloud App ID
                </label>
                <input
                  type="text"
                  value={config.zegocloudAppId}
                  onChange={(e) => updateField('zegocloudAppId', e.target.value)}
                  placeholder={appConfig.zegocloud.appId || 'e.g. 1234567890'}
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-slate-500"
                />
              </div>
              <div className="pt-5">
                <button
                  type="button"
                  onClick={() =>
                    updateField('zegocloudEnabled', !config.zegocloudEnabled)
                  }
                  className={`h-10 px-3 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
                    config.zegocloudEnabled
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  {config.zegocloudEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <KeyRound size={12} className="text-slate-500 shrink-0" />
              Server secret <code className="text-slate-300">ZEGOCLOUD_SERVER_SECRET</code>{' '}
              must be set only in server <code className="text-slate-300">.env</code>.
            </p>
          </div>
        </div>

        {/* 5. Push Notifications (OneSignal) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
                <Bell size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Push Notifications (OneSignal)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Real-time inquiry, booking &amp; broadcast alerts
                </p>
              </div>
            </div>
            <StatusBadge
              tone={effectiveOneSignalId ? 'connected' : 'missing'}
              label={effectiveOneSignalId ? 'App ID Active' : 'Not Configured'}
            />
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Public OneSignal App ID
                </label>
                <input
                  type="text"
                  value={config.oneSignalAppId}
                  onChange={(e) =>
                    updateField('oneSignalAppId', e.target.value)
                  }
                  placeholder={
                    appConfig.pushNotifications.oneSignalAppId ||
                    'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
                  }
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-slate-500"
                />
              </div>
              <div className="pt-5">
                <button
                  type="button"
                  onClick={() =>
                    updateField(
                      'pushNotificationsEnabled',
                      !config.pushNotificationsEnabled
                    )
                  }
                  className={`h-10 px-3 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
                    config.pushNotificationsEnabled
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  {config.pushNotificationsEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <KeyRound size={12} className="text-slate-500 shrink-0" />
              REST key <code className="text-slate-300">ONESIGNAL_REST_API_KEY</code>{' '}
              is read server-side inside <code className="text-slate-300">/api/send-notification</code>.
            </p>
          </div>
        </div>

        {/* 6. Media & Video Upload */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/25 flex items-center justify-center text-teal-400 shrink-0">
                <CloudUpload size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Media &amp; Video Upload Pipeline
                </h3>
                <p className="text-[11px] text-slate-400">
                  Property gallery photos &amp; walkthrough videos
                </p>
              </div>
            </div>
            <StatusBadge
              tone={
                config.mediaUploadProvider === 'supabase'
                  ? appConfig.supabase.isConfigured
                    ? 'connected'
                    : 'missing'
                  : effectiveCloudName && effectiveUploadPreset
                  ? 'connected'
                  : 'partial'
              }
              label={
                config.mediaUploadProvider === 'supabase'
                  ? 'Supabase Storage'
                  : effectiveCloudName && effectiveUploadPreset
                  ? 'Cloudinary Ready'
                  : 'Set Cloud Name & Preset'
              }
            />
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                Primary Video Upload Provider
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['supabase', 'cloudinary'] as const).map((provider) => (
                  <button
                    key={provider}
                    type="button"
                    onClick={() => updateField('mediaUploadProvider', provider)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold capitalize border transition-colors ${
                      config.mediaUploadProvider === provider
                        ? 'bg-white text-slate-950 border-white'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    {provider}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Cloudinary Cloud Name
                </label>
                <input
                  type="text"
                  value={config.cloudinaryCloudName}
                  onChange={(e) =>
                    updateField('cloudinaryCloudName', e.target.value)
                  }
                  placeholder={
                    appConfig.mediaUpload.cloudinaryCloudName || 'your-cloud-name'
                  }
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-slate-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Unsigned Upload Preset
                </label>
                <input
                  type="text"
                  value={config.cloudinaryUploadPreset}
                  onChange={(e) =>
                    updateField('cloudinaryUploadPreset', e.target.value)
                  }
                  placeholder={
                    appConfig.mediaUpload.cloudinaryUploadPreset ||
                    'property_uploads'
                  }
                  className="w-full h-9 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <KeyRound size={12} className="text-slate-500 shrink-0" />
              Admin cleanup uses server env vars{' '}
              <code className="text-slate-300">CLOUDINARY_API_KEY</code> &amp;{' '}
              <code className="text-slate-300">CLOUDINARY_API_SECRET</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
