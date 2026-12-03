import type { User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import { isUserRole } from '@/lib/validation';
import type { UserProfile, UserRole } from '@/types/database';

export class AccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccessError';
  }
}

export interface TenantContext {
  supabase: typeof supabase;
  user: User;
  profile: UserProfile;
  companyId: string;
}

export async function getTenantContext(): Promise<TenantContext> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new AccessError('Sessão expirada ou não autenticada. Faça login novamente.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('id, company_id, role, is_active, full_name, email, created_at')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile) {
    throw new AccessError('Perfil de usuário não encontrado.');
  }

  if (profile.is_active !== true) {
    await supabase.auth.signOut({ scope: 'local' });
    throw new AccessError('Acesso desativado. Procure um administrador da empresa.');
  }

  if (!profile.company_id || !isUserRole(profile.role)) {
    throw new AccessError('Configuração de empresa ou papel de acesso inválida.');
  }

  return {
    supabase,
    user,
    profile: profile as UserProfile,
    companyId: profile.company_id,
  };
}

export function isProjectManager(role: UserRole): boolean {
  return role === 'admin' || role === 'manager';
}

export function requireProjectManager(role: UserRole): void {
  if (!isProjectManager(role)) {
    throw new AccessError('Permissão insuficiente. Acesso restrito a administradores e gerentes.');
  }
}

export function actionError(error: unknown, fallback: string): { success: false; error: string } {
  if (error instanceof AccessError) {
    return { success: false, error: error.message };
  }
  console.error('[Service error]:', error);
  return { success: false, error: fallback };
}
