import { actionError, getTenantContext, requireProjectManager } from '@/lib/auth';
import { isUuid, parseProject } from '@/lib/validation';
import type { Project } from '@/types/database';

export interface ProjectActionState {
  error?: string | null;
  success?: boolean;
}

export async function getProjects(): Promise<Project[]> {
  const { supabase, companyId } = await getTenantContext();
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false });

  if (error) throw new Error('Não foi possível carregar as obras.');
  return data ?? [];
}

export async function getProject(id: string): Promise<Project | null> {
  const { supabase, companyId } = await getTenantContext();
  if (!isUuid(id)) return null;

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .eq('company_id', companyId)
    .maybeSingle();

  if (error) throw new Error('Não foi possível carregar a obra.');
  return data;
}

export async function createProject(form: FormData): Promise<ProjectActionState> {
  let values: ReturnType<typeof parseProject>;
  try {
    values = parseProject(form);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Dados inválidos.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { error } = await supabase.from('projects').insert({ ...values, company_id: companyId });
    if (error) return { success: false, error: 'Não foi possível cadastrar a obra.' };

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível cadastrar a obra.');
  }
}

export async function updateProject(id: string, form: FormData): Promise<ProjectActionState> {
  if (!isUuid(id)) return { success: false, error: 'Obra inválida.' };

  let values: ReturnType<typeof parseProject>;
  try {
    values = parseProject(form);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Dados inválidos.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);
    const expectedUpdatedAt = form.get('expected_updated_at');

    let query = supabase.from('projects').update(values).eq('id', id).eq('company_id', companyId);
    if (typeof expectedUpdatedAt === 'string' && expectedUpdatedAt) {
      query = query.eq('updated_at', expectedUpdatedAt);
    }

    const { data, error } = await query.select('id').maybeSingle();
    if (error || !data) {
      if (typeof expectedUpdatedAt === 'string' && expectedUpdatedAt) {
        const current = await supabase
          .from('projects')
          .select('updated_at')
          .eq('id', id)
          .eq('company_id', companyId)
          .maybeSingle();
        if (current.data && current.data.updated_at !== expectedUpdatedAt) {
          return {
            success: false,
            error:
              'Esta obra foi alterada concorrentemente por outro usuário. Atualize a tela e revise as alterações antes de salvar.',
          };
        }
      }
      return { success: false, error: 'Obra não encontrada ou alteração não permitida.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível atualizar a obra.');
  }
}

export async function deleteProject(id: string): Promise<ProjectActionState> {
  if (!isUuid(id)) return { success: false, error: 'Obra inválida.' };

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { data, error } = await supabase
      .from('projects')
      .delete()
      .eq('id', id)
      .eq('company_id', companyId)
      .select('id')
      .maybeSingle();

    if (error?.code === '23503' || error?.code === '23001') {
      return {
        success: false,
        error: 'Obras com registros financeiros não podem ser excluídas, mesmo que os lançamentos estejam cancelados.',
      };
    }
    if (error || !data) {
      return { success: false, error: 'Obra não encontrada ou exclusão não permitida.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível excluir a obra.');
  }
}
