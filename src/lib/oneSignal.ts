import { appConfig, getResolvedPublicApiConfig } from '../config/appConfig';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface PushTriggerParams {
  targetType?: 'all' | 'customers' | 'vendors' | 'admins' | 'specific_user';
  externalUserId?: string;
  title: string;
  message: string;
  url?: string;
}

interface OneSignalWebSdk {
  init: (options: Record<string, unknown>) => Promise<void>;
  login?: (externalId: string) => Promise<void>;
  User?: {
    PushSubscription?: {
      id?: string | null;
      optIn?: () => Promise<void>;
    };
    addTag?: (key: string, value: string) => void;
  };
}

function getOneSignalDeferredQueue(): Array<
  (OneSignal: OneSignalWebSdk) => void | Promise<void>
> {
  const win = window as unknown as {
    OneSignalDeferred?: Array<
      (OneSignal: OneSignalWebSdk) => void | Promise<void>
    >;
  };
  if (!Array.isArray(win.OneSignalDeferred)) {
    win.OneSignalDeferred = [];
  }
  return win.OneSignalDeferred;
}

let oneSignalInitialized = false;

export function getActiveOneSignalAppId(): string {
  const resolved = getResolvedPublicApiConfig();
  return (
    resolved.oneSignalAppId ||
    appConfig.pushNotifications.oneSignalAppId ||
    ''
  ).trim();
}

export function isOneSignalConfigured(): boolean {
  const appId = getActiveOneSignalAppId();
  return Boolean(
    appId &&
      !appId.startsWith('YOUR_') &&
      !appId.startsWith('PASTE_') &&
      appId.length > 8
  );
}

/**
 * Safely initializes the OneSignal Web SDK if `VITE_ONESIGNAL_APP_ID` is configured.
 */
export function initOneSignal(): void {
  if (typeof window === 'undefined' || oneSignalInitialized) return;
  if (!isOneSignalConfigured()) return;

  const appId = getActiveOneSignalAppId();
  oneSignalInitialized = true;

  try {
    const queue = getOneSignalDeferredQueue();
    if (!document.getElementById('onesignal-sdk-script')) {
      const script = document.createElement('script');
      script.id = 'onesignal-sdk-script';
      script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
      script.defer = true;
      document.head.appendChild(script);
    }

    queue.push(async (OneSignal: OneSignalWebSdk) => {
      try {
        await OneSignal.init({
          appId,
          allowLocalhostAsSecureOrigin: true,
        });
      } catch {
        // Ignore domain mismatch in preview sandbox
      }
    });
  } catch {
    // Never crash UI if ad-blocker or sandbox blocks OneSignal script
  }
}

/**
 * Links the logged-in user (phone or userId) with OneSignal and stores
 * `onesignal_player_id` inside Supabase `app_users`.
 */
export async function registerUserOneSignalPlayerId(params: {
  phone: string;
  userId?: string;
  role?: 'user' | 'agent' | 'admin';
}): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const cleanPhone = String(params.phone || '').replace(/\D/g, '').slice(-10);
  if (!cleanPhone && !params.userId) return null;

  initOneSignal();

  const playerId: string | null = null;

  if (isOneSignalConfigured()) {
    try {
      const queue = getOneSignalDeferredQueue();
      queue.push(async (OneSignal: OneSignalWebSdk) => {
        try {
          const externalId = cleanPhone || params.userId || '';
          if (externalId && OneSignal.login) {
            await OneSignal.login(externalId);
          }
          if (params.role && OneSignal.User?.addTag) {
            OneSignal.User.addTag(
              'role',
              params.role === 'agent'
                ? 'vendor'
                : params.role === 'admin'
                  ? 'admin'
                  : 'customer'
            );
          }
          const subId = OneSignal.User?.PushSubscription?.id || null;
          if (subId && isSupabaseConfigured && cleanPhone) {
            await supabase
              .from('app_users')
              .update({ onesignal_player_id: subId })
              .eq('phone', cleanPhone);
          }
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }
  }

  return playerId;
}

/**
 * Triggers a push notification via `/api/send-notification` for new chat messages,
 * incoming voice/video calls, or property inquiries.
 */
export async function triggerPropertyPushNotification(
  params: PushTriggerParams
): Promise<boolean> {
  try {
    const response = await fetch(appConfig.pushNotifications.sendEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        targetType: params.targetType || 'specific_user',
        externalUserId: params.externalUserId || '',
        title: params.title,
        message: params.message,
        url: params.url || '/',
      }),
    });
    if (!response.ok) return false;
    const data = (await response.json().catch(() => ({}))) as {
      success?: boolean;
    };
    return Boolean(data.success);
  } catch {
    return false;
  }
}
