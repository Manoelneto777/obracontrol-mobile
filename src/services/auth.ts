import type { EmailOtpType } from '@supabase/auth-js';

import { getAuthRedirectUrl, parseAuthCallbackUrl } from '@/lib/auth-redirect';
import { supabase } from '@/lib/supabase';

export interface AuthState {
  error: string | null;
  success: boolean;
  message?: string | null;
  hasSession?: boolean;
  needsEmailConfirmation?: boolean;
}

export interface RegisterInput {
  companyName?: string;
  fullName: string;
  invitationToken?: string;
  email: string;
  password: string;
}

export interface AuthCallbackResult {
  handled: boolean;
  type: 'recovery' | 'signup' | 'email' | null;
  hasSession: boolean;
  error: string | null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(rawEmail: string): string {
  return rawEmail.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return Boolean(email) && email.length <= 254 && EMAIL_REGEX.test(email);
}

export function isValidPassword(password: unknown): password is string {
  return typeof password === 'string' && password.length >= 15 && password.length <= 128;
}

export async function login(rawEmail: string, password: string): Promise<AuthState> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email) || typeof password !== 'string' || !password || password.length > 128) {
    return { success: false, error: 'Informe um e-mail e senha válidos.' };
  }

  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const emailNotConfirmed = /email not confirmed/i.test(error.message);
      return {
        success: false,
        needsEmailConfirmation: emailNotConfirmed,
        error: emailNotConfirmed
          ? 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada ou reenvie a confirmação abaixo.'
          : 'Não foi possível entrar. Confira suas credenciais e a confirmação do e-mail.',
      };
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    const profile =
      user && !userError ? await supabase.from('users').select('is_active').eq('id', user.id).maybeSingle() : null;

    if (!profile?.data?.is_active || profile.error) {
      await supabase.auth.signOut({ scope: 'local' });
      return { success: false, error: 'Acesso indisponível. Procure um administrador da empresa.' };
    }

    return { success: true, error: null };
  } catch {
    return { success: false, error: 'Serviço de autenticação indisponível. Tente novamente mais tarde.' };
  }
}

export async function register(input: RegisterInput): Promise<AuthState> {
  const companyName = (input.companyName ?? '').trim();
  const fullName = input.fullName.trim();
  const invitationToken = (input.invitationToken ?? '').trim();
  const email = normalizeEmail(input.email);
  const password = input.password;

  if (
    (!invitationToken && (!companyName || companyName.length > 200)) ||
    (invitationToken && !/^[0-9a-f]{64}$/.test(invitationToken)) ||
    !fullName ||
    fullName.length > 120 ||
    !isValidEmail(email)
  ) {
    return { success: false, error: 'Confira nome, empresa e e-mail informados.' };
  }

  if (!isValidPassword(password)) {
    return { success: false, error: 'Use uma senha de 15 a 128 caracteres.' };
  }

  try {
    // Apenas o trigger provisiona empresa e perfil na transação de cadastro.
    // Metadados são nomes de exibição, nunca permissões ou tenant.
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
        data: invitationToken
          ? { invitation_token: invitationToken, full_name: fullName }
          : { company_name: companyName, full_name: fullName },
      },
    });

    if (error) {
      console.error('[Supabase signUp error]:', error.message, error.status);
      return {
        success: false,
        error: error.message || 'Não foi possível concluir o cadastro. Tente novamente mais tarde.',
      };
    }

    const hasSession = Boolean(data.session);
    return {
      success: true,
      error: null,
      hasSession,
      needsEmailConfirmation: !hasSession,
      message: hasSession
        ? null
        : 'Se o cadastro for elegível, você receberá um e-mail. Confirme seu endereço antes de entrar.',
    };
  } catch {
    return { success: false, error: 'Serviço de cadastro indisponível. Tente novamente mais tarde.' };
  }
}

export async function resendSignupConfirmation(rawEmail: string): Promise<AuthState> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return { success: false, error: 'Informe um e-mail válido para reenviar a confirmação.' };
  }

  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
      },
    });

    if (error) {
      if (error.status === 429) {
        return { success: false, error: 'Muitas tentativas em sequência. Aguarde alguns segundos antes de reenviar.' };
      }
      return {
        success: false,
        error: error.message || 'Não foi possível reenviar o e-mail de confirmação.',
      };
    }

    return {
      success: true,
      error: null,
      message: 'Se o e-mail estiver pendente de confirmação, enviamos um novo link para sua caixa de entrada.',
    };
  } catch {
    return { success: false, error: 'Não foi possível conectar ao serviço de e-mail. Tente novamente.' };
  }
}

export async function requestPasswordReset(rawEmail: string): Promise<AuthState> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return { success: false, error: 'Informe um e-mail válido para recuperar a senha.' };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl(),
    });

    if (error) {
      if (error.status === 429) {
        return { success: false, error: 'Muitas solicitações seguidas. Aguarde alguns instantes e tente novamente.' };
      }
      return {
        success: false,
        error: error.message || 'Não foi possível enviar o e-mail de recuperação.',
      };
    }

    return {
      success: true,
      error: null,
      message: 'Se o e-mail estiver cadastrado, enviamos um link para redefinição de senha.',
    };
  } catch {
    return { success: false, error: 'Serviço de recuperação indisponível. Tente novamente mais tarde.' };
  }
}

export async function updatePassword(newPassword: string): Promise<AuthState> {
  if (!isValidPassword(newPassword)) {
    return { success: false, error: 'A nova senha deve conter entre 15 e 128 caracteres.' };
  }

  try {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return {
        success: false,
        error: error.message || 'Não foi possível atualizar a senha. Solicite um novo link de recuperação.',
      };
    }

    return {
      success: true,
      error: null,
      message: 'Senha redefinida com sucesso!',
    };
  } catch {
    return { success: false, error: 'Não foi possível atualizar sua senha. Tente novamente.' };
  }
}

export async function handleAuthCallbackUrl(rawUrl: string): Promise<AuthCallbackResult> {
  const parsed = parseAuthCallbackUrl(rawUrl);
  if (!parsed.isAuthCallback) {
    return { handled: false, type: null, hasSession: false, error: null };
  }

  if (parsed.errorDescription) {
    return {
      handled: true,
      type: null,
      hasSession: false,
      error: parsed.errorDescription.replaceAll('+', ' '),
    };
  }

  try {
    if (parsed.code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
      if (error) {
        return {
          handled: true,
          type: null,
          hasSession: false,
          error: error.message || 'Link inválido ou expirado. Solicite um novo e-mail.',
        };
      }
      const redirectType = (data as { redirectType?: string | null } | null)?.redirectType ?? parsed.type;
      return {
        handled: true,
        type: redirectType === 'recovery' ? 'recovery' : 'email',
        hasSession: Boolean(data.session),
        error: null,
      };
    }

    if (parsed.tokenHash && parsed.type) {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: parsed.tokenHash,
        type: parsed.type as EmailOtpType,
      });
      if (error) {
        return {
          handled: true,
          type: null,
          hasSession: false,
          error: error.message || 'Token de verificação inválido ou expirado.',
        };
      }
      return {
        handled: true,
        type: parsed.type === 'recovery' ? 'recovery' : 'signup',
        hasSession: Boolean(data.session),
        error: null,
      };
    }

    if (parsed.accessToken && parsed.refreshToken) {
      const { data, error } = await supabase.auth.setSession({
        access_token: parsed.accessToken,
        refresh_token: parsed.refreshToken,
      });
      if (error) {
        return {
          handled: true,
          type: null,
          hasSession: false,
          error: error.message || 'Não foi possível validar a sessão do link.',
        };
      }
      return {
        handled: true,
        type: parsed.type === 'recovery' ? 'recovery' : 'email',
        hasSession: Boolean(data.session),
        error: null,
      };
    }

    return { handled: true, type: null, hasSession: false, error: null };
  } catch {
    return {
      handled: true,
      type: null,
      hasSession: false,
      error: 'Erro inesperado ao processar o link de autenticação.',
    };
  }
}

export async function logout(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    throw new Error('Não foi possível encerrar a sessão. Tente novamente.');
  }
}
