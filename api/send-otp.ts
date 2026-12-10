import { createClient } from '@supabase/supabase-js';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
}

interface SendOtpBody {
  phone?: string;
}

interface MessageCentralTokenResponse {
  status?: number;
  token?: string;
}

interface MessageCentralSendResponse {
  responseCode?: number;
  message?: string;
  data?: {
    verificationId?: string;
    mobileNumber?: string;
    responseCode?: string;
    errorMessage?: string | null;
    timeout?: string | number;
    transactionId?: string;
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

function parseBody(body: unknown): SendOtpBody {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as SendOtpBody;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as SendOtpBody;
  }
  return {};
}

/**
 * Resolves a valid Message Central `authToken`:
 * - If the provided `MESSAGE_CENTRAL_API_KEY` / `MESSAGECENTRAL_AUTH_TOKEN` is already
 *   a long JWT / authToken (contains '.' or length > 64), use it directly.
 * - Otherwise, treat it as a password/key (encode to Base64 if needed) and request
 *   an authToken from Message Central `/auth/v1/authentication/token`.
 */
async function resolveMessageCentralAuthToken(
  customerId: string,
  rawKeyOrToken: string
): Promise<string> {
  const trimmed = rawKeyOrToken.trim();
  if (trimmed.includes('.') || trimmed.length > 64) {
    return trimmed;
  }

  const isAlreadyBase64 = /^[A-Za-z0-9+/]+={0,2}$/.test(trimmed) && trimmed.length % 4 === 0;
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
    const json = (await resp.json().catch(() => ({}))) as MessageCentralTokenResponse;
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

  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 10-digit Indian mobile number.',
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

  // If MESSAGE_CENTRAL_API_KEY is not configured yet in local preview, provide a clean demo verification ID
  // so UI testing never gets blocked.
  if (!rawApiKey || rawApiKey.startsWith('PASTE_') || rawApiKey.startsWith('YOUR_')) {
    return res.status(200).json({
      success: true,
      verificationId: `DEMO-VERIFY-${cleanPhone}-${Date.now()}`,
      timeout: 60,
      isDemoMode: true,
      demoOtp: '1234',
      message:
        'Local Preview Demo OTP active (use code 1234). Set MESSAGE_CENTRAL_API_KEY in Vercel / .env for live SMS delivery.',
    });
  }

  try {
    const authToken = await resolveMessageCentralAuthToken(customerId, rawApiKey);
    const endpoint = `https://cpaas.messagecentral.com/verification/v3/send?countryCode=91&customerId=${encodeURIComponent(
      customerId
    )}&flowType=SMS&mobileNumber=${encodeURIComponent(cleanPhone)}`;

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        authToken,
      },
    });

    const data = (await upstream
      .json()
      .catch(() => ({}))) as MessageCentralSendResponse;

    const code = Number(data.responseCode || upstream.status);
    const verificationId = String(data.data?.verificationId || '').trim();
    const timeoutVal = Number(data.data?.timeout || 60);
    const timeout =
      Number.isFinite(timeoutVal) && timeoutVal > 0 ? Math.round(timeoutVal) : 60;

    if ((code === 200 || code === 506) && verificationId) {
      if (SUPABASE_URL && SUPABASE_KEY) {
        try {
          const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
          await supabase.from('otp_verifications').insert({
            phone: cleanPhone,
            session_id: verificationId,
            verified: false,
            expires_at: expiresAt,
          });
        } catch {
          // Non-blocking if otp_verifications table is optional
        }
      }

      return res.status(200).json({
        success: true,
        verificationId,
        timeout,
      });
    }

    return res.status(502).json({
      success: false,
      message:
        data.data?.errorMessage ||
        data.message ||
        'Could not send OTP right now. Please try again.',
    });
  } catch (err) {
    console.error('[send-otp] Unexpected error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not send OTP right now. Please try again.',
    });
  }
}
