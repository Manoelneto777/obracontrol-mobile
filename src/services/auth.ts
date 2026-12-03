import { supabase } from '@/lib/supabase';

export interface AuthState {
  error: string | null;
  success: boolean;
  message?: string | null;
  hasSession?: boolean;
}

export interface RegisterInput {
  companyName?: string;
  fullName: string;
  invitationToken?: string;
  email: string;
  password: string;
}

export async function login(rawEmail: string, password: string): Promise<AuthState> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || email.length > 254 || typeof password !== 'string' || !password || password.length > 128) {
    return { success: false, error: 'Informe um e-mail e senha válidos.' };
  }

  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return {
        success: false,
        error: 'Não foi possível entrar. Confira suas credenciais e a confirmação do e-mail.',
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
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (
    (!invitationToken && (!companyName || companyName.length > 200)) ||
    (invitationToken && !/^[0-9a-f]{64}$/.test(invitationToken)) ||
    !fullName ||
    fullName.length > 120 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return { success: false, error: 'Confira nome, empresa e e-mail informados.' };
  }

  if (typeof password !== 'string' || password.length < 15 || password.length > 128) {
    return { success: false, error: 'Use uma senha de 15 a 128 caracteres.' };
  }

  try {
    // Apenas o trigger provisiona empresa e perfil na transação de cadastro.
    // Metadados são nomes de exibição, nunca permissões ou tenant.
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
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
      message: hasSession
        ? null
        : 'Se o cadastro for elegível, você receberá um e-mail. Confirme seu endereço antes de entrar.',
    };
  } catch {
    return { success: false, error: 'Serviço de cadastro indisponível. Tente novamente mais tarde.' };
  }
}

export async function logout(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    throw new Error('Não foi possível encerrar a sessão. Tente novamente.');
  }
}
