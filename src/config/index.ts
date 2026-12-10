import { appConfig } from './appConfig';

export {
  appConfig,
  getResolvedPublicApiConfig,
  setRuntimePublicApiConfig,
} from './appConfig';

export const SUPER_ADMIN_CONFIG = {
  email: appConfig.superAdmin.email,
  password: appConfig.superAdmin.password,
};

export const IN_HOUSE_VENDOR_ID = 'property-direct';
export const IN_HOUSE_VENDOR_NAME = appConfig.brand.defaultName;

export const SESSION_KEYS = {
  superAdmin: appConfig.storageKeys.superAdminSession,
  vendorAdmin: appConfig.storageKeys.vendorAdminSession,
  customerAuth: appConfig.storageKeys.customerAuthSession,
};

export function sanitizeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return undefined;
}

export function generateStrongPassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%';
  const all = upper + lower + digits + symbols;
  const pick = (chars: string) =>
    chars[Math.floor(Math.random() * chars.length)];
  const base = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = base.length; i < length; i++) {
    base.push(pick(all));
  }
  return base.sort(() => Math.random() - 0.5).join('');
}

export function escapeCsvCell(
  value: string | number | boolean | null | undefined
): string {
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula injection characters
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
