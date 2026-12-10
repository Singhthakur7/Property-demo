import { SESSION_KEYS } from '../config';
import { CustomerAuthSession } from '../types/store';
import { marketplaceService } from '../services/marketplaceService';
import { registerUserOneSignalPlayerId } from './oneSignal';

export const AUTH_SESSION_STORAGE_KEY = 'property_auth_session';
const LEGACY_AUTH_SESSION_KEY = 'property_buyer_auth_session_v1';
const AUTH_COOKIE_MAX_AGE = 31536000; // 1 year in seconds

export interface VerifiedCustomerRecord {
  id?: string;
  phone: string;
  full_name?: string | null;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  is_phone_verified?: boolean | null;
  is_blocked?: boolean | null;
  city?: string | null;
  avatar_url?: string | null;
  shop_name?: string | null;
  address?: string | null;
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
  if (digits.length > 10) {
    return digits.slice(-10);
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

// ============================================================================
// PERSISTENT COOKIE HELPERS (ANDROID WEBVIEW + BROWSER BACKUP)
// ============================================================================

function writeAuthSessionCookie(session: CustomerAuthSession): void {
  if (typeof document === 'undefined') return;
  try {
    // Keep cookie payload under 4KB (omit oversized base64 data URLs from cookie while keeping in localStorage)
    const safeAvatarUrl =
      session.avatar_url && !session.avatar_url.startsWith('data:')
        ? session.avatar_url
        : '';
    const cookiePayload = {
      id: session.id || '',
      phone: session.phone,
      full_name: session.full_name || session.name,
      name: session.name || session.full_name || '',
      email: session.email || '',
      role: session.role || 'buyer',
      is_phone_verified: session.is_phone_verified ?? true,
      city: session.city || '',
      avatar_url: safeAvatarUrl,
      shop_name: session.shop_name || '',
      address: session.address || '',
      pincode: session.pincode || '',
      verifiedAt: session.verifiedAt || new Date().toISOString(),
    };
    const encoded = encodeURIComponent(JSON.stringify(cookiePayload));
    document.cookie = `${AUTH_SESSION_STORAGE_KEY}=${encoded}; path=/; max-age=${AUTH_COOKIE_MAX_AGE}; SameSite=Lax`;
  } catch {
    // ignore cookie write errors in restricted frames
  }
}

function readAuthSessionCookie(): Partial<CustomerAuthSession> | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  try {
    const cookies = document.cookie.split(';');
    const prefix = `${AUTH_SESSION_STORAGE_KEY}=`;
    for (const part of cookies) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        const rawValue = trimmed.slice(prefix.length);
        if (!rawValue) continue;
        const decoded = decodeURIComponent(rawValue);
        const parsed = JSON.parse(decoded) as Partial<CustomerAuthSession>;
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    }
  } catch {
    // ignore malformed cookie
  }
  return null;
}

function clearAuthSessionCookie(): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${AUTH_SESSION_STORAGE_KEY}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  } catch {
    // ignore
  }
}

// ============================================================================
// SESSION VALIDATION & DUAL PERSISTENT STORAGE (LOCALSTORAGE + COOKIE)
// ============================================================================

export function isCustomerSessionComplete(
  session: Partial<CustomerAuthSession> | null | undefined
): boolean {
  if (!session) return false;
  const cleanPhone = normalizeIndianPhone(session.phone || '');
  const resolvedName = String(
    session.full_name || session.name || ''
  ).trim();
  const isVerified = session.is_phone_verified !== false;
  return (
    isValidIndianPhone(cleanPhone) &&
    isVerified &&
    resolvedName.length >= 2
  );
}

function normalizeCustomerSessionObject(
  parsed: Partial<CustomerAuthSession>
): CustomerAuthSession {
  const cleanPhone = normalizeIndianPhone(parsed.phone || '');
  const resolvedName =
    String(parsed.full_name || parsed.name || '').trim() || 'Verified User';
  const cleanEmail = String(parsed.email || '').trim().toLowerCase();
  return {
    id: parsed.id || undefined,
    phone: cleanPhone,
    full_name: resolvedName,
    name: resolvedName,
    email: cleanEmail,
    role: parsed.role || 'buyer',
    is_phone_verified: parsed.is_phone_verified ?? true,
    city: parsed.city || '',
    avatar_url: parsed.avatar_url || '',
    shop_name: parsed.shop_name || '',
    address: parsed.address || '',
    pincode: parsed.pincode || '',
    verifiedAt: parsed.verifiedAt || new Date().toISOString(),
  };
}

/**
 * Synchronously loads the persistent user session on app startup:
 * 1) Reads `localStorage` under `property_auth_session` (with legacy fallback)
 * 2) Falls back to reading the persistent `property_auth_session` cookie if `localStorage` was cleared by Android WebView
 * 3) Re-hydrates `localStorage` & cookie so both stay in sync
 */
export function loadCustomerSession(): CustomerAuthSession | null {
  if (typeof window === 'undefined') return null;

  let rawFromLocalStorage: string | null = null;
  let recoveredFromFallback = false;
  let parsed: Partial<CustomerAuthSession> | null = null;

  try {
    rawFromLocalStorage = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!rawFromLocalStorage && SESSION_KEYS.customerAuth !== AUTH_SESSION_STORAGE_KEY) {
      rawFromLocalStorage = window.localStorage.getItem(SESSION_KEYS.customerAuth);
      if (rawFromLocalStorage) recoveredFromFallback = true;
    }
    if (!rawFromLocalStorage) {
      rawFromLocalStorage = window.localStorage.getItem(LEGACY_AUTH_SESSION_KEY);
      if (rawFromLocalStorage) recoveredFromFallback = true;
    }
    if (rawFromLocalStorage) {
      parsed = JSON.parse(rawFromLocalStorage) as Partial<CustomerAuthSession>;
    }
  } catch {
    parsed = null;
  }

  // Fallback to persistent cookie if localStorage is empty (e.g. Android WebView restart)
  if (!parsed || !isCustomerSessionComplete(parsed)) {
    const cookieSession = readAuthSessionCookie();
    if (cookieSession && isCustomerSessionComplete(cookieSession)) {
      parsed = cookieSession;
      recoveredFromFallback = true;
    }
  }

  if (!parsed || !isCustomerSessionComplete(parsed)) {
    return null;
  }

  const normalized = normalizeCustomerSessionObject(parsed);

  // Ensure both localStorage and cookie have the canonical `property_auth_session`
  if (recoveredFromFallback) {
    try {
      window.localStorage.setItem(
        AUTH_SESSION_STORAGE_KEY,
        JSON.stringify(normalized)
      );
    } catch {
      // ignore
    }
  }
  writeAuthSessionCookie(normalized);

  return normalized;
}

/**
 * Saves the logged-in user session in BOTH:
 * a) `localStorage` under `property_auth_session`
 * b) Persistent browser cookie (`property_auth_session=...; path=/; max-age=31536000; SameSite=Lax`)
 */
export function saveCustomerSession(
  session: CustomerAuthSession
): CustomerAuthSession {
  const normalized = normalizeCustomerSessionObject(session);

  try {
    const serialized = JSON.stringify(normalized);
    window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, serialized);
    if (SESSION_KEYS.customerAuth !== AUTH_SESSION_STORAGE_KEY) {
      window.localStorage.setItem(SESSION_KEYS.customerAuth, serialized);
    }
    window.localStorage.setItem(LEGACY_AUTH_SESSION_KEY, serialized);
  } catch {
    // ignore storage quota / private mode
  }

  writeAuthSessionCookie(normalized);

  try {
    void registerUserOneSignalPlayerId({
      phone: normalized.phone,
      userId: normalized.id,
      role:
        normalized.role === 'agent'
          ? 'agent'
          : normalized.role === 'admin'
          ? 'admin'
          : 'user',
    });
  } catch {
    // ignore
  }

  return normalized;
}

export function updateCustomerSessionFields(
  patch: Partial<CustomerAuthSession>
): CustomerAuthSession | null {
  const current = loadCustomerSession();
  if (!current) return null;
  const nextName =
    (patch.full_name || patch.name || current.full_name || current.name || '').trim();
  return saveCustomerSession({
    ...current,
    ...patch,
    full_name: nextName,
    name: nextName,
    phone: patch.phone ? normalizeIndianPhone(patch.phone) : current.phone,
  });
}

/**
 * STRICT EXPLICIT LOGOUT ONLY:
 * Clears both `localStorage` and the persistent cookie ONLY when the user clicks "Logout"
 * or when their account is explicitly marked `is_blocked = true` in Supabase.
 */
export function clearCustomerSession(): void {
  try {
    window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    window.localStorage.removeItem(SESSION_KEYS.customerAuth);
    window.localStorage.removeItem(LEGACY_AUTH_SESSION_KEY);
  } catch {
    // ignore
  }
  clearAuthSessionCookie();
}

// ============================================================================
// SUPABASE `app_users` LOOKUP, UPSERT & SILENT BACKGROUND REFRESH
// ============================================================================

function mapAppUserRowToVerifiedRecord(
  row: Record<string, unknown>,
  fallbackPhone: string
): VerifiedCustomerRecord {
  const resolvedName = String(
    row.full_name ?? row.name ?? ''
  ).trim();
  return {
    id: row.id ? String(row.id) : undefined,
    phone: normalizeIndianPhone(String(row.phone || fallbackPhone)),
    full_name: resolvedName || null,
    name: resolvedName || null,
    email: row.email ? String(row.email).trim().toLowerCase() : null,
    role: row.role ? String(row.role) : 'buyer',
    is_phone_verified:
      typeof row.is_phone_verified === 'boolean'
        ? row.is_phone_verified
        : typeof row.is_verified === 'boolean'
        ? row.is_verified
        : true,
    is_blocked:
      row.is_blocked === true ||
      String(row.status || '').toLowerCase() === 'blocked',
    city: row.city ? String(row.city) : null,
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    shop_name: row.shop_name ? String(row.shop_name) : null,
    address: row.address ? String(row.address) : null,
    pincode: row.pincode ? String(row.pincode) : null,
  };
}

/**
 * Silently refreshes the logged-in user's profile from Supabase `app_users` in the background.
 * - If the network is slow/offline or Supabase errors, KEEPS the locally stored session active.
 * - Only returns `isBlocked: true` (and clears session) if the user is explicitly marked `is_blocked = true` in Supabase.
 */
export async function refreshCustomerSessionFromSupabase(
  currentSession: CustomerAuthSession
): Promise<{
  session: CustomerAuthSession | null;
  isBlocked: boolean;
}> {
  const cleanPhone = normalizeIndianPhone(currentSession.phone);
  if (!isValidIndianPhone(cleanPhone)) {
    return { session: currentSession, isBlocked: false };
  }

  try {
    const { supabase } = await import('./supabase');
    let matchedRow: Record<string, unknown> | null = null;

    // 1. Try lookup by UUID `id` first if present
    if (
      currentSession.id &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        currentSession.id
      )
    ) {
      const { data: byId } = await supabase
        .from('app_users')
        .select('*')
        .eq('id', currentSession.id)
        .limit(1)
        .maybeSingle();
      if (byId) {
        matchedRow = byId as Record<string, unknown>;
      }
    }

    // 2. Fallback to lookup by `phone`
    if (!matchedRow) {
      const { data: byPhone } = await supabase
        .from('app_users')
        .select('*')
        .in('phone', [cleanPhone, `+91${cleanPhone}`, `91${cleanPhone}`])
        .limit(1)
        .maybeSingle();
      if (byPhone) {
        matchedRow = byPhone as Record<string, unknown>;
      }
    }

    if (!matchedRow) {
      // Keep locally stored session active even if row isn't found yet
      return { session: currentSession, isBlocked: false };
    }

    const mapped = mapAppUserRowToVerifiedRecord(matchedRow, cleanPhone);

    // ONLY clear session if explicitly marked `is_blocked = true` in Supabase
    if (mapped.is_blocked === true) {
      clearCustomerSession();
      return { session: null, isBlocked: true };
    }

    const freshName =
      (mapped.full_name || mapped.name || currentSession.full_name || currentSession.name || '').trim() ||
      'Verified User';

    const mergedSession = saveCustomerSession({
      ...currentSession,
      id: mapped.id || currentSession.id,
      phone: cleanPhone,
      full_name: freshName,
      name: freshName,
      email: mapped.email || currentSession.email || '',
      role: mapped.role || currentSession.role || 'buyer',
      is_phone_verified: true,
      city: mapped.city || currentSession.city || '',
      avatar_url: mapped.avatar_url || currentSession.avatar_url || '',
      shop_name: mapped.shop_name || currentSession.shop_name || '',
      address: mapped.address || currentSession.address || '',
      pincode: mapped.pincode || currentSession.pincode || '',
      verifiedAt: currentSession.verifiedAt || new Date().toISOString(),
    });

    return { session: mergedSession, isBlocked: false };
  } catch {
    // Temporary network/offline error: NEVER auto-logout! Keep local session active.
    return { session: currentSession, isBlocked: false };
  }
}

/**
 * Looks up an existing user in Supabase `app_users` (and `customers` as fallback) after OTP verification.
 * If the account already exists, updates `is_phone_verified = true` and returns their existing profile
 * without creating duplicate records.
 */
export async function lookupOrVerifyUserInSupabase(
  cleanPhone: string
): Promise<VerifiedCustomerRecord | null> {
  let existingRecord: VerifiedCustomerRecord | null = null;

  try {
    const { supabase } = await import('./supabase');
    const { data: existingAppUser } = await supabase
      .from('app_users')
      .select('*')
      .in('phone', [cleanPhone, `+91${cleanPhone}`, `91${cleanPhone}`])
      .limit(1)
      .maybeSingle();

    if (existingAppUser) {
      const row = existingAppUser as Record<string, unknown>;
      existingRecord = mapAppUserRowToVerifiedRecord(row, cleanPhone);

      // Mark phone verified on existing record without overwriting existing profile fields
      if (row.id) {
        await supabase
          .from('app_users')
          .update({ is_phone_verified: true })
          .eq('id', row.id);
      } else {
        await supabase
          .from('app_users')
          .update({ is_phone_verified: true })
          .eq('phone', String(row.phone || cleanPhone));
      }
    }
  } catch {
    // ignore and check legacy customers table below
  }

  // Secondary check in `customers` table to enrich missing name/email/city if needed
  if (!existingRecord || !(existingRecord.full_name || existingRecord.name)) {
    try {
      const { supabase } = await import('./supabase');
      const { data: custRows } = await supabase
        .from('customers')
        .select('*')
        .in('phone', [cleanPhone, `+91${cleanPhone}`, `91${cleanPhone}`])
        .limit(1);
      if (Array.isArray(custRows) && custRows.length > 0) {
        const cust = custRows[0] as Record<string, unknown>;
        const custMapped = mapAppUserRowToVerifiedRecord(cust, cleanPhone);
        existingRecord = existingRecord
          ? {
              ...custMapped,
              ...existingRecord,
              id: existingRecord.id || custMapped.id,
              full_name:
                existingRecord.full_name ||
                existingRecord.name ||
                custMapped.full_name ||
                custMapped.name,
              name:
                existingRecord.name ||
                existingRecord.full_name ||
                custMapped.name ||
                custMapped.full_name,
              email: existingRecord.email || custMapped.email,
              city: existingRecord.city || custMapped.city,
            }
          : custMapped;
      }
    } catch {
      // ignore
    }
  }

  return existingRecord;
}

/**
 * Upserts a user profile into Supabase `app_users` gracefully handling both `full_name` and `name` schemas.
 */
export async function upsertAppUserRecordInSupabase(params: {
  phone: string;
  fullName: string;
  email?: string;
  city?: string;
  role?: string;
  avatarUrl?: string;
}): Promise<VerifiedCustomerRecord | null> {
  const cleanPhone = normalizeIndianPhone(params.phone);
  const cleanName = params.fullName.trim();
  const cleanCity = (params.city || '').trim();
  const cleanRole = (params.role || 'buyer').trim();
  const cleanAvatar = (params.avatarUrl || '').trim();

  try {
    const { supabase } = await import('./supabase');
    const { data: existingRow } = await supabase
      .from('app_users')
      .select('*')
      .in('phone', [cleanPhone, `+91${cleanPhone}`, `91${cleanPhone}`])
      .limit(1)
      .maybeSingle();

    if (existingRow) {
      const row = existingRow as Record<string, unknown>;
      const updatePayload: Record<string, unknown> = {
        is_phone_verified: true,
      };
      if ('full_name' in row) {
        updatePayload.full_name = cleanName;
      }
      if ('name' in row) {
        updatePayload.name = cleanName;
      }
      if (!('full_name' in row) && !('name' in row)) {
        updatePayload.full_name = cleanName;
      }
      if ('city' in row && cleanCity) {
        updatePayload.city = cleanCity;
      }
      if ('email' in row && params.email) {
        updatePayload.email = params.email.trim().toLowerCase();
      }
      if ('avatar_url' in row && cleanAvatar) {
        updatePayload.avatar_url = cleanAvatar;
      }

      const { data: updated } = await supabase
        .from('app_users')
        .update(updatePayload)
        .eq('id', row.id)
        .select('*')
        .maybeSingle();

      return mapAppUserRowToVerifiedRecord(
        (updated as Record<string, unknown>) || { ...row, ...updatePayload },
        cleanPhone
      );
    }

    // Insert new row in `app_users` (try `full_name` first, fallback to `name` if schema uses `name`)
    const primaryInsert: Record<string, unknown> = {
      phone: cleanPhone,
      full_name: cleanName,
      role: cleanRole,
      is_phone_verified: true,
      ...(cleanCity ? { city: cleanCity } : {}),
      ...(cleanAvatar ? { avatar_url: cleanAvatar } : {}),
    };

    const { data: insertedPrimary, error: primaryErr } = await supabase
      .from('app_users')
      .upsert(primaryInsert, { onConflict: 'phone' })
      .select('*')
      .maybeSingle();

    if (!primaryErr && insertedPrimary) {
      return mapAppUserRowToVerifiedRecord(
        insertedPrimary as Record<string, unknown>,
        cleanPhone
      );
    }

    // Fallback if table has `name` instead of `full_name`
    const secondaryInsert: Record<string, unknown> = {
      phone: cleanPhone,
      name: cleanName,
      role: cleanRole,
      is_phone_verified: true,
      ...(cleanCity ? { city: cleanCity } : {}),
    };

    const { data: insertedSecondary } = await supabase
      .from('app_users')
      .upsert(secondaryInsert, { onConflict: 'phone' })
      .select('*')
      .maybeSingle();

    if (insertedSecondary) {
      return mapAppUserRowToVerifiedRecord(
        insertedSecondary as Record<string, unknown>,
        cleanPhone
      );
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

  const buildVerifyResponseFromCustomer = (
    customer: VerifiedCustomerRecord | null,
    isDemoMode = false
  ): VerifyOtpResult => {
    const resolvedName = (
      customer?.full_name ||
      customer?.name ||
      ''
    ).trim();
    const isExistingRegisteredUser = Boolean(
      customer && resolvedName.length >= 2
    );

    return {
      success: true,
      isNewUser: !isExistingRegisteredUser,
      phone: cleanPhone,
      customer: customer
        ? {
            ...customer,
            full_name: resolvedName || customer.full_name || null,
            name: resolvedName || customer.name || null,
          }
        : null,
      isDemoMode,
    };
  };

  const runLocalDemoVerify = async (): Promise<VerifyOtpResult> => {
    if (cleanOtp !== '1234' && cleanOtp !== '0000' && cleanOtp.length < 4) {
      return {
        success: false,
        message: 'Invalid preview OTP. Please enter 1234.',
      };
    }
    const existingCustomer = await lookupOrVerifyUserInSupabase(cleanPhone);
    return buildVerifyResponseFromCustomer(existingCustomer, true);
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

    // Always cross-check Supabase `app_users` directly so existing registered users are loaded immediately
    const latestFromSupabase = await lookupOrVerifyUserInSupabase(cleanPhone);
    const mergedCustomer: VerifiedCustomerRecord | null =
      latestFromSupabase || data.customer
        ? {
            ...(data.customer || {}),
            ...(latestFromSupabase || {}),
            phone: cleanPhone,
            full_name:
              latestFromSupabase?.full_name ||
              latestFromSupabase?.name ||
              data.customer?.full_name ||
              data.customer?.name ||
              null,
            name:
              latestFromSupabase?.name ||
              latestFromSupabase?.full_name ||
              data.customer?.name ||
              data.customer?.full_name ||
              null,
          }
        : null;

    return buildVerifyResponseFromCustomer(mergedCustomer, Boolean(data.isDemoMode));
  } catch {
    return runLocalDemoVerify();
  }
}

export async function completeNewCustomerProfile(params: {
  phone: string;
  name: string;
  email?: string;
  city?: string;
  existingCustomer?: VerifiedCustomerRecord | null;
}): Promise<CustomerAuthSession> {
  const cleanPhone = normalizeIndianPhone(params.phone);
  const cleanName = params.name.trim();
  const cleanEmail = (params.email || '').trim().toLowerCase();
  const cleanCity = (
    params.city ||
    params.existingCustomer?.city ||
    ''
  ).trim();

  let customerId = params.existingCustomer?.id;
  let customerRole = params.existingCustomer?.role || 'buyer';
  let customerAvatar = params.existingCustomer?.avatar_url || '';

  try {
    const appUserRecord = await upsertAppUserRecordInSupabase({
      phone: cleanPhone,
      fullName: cleanName,
      email: cleanEmail || undefined,
      city: cleanCity || undefined,
      role: customerRole,
      avatarUrl: customerAvatar || undefined,
    });
    if (appUserRecord?.id) {
      customerId = appUserRecord.id;
    }
    if (appUserRecord?.role) {
      customerRole = appUserRecord.role;
    }
    if (appUserRecord?.avatar_url) {
      customerAvatar = appUserRecord.avatar_url;
    }
  } catch {
    // Keep session intact even if network hiccups
  }

  try {
    const savedId = await marketplaceService.upsertCustomerProfile({
      phone: cleanPhone,
      name: cleanName,
      email: cleanEmail || undefined,
      shopName: params.existingCustomer?.shop_name || undefined,
      address: params.existingCustomer?.address || undefined,
      city: cleanCity || undefined,
      pincode: params.existingCustomer?.pincode || undefined,
    });
    if (!customerId && savedId) {
      customerId = savedId;
    }
  } catch {
    // Keep verified session intact even if network hiccups during profile save
  }

  const session: CustomerAuthSession = {
    id: customerId,
    phone: cleanPhone,
    full_name: cleanName,
    name: cleanName,
    email: cleanEmail,
    role: customerRole,
    is_phone_verified: true,
    city: cleanCity,
    avatar_url: customerAvatar,
    shop_name: params.existingCustomer?.shop_name || '',
    address: params.existingCustomer?.address || '',
    pincode: params.existingCustomer?.pincode || '',
    verifiedAt: new Date().toISOString(),
  };

  return saveCustomerSession(session);
}
