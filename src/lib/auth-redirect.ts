import { Capacitor } from '@capacitor/core';

export const NATIVE_AUTH_SCHEME = 'obracontrol.mobile';
export const NATIVE_AUTH_REDIRECT_URL = `${NATIVE_AUTH_SCHEME}://auth/callback`;

export function getAuthRedirectUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return NATIVE_AUTH_REDIRECT_URL;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/auth/callback`;
  }
  return NATIVE_AUTH_REDIRECT_URL;
}

export interface ParsedAuthCallback {
  isAuthCallback: boolean;
  code: string | null;
  tokenHash: string | null;
  type: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  errorDescription: string | null;
}

export function parseAuthCallbackUrl(rawUrl: string): ParsedAuthCallback {
  const empty: ParsedAuthCallback = {
    isAuthCallback: false,
    code: null,
    tokenHash: null,
    type: null,
    accessToken: null,
    refreshToken: null,
    errorDescription: null,
  };

  if (!rawUrl) return empty;

  try {
    const parsed = new URL(rawUrl);
    const searchParams = parsed.searchParams;
    const hashRaw = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
    const hashParams = new URLSearchParams(hashRaw);

    const code = searchParams.get('code');
    const tokenHash = searchParams.get('token_hash') ?? hashParams.get('token_hash');
    const type = searchParams.get('type') ?? hashParams.get('type');
    const accessToken = hashParams.get('access_token') ?? searchParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token') ?? searchParams.get('refresh_token');
    const errorDescription =
      searchParams.get('error_description') ??
      hashParams.get('error_description') ??
      searchParams.get('error') ??
      hashParams.get('error');

    const matchesCallbackRoute =
      parsed.protocol === `${NATIVE_AUTH_SCHEME}:` ||
      parsed.pathname === '/auth/callback' ||
      parsed.pathname === '/reset-password';

    const hasAuthParams = Boolean(code || tokenHash || (accessToken && refreshToken) || errorDescription);

    if (!matchesCallbackRoute && !hasAuthParams) {
      return empty;
    }

    return {
      isAuthCallback: hasAuthParams || matchesCallbackRoute,
      code,
      tokenHash,
      type,
      accessToken,
      refreshToken,
      errorDescription,
    };
  } catch {
    return empty;
  }
}
