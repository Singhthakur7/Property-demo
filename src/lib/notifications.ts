import { Order } from '../types/store';
import { appConfig, getResolvedPublicApiConfig } from '../config/appConfig';

export type NotificationTargetType =
  | 'all'
  | 'customers'
  | 'vendors'
  | 'admins'
  | 'specific_user';

export type PushPermissionStatus =
  | 'granted'
  | 'default'
  | 'denied'
  | 'unsupported';

export interface SendPushPayload {
  targetType: NotificationTargetType;
  externalUserId?: string;
  title: string;
  message: string;
  url?: string;
}

export interface SendPushResult {
  success: boolean;
  recipients?: number;
  id?: string;
  error?: string;
}

interface OneSignalInstance {
  init: (options: Record<string, unknown>) => Promise<void>;
  login: (externalId: string) => Promise<void>;
  logout: () => Promise<void>;
  User?: {
    addTags?: (tags: Record<string, string>) => Promise<void> | void;
    PushSubscription?: {
      optedIn?: boolean;
      optIn?: () => Promise<void>;
    };
  };
  Notifications?: {
    permission?: boolean;
    isPushSupported?: () => boolean;
    requestPermission?: () => Promise<void>;
    addEventListener?: (event: string, cb: () => void) => void;
  };
}

interface PropertyAppAndroidBridge {
  loginUser?: (externalUserId: string) => void;
  logoutUser?: () => void;
}

declare global {
  interface Window {
    OneSignalDeferred?: Array<
      (oneSignal: OneSignalInstance) => void | Promise<void>
    >;
    OneSignal?: OneSignalInstance;
    PropertyAppAndroid?: PropertyAppAndroidBridge;
  }
}

function resolveClientAppId(): string {
  const resolved = getResolvedPublicApiConfig();
  return resolved.oneSignalAppId || appConfig.pushNotifications.oneSignalAppId;
}

let hasQueuedInit = false;

/**
 * Normalizes a phone number into a clean 10-digit identifier (e.g. "9811223344")
 * so Web sessions and Android WebView APK sessions share the exact same ID.
 */
export function normalizePhoneForPush(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

function isRunningInCrossOriginIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function enqueueOneSignalTask(
  task: (oneSignal: OneSignalInstance) => void | Promise<void>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (oneSignal) => {
      try {
        await task(oneSignal);
      } catch {
        // Fail-safe: never disrupt app flow if push SDK is blocked or unavailable
      }
    });
  } catch {
    // ignore
  }
}

/**
 * Safely initializes push notifications (OneSignal v16) once per page load.
 * Never throws in iframes, ad-blocked browsers, or restricted WebViews.
 */
export function initPushNotifications(): void {
  if (typeof window === 'undefined' || hasQueuedInit) return;

  const resolved = getResolvedPublicApiConfig();
  if (!resolved.pushNotificationsEnabled) return;

  const appId = resolveClientAppId();
  if (!appId) return;

  hasQueuedInit = true;

  try {
    if (isRunningInCrossOriginIframe()) return;
    if (!('serviceWorker' in navigator) || !('Notification' in window)) return;

    enqueueOneSignalTask(async (oneSignal) => {
      await oneSignal.init({
        appId,
        allowLocalhostAsSecureOrigin: true,
        notifyButton: { enable: false },
        serviceWorkerPath: appConfig.pushNotifications.serviceWorkerPath,
      });
    });
  } catch {
    // Non-blocking fail-safe
  }
}

export function getPushPermissionStatus(): PushPermissionStatus {
  if (typeof window === 'undefined') return 'unsupported';
  try {
    if (!('Notification' in window)) return 'unsupported';
    const perm = window.Notification.permission;
    if (perm === 'granted') return 'granted';
    if (perm === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'unsupported';
  }
}

export async function requestPushAlertPermission(): Promise<{
  granted: boolean;
  status: PushPermissionStatus;
}> {
  if (typeof window === 'undefined') {
    return { granted: false, status: 'unsupported' };
  }

  try {
    if (!('Notification' in window)) {
      return { granted: false, status: 'unsupported' };
    }

    if (window.Notification.permission === 'granted') {
      enqueueOneSignalTask(async (oneSignal) => {
        if (oneSignal.User?.PushSubscription?.optIn) {
          await oneSignal.User.PushSubscription.optIn();
        }
      });
      return { granted: true, status: 'granted' };
    }

    if (window.OneSignal?.Notifications?.requestPermission) {
      try {
        await window.OneSignal.Notifications.requestPermission();
        const after = getPushPermissionStatus();
        return { granted: after === 'granted', status: after };
      } catch {
        // Fallback to native Notification.requestPermission
      }
    }

    const result = await window.Notification.requestPermission();
    const granted = result === 'granted';
    if (granted) {
      enqueueOneSignalTask(async (oneSignal) => {
        if (oneSignal.User?.PushSubscription?.optIn) {
          await oneSignal.User.PushSubscription.optIn();
        }
      });
    }
    return {
      granted,
      status: granted ? 'granted' : result === 'denied' ? 'denied' : 'default',
    };
  } catch {
    return { granted: false, status: 'unsupported' };
  }
}

export function identifyCustomerPushUser(phone: string): void {
  const cleanPhone = normalizePhoneForPush(phone);
  if (!cleanPhone) return;
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.PropertyAppAndroid?.loginUser === 'function'
    ) {
      window.PropertyAppAndroid.loginUser(cleanPhone);
    }
  } catch {
    // Fail-safe for Android WebView bridge
  }
  initPushNotifications();
  enqueueOneSignalTask(async (oneSignal) => {
    await oneSignal.login(cleanPhone);
    if (oneSignal.User?.addTags) {
      await oneSignal.User.addTags({ role: 'customer', phone: cleanPhone });
    }
  });
}

export function identifyVendorPushUser(vendorCode: string): void {
  const cleanCode = String(vendorCode || '').trim().toUpperCase();
  if (!cleanCode) return;
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.PropertyAppAndroid?.loginUser === 'function'
    ) {
      window.PropertyAppAndroid.loginUser(cleanCode);
    }
  } catch {
    // Fail-safe for Android WebView bridge
  }
  initPushNotifications();
  enqueueOneSignalTask(async (oneSignal) => {
    await oneSignal.login(cleanCode);
    if (oneSignal.User?.addTags) {
      await oneSignal.User.addTags({ role: 'vendor', vendor_code: cleanCode });
    }
  });
}

export function identifyAdminPushUser(): void {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.PropertyAppAndroid?.loginUser === 'function'
    ) {
      window.PropertyAppAndroid.loginUser('SUPER_ADMIN');
    }
  } catch {
    // Fail-safe for Android WebView bridge
  }
  initPushNotifications();
  enqueueOneSignalTask(async (oneSignal) => {
    await oneSignal.login('SUPER_ADMIN');
    if (oneSignal.User?.addTags) {
      await oneSignal.User.addTags({ role: 'admin' });
    }
  });
}

export function logoutPushUser(): void {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.PropertyAppAndroid?.logoutUser === 'function'
    ) {
      window.PropertyAppAndroid.logoutUser();
    }
  } catch {
    // Fail-safe for Android WebView bridge
  }
  enqueueOneSignalTask(async (oneSignal) => {
    await oneSignal.logout();
  });
}

export async function sendPushNotification(
  payload: SendPushPayload
): Promise<SendPushResult> {
  try {
    const response = await fetch(appConfig.pushNotifications.sendEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: false,
        error:
          'Alert delivery service is available after deploying your live site.',
      };
    }

    const data = (await response.json()) as SendPushResult;
    if (!response.ok || !data.success) {
      return {
        success: false,
        error:
          data.error ||
          'Unable to send notification right now. Please try again shortly.',
      };
    }

    return {
      success: true,
      recipients: data.recipients,
      id: data.id,
    };
  } catch {
    return {
      success: false,
      error: 'Unable to reach notification delivery service right now.',
    };
  }
}

export function triggerNewOrderPushAlerts(order: Order): void {
  try {
    const masterOrderId = order.id || order.orderId;
    const grandTotal = Math.round(order.grandTotal || order.totalAmount || 0);
    const advancePaid = Math.round(
      order.advancePayableNow ?? 2 * (order.deliveryCharge || 0)
    );

    void sendPushNotification({
      targetType: 'admins',
      title: 'New Booking / Order Received',
      message: `Booking ${masterOrderId} placed for ₹${grandTotal} (Advance Paid: ₹${advancePaid}).`,
      url: '/admin',
    });

    const subOrders = order.subOrders || [];
    subOrders.forEach((sub) => {
      const vCode = String(sub.vendorCode || '').trim().toUpperCase();
      if (!vCode) return;
      const subOrderTotal = Math.round(sub.grandTotal || sub.subtotal || 0);
      void sendPushNotification({
        targetType: 'specific_user',
        externalUserId: vCode,
        title: `New Inquiry / Booking — ${sub.subOrderId}`,
        message: `New request of ₹${subOrderTotal} received. Open your Agent Portal to review and verify.`,
        url: '/vendor',
      });
    });
  } catch {
    // Non-blocking fail-safe
  }
}

export function triggerPackingVideoUploadedAlert(
  vendorCode: string,
  subOrderId: string
): void {
  try {
    const cleanCode = String(vendorCode || 'AGENT').trim().toUpperCase();
    void sendPushNotification({
      targetType: 'admins',
      title: 'Verification Video Ready for Approval',
      message: `Agent ${cleanCode} uploaded verification video for ${subOrderId}. Tap to review.`,
      url: '/admin',
    });
  } catch {
    // Non-blocking fail-safe
  }
}

export function triggerPackingVideoApprovedAlert(
  vendorCode: string,
  subOrderId: string
): void {
  try {
    const cleanCode = String(vendorCode || '').trim().toUpperCase();
    if (!cleanCode) return;
    void sendPushNotification({
      targetType: 'specific_user',
      externalUserId: cleanCode,
      title: 'Verification Video Approved',
      message: `${subOrderId} has been verified and approved by Super Admin.`,
      url: '/vendor',
    });
  } catch {
    // Non-blocking fail-safe
  }
}

export function triggerPackingVideoRejectedAlert(
  vendorCode: string,
  subOrderId: string,
  rejectionNote: string
): void {
  try {
    const cleanCode = String(vendorCode || '').trim().toUpperCase();
    if (!cleanCode) return;
    const cleanNote =
      String(rejectionNote || '').trim() ||
      'Please re-upload a clear verification video';
    void sendPushNotification({
      targetType: 'specific_user',
      externalUserId: cleanCode,
      title: 'Action Needed: Verification Video Rejected',
      message: `${subOrderId} was rejected (${cleanNote}). Please re-upload.`,
      url: '/vendor',
    });
  } catch {
    // Non-blocking fail-safe
  }
}

export function triggerOrderStatusPushAlert(
  customerPhone: string,
  subOrderId: string,
  newStatus: string
): void {
  try {
    const cleanPhone = normalizePhoneForPush(customerPhone);
    if (!cleanPhone) return;
    void sendPushNotification({
      targetType: 'specific_user',
      externalUserId: cleanPhone,
      title: `Status Update — ${subOrderId}`,
      message: `Your booking ${subOrderId} is now ${newStatus}.`,
      url: '/',
    });
  } catch {
    // Non-blocking fail-safe
  }
}
