import { actionError, getTenantContext, requireProjectManager } from '@/lib/auth';
import { isTaskStatus, isUuid, parseTaskPlanning, textField } from '@/lib/validation';
import type { Task, TaskStatus } from '@/types/database';

export interface TaskActionState {
  error?: string | null;
  success?: boolean;
}

export type TaskWithProject = Task & { project_name?: string };

export async function getTasksByProject(projectId: string): Promise<Task[]> {
  const { supabase, companyId } = await getTenantContext();
  if (!isUuid(projectId)) return [];

  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('project_id', projectId)
    .eq('company_id', companyId)
    .order('created_at');

  if (error) throw new Error('Não foi possível carregar as tarefas.');
  return data ?? [];
}

export async function getAllTasks(): Promise<TaskWithProject[]> {
  const { supabase, companyId } = await getTenantContext();
  const { data, error } = await supabase
    .from('tasks')
    .select('*, projects!tasks_project_company_fkey(name)')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false });

  if (error) throw new Error('Não foi possível carregar as tarefas.');

  return (data ?? []).map(({ projects, ...task }) => {
    const project = Array.isArray(projects) ? projects[0] : projects;
    return {
      ...task,
      project_name: (project as { name?: string } | null)?.name ?? 'Obra indisponível',
    } as TaskWithProject;
  });
}

export async function createTask(projectId: string, form: FormData): Promise<TaskActionState> {
  const title = textField(form, 'title');
  const status = textField(form, 'status') || 'todo';

  let planning: ReturnType<typeof parseTaskPlanning>;
  try {
    planning = parseTaskPlanning(form);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Planejamento inválido.' };
  }

  if (!isUuid(projectId) || !title || title.length > 500 || !isTaskStatus(status)) {
    return {
      success: false,
      error: 'Informe uma obra válida, título de até 500 caracteres e situação válida.',
    };
  }

  try {
    const { supabase, companyId } = await getTenantContext();
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('company_id', companyId)
      .maybeSingle();

    if (projectError || !project) {
      return { success: false, error: 'Obra não encontrada ou acesso não permitido.' };
    }

    const { error } = await supabase
      .from('tasks')
      .insert({ project_id: projectId, company_id: companyId, title, status, ...planning });

    if (error) return { success: false, error: 'Não foi possível cadastrar a tarefa.' };
    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível cadastrar a tarefa.');
  }
}

export async function updateTask(taskId: string, projectId: string, form: FormData): Promise<TaskActionState> {
  const title = textField(form, 'title');
  const status = textField(form, 'status');

  if (!isUuid(taskId) || !isUuid(projectId) || !title || title.length > 500 || !isTaskStatus(status)) {
    return { success: false, error: 'Confira os dados da tarefa.' };
  }

  let planning: ReturnType<typeof parseTaskPlanning>;
  try {
    planning = parseTaskPlanning(form);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Planejamento inválido.' };
  }

  try {
    const { supabase, companyId } = await getTenantContext();
    const { data, error } = await supabase
      .from('tasks')
      .update({ title, status, ...planning })
      .eq('id', taskId)
      .eq('project_id', projectId)
      .eq('company_id', companyId)
      .select('id')
      .maybeSingle();

    if (error || !data) {
      return { success: false, error: 'Não foi possível salvar. Confira se o responsável pertence à equipe.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível atualizar a tarefa.');
  }
}

export async function updateTaskStatus(
  taskId: string,
  status: TaskStatus,
  projectId: string,
): Promise<TaskActionState> {
  if (!isUuid(taskId) || !isUuid(projectId) || !isTaskStatus(status)) {
    return { success: false, error: 'Tarefa ou situação inválida.' };
  }

  try {
    const { supabase, companyId } = await getTenantContext();
    const { data, error } = await supabase
      .from('tasks')
      .update({ status })
      .eq('id', taskId)
      .eq('project_id', projectId)
      .eq('company_id', companyId)
      .select('id')
      .maybeSingle();

    if (error || !data) {
      return { success: false, error: 'Tarefa não encontrada ou alteração não permitida.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível atualizar a tarefa.');
  }
}

export async function deleteTask(taskId: string, projectId: string): Promise<TaskActionState> {
  if (!isUuid(taskId) || !isUuid(projectId)) {
    return { success: false, error: 'Tarefa inválida.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { data, error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId)
      .eq('project_id', projectId)
      .eq('company_id', companyId)
      .select('id')
      .maybeSingle();

    if (error || !data) {
      return { success: false, error: 'Tarefa não encontrada ou exclusão não permitida.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível excluir a tarefa.');
  }
}
