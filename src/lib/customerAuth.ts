import { SESSION_KEYS } from '../config';
import { CustomerAuthSession } from '../types/store';
import { marketplaceService } from '../services/marketplaceService';
import { registerUserOneSignalPlayerId } from './oneSignal';

export interface VerifiedCustomerRecord {
  id?: string;
  phone: string;
  name?: string | null;
  email?: string | null;
  shop_name?: string | null;
  address?: string | null;
  city?: string | null;
  pincode?: string | null;
}

export interface SendOtpResult {
  success: boolean;
  verificationId?: string;
  timeout?: number;
  isDemoMode?: boolean;
  demoOtp?: string;
  message?: string;
}

export interface VerifyOtpResult {
  success: boolean;
  isNewUser?: boolean;
  phone?: string;
  customer?: VerifiedCustomerRecord | null;
  isDemoMode?: boolean;
  message?: string;
}

export function normalizeIndianPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function isValidIndianPhone(raw: string): boolean {
  const clean = normalizeIndianPhone(raw);
  return /^[6-9]\d{9}$/.test(clean);
}

export function formatIndianPhoneDisplay(raw: string): string {
  const clean = normalizeIndianPhone(raw);
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return clean ? `+91 ${clean}` : '';
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = String(email || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isCustomerSessionComplete(
  session: Partial<CustomerAuthSession> | null | undefined
): boolean {
  if (!session) return false;
  const cleanPhone = normalizeIndianPhone(session.phone || '');
  const cleanName = String(session.name || '').trim();
  const cleanEmail = String(session.email || '').trim();
  return (
    isValidIndianPhone(cleanPhone) &&
    cleanName.length >= 2 &&
    isValidEmailAddress(cleanEmail)
  );
}

export function loadCustomerSession(): CustomerAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEYS.customerAuth);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerAuthSession>;
    if (!isCustomerSessionComplete(parsed)) return null;
    const cleanPhone = normalizeIndianPhone(parsed.phone || '');
    return {
      id: parsed.id,
      phone: cleanPhone,
      name: (parsed.name || '').trim(),
      email: (parsed.email || '').trim().toLowerCase(),
      shop_name: parsed.shop_name || '',
      address: parsed.address || '',
      city: parsed.city || '',
      pincode: parsed.pincode || '',
      verifiedAt: parsed.verifiedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCustomerSession(session: CustomerAuthSession): CustomerAuthSession {
  const normalized: CustomerAuthSession = {
    ...session,
    phone: normalizeIndianPhone(session.phone),
    name: session.name.trim(),
    email: (session.email || '').trim().toLowerCase(),
    verifiedAt: session.verifiedAt || new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(
      SESSION_KEYS.customerAuth,
      JSON.stringify(normalized)
    );
    void registerUserOneSignalPlayerId({
      phone: normalized.phone,
      userId: normalized.id,
      role: 'user',
    });
  } catch {
    // ignore storage quota / private mode
  }
  return normalized;
}

export function updateCustomerSessionFields(
  patch: Partial<CustomerAuthSession>
): CustomerAuthSession | null {
  const current = loadCustomerSession();
  if (!current) return null;
  return saveCustomerSession({
    ...current,
    ...patch,
    phone: patch.phone ? normalizeIndianPhone(patch.phone) : current.phone,
  });
}

export function clearCustomerSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEYS.customerAuth);
  } catch {
    // ignore
  }
}

async function upsertVerifiedUserToSupabase(
  cleanPhone: string
): Promise<VerifiedCustomerRecord | null> {
  try {
    const { supabase } = await import('./supabase');
    const { data: existingAppUser } = await supabase
      .from('app_users')
      .select('*')
      .eq('phone', cleanPhone)
      .limit(1)
      .maybeSingle();

    if (existingAppUser) {
      await supabase
        .from('app_users')
        .update({
          is_phone_verified: true,
          updated_at: new Date().toISOString(),
        })
        .eq('phone', cleanPhone);
      return existingAppUser as VerifiedCustomerRecord;
    }

    const { data: insertedUser } = await supabase
      .from('app_users')
      .upsert(
        {
          phone: cleanPhone,
          is_phone_verified: true,
          role: 'buyer',
        },
        { onConflict: 'phone' }
      )
      .select('*')
      .maybeSingle();
    if (insertedUser) {
      return insertedUser as VerifiedCustomerRecord;
    }
  } catch {
    // Fallback to customers table if app_users not migrated yet
  }

  try {
    const { supabase } = await import('./supabase');
    const { data: custRows } = await supabase
      .from('customers')
      .select('*')
      .in('phone', [cleanPhone, `+91${cleanPhone}`, `91${cleanPhone}`])
      .limit(1);
    if (Array.isArray(custRows) && custRows.length > 0) {
      return custRows[0] as VerifiedCustomerRecord;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function requestSmsOtp(phone: string): Promise<SendOtpResult> {
  const cleanPhone = normalizeIndianPhone(phone);
  if (!isValidIndianPhone(cleanPhone)) {
    return {
      success: false,
      message: 'Please enter a valid 10-digit Indian mobile number.',
    };
  }

  try {
    const response = await fetch('/api/send-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ phone: cleanPhone }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: true,
        verificationId: `DEMO-VERIFY-${cleanPhone}-${Date.now()}`,
        timeout: 60,
        isDemoMode: true,
        demoOtp: '1234',
        message:
          'Local Preview Mode: Enter demo OTP 1234 (Live Message Central SMS activates automatically on Vercel deployment).',
      };
    }

    const data = (await response.json()) as SendOtpResult;
    if (!response.ok || !data.success) {
      if (response.status === 503 || response.status === 404) {
        return {
          success: true,
          verificationId: `DEMO-VERIFY-${cleanPhone}-${Date.now()}`,
          timeout: 60,
          isDemoMode: true,
          demoOtp: '1234',
          message:
            'Preview OTP Mode: Enter demo OTP 1234 (Set MESSAGE_CENTRAL_API_KEY in Vercel for live SMS).',
        };
      }
      return {
        success: false,
        message:
          data.message || 'Could not send OTP right now. Please try again.',
      };
    }

    return {
      success: true,
      verificationId: data.verificationId,
      timeout: data.timeout || 60,
      isDemoMode: data.isDemoMode,
      demoOtp: data.demoOtp,
      message: data.message,
    };
  } catch {
    return {
      success: true,
      verificationId: `DEMO-VERIFY-${cleanPhone}-${Date.now()}`,
      timeout: 60,
      isDemoMode: true,
      demoOtp: '1234',
      message:
        'Local Preview Mode: Enter demo OTP 1234 (Live Message Central SMS activates on Vercel).',
    };
  }
}

export async function verifySmsOtp(params: {
  phone: string;
  otp: string;
  verificationId: string;
}): Promise<VerifyOtpResult> {
  const cleanPhone = normalizeIndianPhone(params.phone);
  const cleanOtp = String(params.otp || '').replace(/\D/g, '').trim();

  if (!isValidIndianPhone(cleanPhone)) {
    return {
      success: false,
      message: 'Please enter a valid 10-digit mobile number.',
    };
  }

  if (!/^\d{4,6}$/.test(cleanOtp)) {
    return {
      success: false,
      message: 'Please enter the OTP sent to your mobile number.',
    };
  }

  const runLocalDemoVerify = async (): Promise<VerifyOtpResult> => {
    if (cleanOtp !== '1234' && cleanOtp !== '0000' && cleanOtp.length < 4) {
      return {
        success: false,
        message: 'Invalid preview OTP. Please enter 1234.',
      };
    }
    const existingCustomer = await upsertVerifiedUserToSupabase(cleanPhone);
    const hasName = Boolean(existingCustomer?.name?.trim());
    const hasEmail = Boolean(existingCustomer?.email?.trim());
    return {
      success: true,
      isNewUser: !(existingCustomer && hasName && hasEmail),
      phone: cleanPhone,
      customer: existingCustomer,
      isDemoMode: true,
    };
  };

  if (params.verificationId.startsWith('DEMO-VERIFY-')) {
    return runLocalDemoVerify();
  }

  try {
    const response = await fetch('/api/verify-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone: cleanPhone,
        otp: cleanOtp,
        verificationId: params.verificationId,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return runLocalDemoVerify();
    }

    const data = (await response.json()) as VerifyOtpResult;
    if (!response.ok || !data.success) {
      return {
        success: false,
        message: data.message || 'Invalid or expired OTP. Please try again.',
      };
    }

    await upsertVerifiedUserToSupabase(cleanPhone);
    return data;
  } catch {
    return runLocalDemoVerify();
  }
}

export async function completeNewCustomerProfile(params: {
  phone: string;
  name: string;
  email: string;
  existingCustomer?: VerifiedCustomerRecord | null;
}): Promise<CustomerAuthSession> {
  const cleanPhone = normalizeIndianPhone(params.phone);
  const cleanName = params.name.trim();
  const cleanEmail = params.email.trim().toLowerCase();

  let customerId = params.existingCustomer?.id;
  try {
    const savedId = await marketplaceService.upsertCustomerProfile({
      phone: cleanPhone,
      name: cleanName,
      email: cleanEmail,
      shopName: params.existingCustomer?.shop_name || undefined,
      address: params.existingCustomer?.address || undefined,
      city: params.existingCustomer?.city || undefined,
      pincode: params.existingCustomer?.pincode || undefined,
    });
    if (savedId) {
      customerId = savedId;
    }
  } catch {
    // Keep verified session intact even if network hiccups during profile save
  }

  const session: CustomerAuthSession = {
    id: customerId,
    phone: cleanPhone,
    name: cleanName,
    email: cleanEmail,
    shop_name: params.existingCustomer?.shop_name || '',
    address: params.existingCustomer?.address || '',
    city: params.existingCustomer?.city || '',
    pincode: params.existingCustomer?.pincode || '',
    verifiedAt: new Date().toISOString(),
  };

  return saveCustomerSession(session);
}
