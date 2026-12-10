import { createClient } from '@supabase/supabase-js';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
}

interface VerifyOtpBody {
  phone?: string;
  otp?: string;
  verificationId?: string;
}

interface MessageCentralTokenResponse {
  status?: number;
  token?: string;
}

interface MessageCentralValidateResponse {
  responseCode?: number;
  message?: string;
  data?: {
    verificationId?: number | string;
    mobileNumber?: string;
    verificationStatus?: string;
    responseCode?: string;
    errorMessage?: string | null;
  };
}

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://ekkxtgbbqohqgczwxbgz.supabase.co';

const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_cgruKDSsmobTKe_YrT70XA_E14aMYOk';

function sanitizeIndianMobile(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function parseBody(body: unknown): VerifyOtpBody {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as VerifyOtpBody;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as VerifyOtpBody;
  }
  return {};
}

async function resolveMessageCentralAuthToken(
  customerId: string,
  rawKeyOrToken: string
): Promise<string> {
  const trimmed = rawKeyOrToken.trim();
  if (trimmed.includes('.') || trimmed.length > 64) {
    return trimmed;
  }

  const isAlreadyBase64 =
    /^[A-Za-z0-9+/]+={0,2}$/.test(trimmed) && trimmed.length % 4 === 0;
  const base64Key = isAlreadyBase64
    ? trimmed
    : Buffer.from(trimmed, 'utf-8').toString('base64');

  try {
    const tokenUrl = `https://cpaas.messagecentral.com/auth/v1/authentication/token?customerId=${encodeURIComponent(
      customerId
    )}&key=${encodeURIComponent(base64Key)}&scope=NEW&country=91`;
    const resp = await fetch(tokenUrl, {
      method: 'GET',
      headers: { accept: '*/*' },
    });
    const json = (await resp
      .json()
      .catch(() => ({}))) as MessageCentralTokenResponse;
    if (json.token) {
      return json.token.trim();
    }
  } catch {
    // Fall back to sending trimmed directly as authToken header
  }

  return trimmed;
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'POST') {
    return res
      .status(405)
      .json({ success: false, message: 'Method Not Allowed' });
  }

  const parsed = parseBody(req.body);
  const cleanPhone = sanitizeIndianMobile(parsed.phone);
  const cleanOtp = String(parsed.otp || '').replace(/\D/g, '').trim();
  let verificationId = String(parsed.verificationId || '')
    .trim()
    .slice(0, 128);

  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 10-digit Indian mobile number.',
    });
  }

  if (!/^\d{4,6}$/.test(cleanOtp)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 4 to 6 digit OTP.',
    });
  }

  const customerId = (
    process.env.MESSAGE_CENTRAL_CUSTOMER_ID ||
    process.env.MESSAGECENTRAL_CUSTOMER_ID ||
    process.env.VITE_MESSAGECENTRAL_CUSTOMER_ID ||
    'C-A5C536AF51554D5'
  ).trim();

  const rawApiKey = (
    process.env.MESSAGE_CENTRAL_API_KEY ||
    process.env.MESSAGECENTRAL_AUTH_TOKEN ||
    process.env.VITE_OTP_API_KEY ||
    ''
  ).trim();

  const supabase =
    SUPABASE_URL && SUPABASE_KEY
      ? createClient(SUPABASE_URL, SUPABASE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  const isDemoSession =
    verificationId.startsWith('DEMO-VERIFY-') ||
    !rawApiKey ||
    rawApiKey.startsWith('PASTE_') ||
    rawApiKey.startsWith('YOUR_');

  if (isDemoSession) {
    if (cleanOtp !== '1234' && cleanOtp !== '0000' && cleanOtp.length < 4) {
      return res.status(400).json({
        success: false,
        message: 'Invalid demo OTP. Enter 1234 to verify in preview mode.',
      });
    }
  } else {
    if (!verificationId && supabase) {
      try {
        const { data: latestOtp } = await supabase
          .from('otp_verifications')
          .select('session_id')
          .eq('phone', cleanPhone)
          .eq('verified', false)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latestOtp && (latestOtp as { session_id?: string }).session_id) {
          verificationId = String(
            (latestOtp as { session_id: string }).session_id
          ).trim();
        }
      } catch {
        // ignore
      }
    }

    if (!verificationId) {
      return res.status(400).json({
        success: false,
        message: 'OTP session expired. Please request a new OTP.',
      });
    }

    const authToken = await resolveMessageCentralAuthToken(
      customerId,
      rawApiKey
    );
    const endpoint = `https://cpaas.messagecentral.com/verification/v3/validateOtp?countryCode=91&mobileNumber=${encodeURIComponent(
      cleanPhone
    )}&verificationId=${encodeURIComponent(
      verificationId
    )}&customerId=${encodeURIComponent(customerId)}&code=${encodeURIComponent(
      cleanOtp
    )}`;

    const upstream = await fetch(endpoint, {
      method: 'GET',
      headers: {
        authToken,
      },
    });

    const data = (await upstream
      .json()
      .catch(() => ({}))) as MessageCentralValidateResponse;

    const code = Number(data.responseCode || upstream.status);
    const status = String(data.data?.verificationStatus || '').toUpperCase();

    if (code !== 200 || status !== 'VERIFICATION_COMPLETED') {
      return res.status(400).json({
        success: false,
        message:
          data.data?.errorMessage ||
          'Invalid or expired OTP. Please try again.',
      });
    }
  }

  // Look up existing user in Supabase `app_users` and update `is_phone_verified = true`
  let existingCustomer: Record<string, unknown> | null = null;
  if (supabase) {
    try {
      const { data: existingAppUser } = await supabase
        .from('app_users')
        .select('*')
        .in('phone', [cleanPhone, `+91${cleanPhone}`, `91${cleanPhone}`])
        .limit(1)
        .maybeSingle();

      if (existingAppUser) {
        const row = existingAppUser as Record<string, unknown>;
        existingCustomer = row;
        await supabase
          .from('app_users')
          .update({
            is_phone_verified: true,
          })
          .eq('id', row.id || '');
      }
    } catch {
      // Fallback to legacy `customers` lookup if `app_users` is still being migrated
    }

    const currentName = String(
      existingCustomer?.full_name || existingCustomer?.name || ''
    ).trim();

    if (!existingCustomer || !currentName) {
      try {
        const { data: custRows } = await supabase
          .from('customers')
          .select('*')
          .in('phone', [cleanPhone, `+91${cleanPhone}`, `91${cleanPhone}`])
          .limit(1);

        if (Array.isArray(custRows) && custRows.length > 0) {
          const cust = custRows[0] as Record<string, unknown>;
          existingCustomer = existingCustomer
            ? {
                ...cust,
                ...existingCustomer,
                full_name:
                  existingCustomer.full_name ||
                  existingCustomer.name ||
                  cust.full_name ||
                  cust.name,
                name:
                  existingCustomer.name ||
                  existingCustomer.full_name ||
                  cust.name ||
                  cust.full_name,
              }
            : cust;
        }
      } catch {
        // ignore
      }
    }
  }

  const resolvedName = String(
    existingCustomer?.full_name || existingCustomer?.name || ''
  ).trim();
  const hasName = resolvedName.length >= 2;

  if (existingCustomer && hasName) {
    return res.status(200).json({
      success: true,
      isNewUser: false,
      phone: cleanPhone,
      customer: {
        ...existingCustomer,
        phone: cleanPhone,
        full_name: resolvedName,
        name: resolvedName,
        is_phone_verified: true,
      },
    });
  }

  return res.status(200).json({
    success: true,
    isNewUser: true,
    phone: cleanPhone,
    customer: existingCustomer || null,
  });
}
