import type { ProjectStatus, TaskStatus, UserRole } from '@/types/database';

export function isUserRole(value: string): value is UserRole {
  return value === 'admin' || value === 'manager' || value === 'member';
}

export function textField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}
export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
export function isProjectStatus(value: string): value is ProjectStatus {
  return ['planejamento', 'em_andamento', 'concluido', 'pausado'].includes(value);
}
export function isTaskStatus(value: string): value is TaskStatus {
  return ['todo', 'doing', 'done'].includes(value);
}
export function parseTaskPlanning(form: FormData): {
  assignee_id: string | null;
  due_date: string | null;
} {
  const assignee = textField(form, 'assignee_id');
  const dueDate = textField(form, 'due_date');
  if (assignee && !isUuid(assignee)) throw new Error('Responsável inválido.');
  if (dueDate) {
    const date = new Date(`${dueDate}T12:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
      dueDate < '1900-01-01' ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dueDate
    ) {
      throw new Error('Informe uma data de prazo válida.');
    }
  }
  return { assignee_id: assignee || null, due_date: dueDate || null };
}
export function parseProject(form: FormData): {
  name: string;
  status: ProjectStatus;
  budget: number;
  progress: number;
} {
  const name = textField(form, 'name');
  const status = textField(form, 'status') || 'planejamento';
  const rawBudget = textField(form, 'budget');
  const rawProgress = textField(form, 'progress') || '0';
  if (!name || name.length > 200) throw new Error('Informe um nome de obra com até 200 caracteres.');
  if (!isProjectStatus(status)) throw new Error('Situação da obra inválida.');
  if (!/^\d{1,10}([.,]\d{1,2})?$/.test(rawBudget)) {
    throw new Error('Informe um orçamento não negativo com até duas casas decimais, sem separador de milhar.');
  }
  const budget = Number(rawBudget.replace(',', '.'));
  const progress = Number(rawProgress);
  if (!/^\d{1,3}$/.test(rawProgress) || !Number.isInteger(progress) || progress > 100) {
    throw new Error('O progresso deve ser um inteiro entre 0 e 100.');
  }
  return { name, status, budget, progress };
}
