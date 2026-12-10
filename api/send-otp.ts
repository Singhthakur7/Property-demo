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
  '';

const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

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

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'POST') {
    return res
      .status(405)
      .json({ success: false, message: 'Method Not Allowed' });
  }

  const customerId = (
    process.env.MESSAGECENTRAL_CUSTOMER_ID ||
    process.env.VITE_MESSAGECENTRAL_CUSTOMER_ID ||
    ''
  ).trim();
  const authToken = process.env.MESSAGECENTRAL_AUTH_TOKEN?.trim();

  if (!customerId || !authToken) {
    return res.status(503).json({
      success: false,
      message:
        'OTP gateway is not configured on the server yet. Set MESSAGECENTRAL_CUSTOMER_ID and MESSAGECENTRAL_AUTH_TOKEN in .env.',
    });
  }

  const parsed = parseBody(req.body);
  const cleanPhone = sanitizeIndianMobile(parsed.phone);

  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 10-digit Indian mobile number.',
    });
  }

  try {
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
        } catch (dbErr) {
          console.error('[send-otp] Failed to log OTP session:', dbErr);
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
      message: 'Could not send OTP right now. Please try again.',
    });
  } catch (err) {
    console.error('[send-otp] Unexpected error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not send OTP right now. Please try again.',
    });
  }
}
