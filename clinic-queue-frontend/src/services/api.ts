import type {
  BookingOptionsResponse,
  BookTokenRequest,
  BookTokenResponse,
  StaffLoginResponse,
  TokenStatusResponse,
} from '../types/queue';

export const CLINIC_SLUG = 'city-care-opd';

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data as T;
}

export const api = {
  // Public Patient Endpoints
  getBookingOptions: (slug = CLINIC_SLUG) =>
    request<BookingOptionsResponse>(`/api/public/clinics/${slug}/booking-options`),

  bookToken: (payload: BookTokenRequest, slug = CLINIC_SLUG) =>
    request<BookTokenResponse>(`/api/public/clinics/${slug}/tokens`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTokenStatus: (tokenId: string) =>
    request<TokenStatusResponse>(`/api/public/tokens/${tokenId}`),

  verifyPatientQR: (tokenId: string, sessionId: string, totpCode: string) =>
    request<{
      token_id: string;
      display_code: string;
      current_status: string;
      verified: boolean;
    }>(`/api/public/tokens/${tokenId}/verify-qr`, {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId, totp_code: totpCode }),
    }),

  // Staff Authentication
  loginStaff: (email: string, password: string) =>
    request<StaffLoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
};
