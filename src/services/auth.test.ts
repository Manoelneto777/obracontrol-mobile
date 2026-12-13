import { beforeEach, describe, expect, test, vi } from 'vitest';

import { NATIVE_AUTH_REDIRECT_URL, parseAuthCallbackUrl } from '@/lib/auth-redirect';
import { handleAuthCallbackUrl, requestPasswordReset, resendSignupConfirmation, updatePassword } from '@/services/auth';

const { authMock, fromMock, isNativeMock } = vi.hoisted(() => ({
  authMock: {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    getUser: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    exchangeCodeForSession: vi.fn(),
    verifyOtp: vi.fn(),
    setSession: vi.fn(),
  },
  fromMock: vi.fn(),
  isNativeMock: vi.fn(() => false),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: isNativeMock,
  },
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: authMock,
    from: fromMock,
  },
}));

describe('Auth deep links, recuperação de senha e reenvio de confirmação', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isNativeMock.mockReturnValue(false);
  });

  test('parseAuthCallbackUrl interpreta PKCE code, token_hash, hash de recovery e erro', () => {
    const pkce = parseAuthCallbackUrl(`${NATIVE_AUTH_REDIRECT_URL}?code=abc-123`);
    expect(pkce.isAuthCallback).toBe(true);
    expect(pkce.code).toBe('abc-123');

    const otp = parseAuthCallbackUrl('https://app.obracontrol.com/auth/callback?token_hash=xyz&type=signup');
    expect(otp.isAuthCallback).toBe(true);
    expect(otp.tokenHash).toBe('xyz');
    expect(otp.type).toBe('signup');

    const implicitRecovery = parseAuthCallbackUrl(
      `${NATIVE_AUTH_REDIRECT_URL}#access_token=at1&refresh_token=rt1&type=recovery`,
    );
    expect(implicitRecovery.isAuthCallback).toBe(true);
    expect(implicitRecovery.accessToken).toBe('at1');
    expect(implicitRecovery.refreshToken).toBe('rt1');
    expect(implicitRecovery.type).toBe('recovery');

    const ignored = parseAuthCallbackUrl('https://app.obracontrol.com/tabs/obras');
    expect(ignored.isAuthCallback).toBe(false);
  });

  test('requestPasswordReset usa redirect nativo quando está no app Capacitor', async () => {
    isNativeMock.mockReturnValue(true);
    authMock.resetPasswordForEmail.mockResolvedValue({ error: null });

    const res = await requestPasswordReset('Engenheiro@Empresa.com ');
    expect(res.success).toBe(true);
    expect(authMock.resetPasswordForEmail).toHaveBeenCalledWith('engenheiro@empresa.com', {
      redirectTo: NATIVE_AUTH_REDIRECT_URL,
    });
  });

  test('resendSignupConfirmation reenvia confirmação com emailRedirectTo nativo', async () => {
    isNativeMock.mockReturnValue(true);
    authMock.resend.mockResolvedValue({ error: null });

    const res = await resendSignupConfirmation('Novo@Empresa.com');
    expect(res.success).toBe(true);
    expect(authMock.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'novo@empresa.com',
      options: { emailRedirectTo: NATIVE_AUTH_REDIRECT_URL },
    });
  });

  test('updatePassword valida tamanho mínimo de 15 caracteres antes de chamar Supabase', async () => {
    const invalid = await updatePassword('curta123');
    expect(invalid.success).toBe(false);
    expect(authMock.updateUser).not.toHaveBeenCalled();

    authMock.updateUser.mockResolvedValue({ error: null });
    const valid = await updatePassword('SenhaSeguraComMaisDe15!');
    expect(valid.success).toBe(true);
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: 'SenhaSeguraComMaisDe15!' });
  });

  test('handleAuthCallbackUrl troca code PKCE e identifica fluxo recovery', async () => {
    authMock.exchangeCodeForSession.mockResolvedValue({
      data: { session: { access_token: 'tok' }, redirectType: 'recovery' },
      error: null,
    });

    const res = await handleAuthCallbackUrl(`${NATIVE_AUTH_REDIRECT_URL}?code=pkce-code`);
    expect(res).toEqual({
      handled: true,
      type: 'recovery',
      hasSession: true,
      error: null,
    });
    expect(authMock.exchangeCodeForSession).toHaveBeenCalledWith('pkce-code');
  });
});
