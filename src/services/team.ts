import { AccessError, actionError, getTenantContext } from '@/lib/auth';
import { isUserRole, isUuid, textField } from '@/lib/validation';
import type { TeamAccount, TeamInvitation, TeamMember, UserRole } from '@/types/database';

export interface TeamActionState {
  success?: boolean;
  error?: string;
  token?: string;
}

export type TeamInvitationSummary = Pick<
  TeamInvitation,
  'id' | 'email' | 'role' | 'created_at' | 'expires_at' | 'accepted_at' | 'revoked_at'
>;

export async function getTeamAccounts(): Promise<TeamAccount[]> {
  const { supabase, profile } = await getTenantContext();
  if (profile.role !== 'admin') return [];

  const { data, error } = await supabase.rpc('list_team_accounts');
  if (error) throw new Error('Não foi possível carregar a gestão de acessos.');
  return (data ?? []) as TeamAccount[];
}

export async function changeTeamAccess(
  id: string,
  role: UserRole,
  active: boolean,
  expectedRole: UserRole,
  expectedActive: boolean,
): Promise<TeamActionState> {
  if (
    !isUuid(id) ||
    !isUserRole(role) ||
    !isUserRole(expectedRole) ||
    typeof active !== 'boolean' ||
    typeof expectedActive !== 'boolean'
  ) {
    return { error: 'Dados de acesso inválidos.' };
  }

  try {
    const { supabase, profile, user } = await getTenantContext();
    if (profile.role !== 'admin') {
      throw new AccessError('Apenas administradores podem gerenciar acessos.');
    }
    if (id === user.id) {
      return { error: 'Não é permitido alterar o próprio acesso.' };
    }

    const { error } = await supabase.rpc('update_team_access', {
      target_user_id: id,
      new_role: role,
      new_active: active,
      expected_role: expectedRole,
      expected_active: expectedActive,
    });

    if (error?.code === '40001' || error?.code === '40P01') {
      return {
        error: 'Os dados mudaram ou outra alteração está em andamento. Atualize a tela e tente novamente.',
      };
    }
    if (error?.code === '23514') {
      return {
        error:
          'Alteração não permitida. A empresa deve manter um administrador ativo e você não pode alterar o próprio acesso.',
      };
    }
    if (error) return { error: 'Não foi possível alterar o acesso deste integrante.' };

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível alterar o acesso.');
  }
}

export async function getTeamMembers(): Promise<TeamMember[]> {
  const { supabase } = await getTenantContext();
  const { data, error } = await supabase.rpc('list_team_members');
  if (error) throw new Error('Não foi possível carregar a equipe.');
  return (data ?? []) as TeamMember[];
}

export async function getTeamInvitations(): Promise<TeamInvitationSummary[]> {
  const { supabase, companyId, profile } = await getTenantContext();
  if (profile.role !== 'admin') return [];

  const { data, error } = await supabase
    .from('team_invitations')
    .select('id, email, role, created_at, expires_at, accepted_at, revoked_at')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false });

  if (error) throw new Error('Não foi possível carregar os convites.');
  return (data ?? []) as TeamInvitationSummary[];
}

export async function inviteTeamMember(form: FormData): Promise<TeamActionState> {
  const email = textField(form, 'email').toLowerCase();
  const role = textField(form, 'role');

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (role !== 'member' && role !== 'manager')) {
    return { error: 'Informe um e-mail válido e escolha colaborador ou gerente.' };
  }

  try {
    const { supabase, profile } = await getTenantContext();
    if (profile.role !== 'admin') {
      throw new AccessError('Apenas administradores podem convidar.');
    }

    const { data, error } = await supabase.rpc('create_team_invitation', {
      invite_email: email,
      invite_role: role,
    });

    if (error || !data) {
      return {
        error: 'Não foi possível gerar o convite. Confira se a pessoa já está na equipe.',
      };
    }

    return { success: true, token: data as string };
  } catch (error) {
    return actionError(error, 'Não foi possível gerar o convite.');
  }
}

export async function revokeTeamInvitation(id: string): Promise<TeamActionState> {
  if (!isUuid(id)) return { error: 'Convite inválido.' };

  try {
    const { supabase, profile } = await getTenantContext();
    if (profile.role !== 'admin') {
      throw new AccessError('Apenas administradores podem cancelar convites.');
    }

    const { error } = await supabase.rpc('revoke_team_invitation', { invitation_id: id });
    if (error) return { error: 'Convite indisponível ou cancelamento não permitido.' };

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível cancelar o convite.');
  }
}
