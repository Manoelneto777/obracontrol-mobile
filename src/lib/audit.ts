import { isUuid } from '@/lib/validation';
import type { AuditEntity, AuditOperation, Json } from '@/types/database';

export const auditEntities: Record<AuditEntity, string> = {
  projects: 'Obras',
  tasks: 'Tarefas',
  expenses: 'Despesas',
  users: 'Integrantes e acessos',
};
export const auditOperations: Record<AuditOperation, string> = {
  INSERT: 'Criação',
  UPDATE: 'Alteração',
  DELETE: 'Exclusão',
};
export const auditFields: Record<string, string> = {
  name: 'Nome',
  budget: 'Orçamento',
  status: 'Situação',
  progress: 'Progresso',
  title: 'Título',
  assignee_id: 'Responsável',
  due_date: 'Prazo',
  project_id: 'Obra',
  description: 'Descrição',
  category: 'Categoria',
  amount_cents: 'Valor',
  expense_date: 'Data da despesa',
  payment_status: 'Pagamento',
  full_name: 'Nome do integrante',
  role: 'Papel',
  is_active: 'Acesso ativo',
};
export interface AuditFilters {
  from: string | null;
  to: string | null;
  entity: AuditEntity | null;
  operation: AuditOperation | null;
  actor: string | null;
  record: string | null;
  project: string | null;
  page: number;
}
function dateFilter(value: string | null) {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value < '1900-01-01' ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw new Error('Informe um período válido.');
  return value;
}
export function parseAuditFilters(params: Record<string, unknown>): AuditFilters {
  const field = (name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') throw new Error('Filtros inválidos.');
    return value.trim() || null;
  };
  const from = dateFilter(field('from'));
  const to = dateFilter(field('to'));
  const entity = field('entity');
  const operation = field('operation');
  const actor = field('actor');
  const record = field('record');
  const project = field('project');
  const rawPage = field('page') || '1';
  const page = Number(rawPage);
  if (from && to && from > to) throw new Error('O início do período deve ser anterior ao fim.');
  if (entity !== null && entity !== 'projects' && entity !== 'tasks' && entity !== 'expenses' && entity !== 'users')
    throw new Error('Tipo de registro inválido.');
  if (operation !== null && operation !== 'INSERT' && operation !== 'UPDATE' && operation !== 'DELETE')
    throw new Error('Operação inválida.');
  if ((actor && actor !== 'system' && !isUuid(actor)) || (record && !isUuid(record)) || (project && !isUuid(project)))
    throw new Error('Identificador inválido.');
  if (!/^\d+$/.test(rawPage) || !Number.isSafeInteger(page) || page < 1 || page > 100000)
    throw new Error('Página inválida.');
  return { from, to, entity, operation, actor, record, project, page };
}
export function auditPageHref(filters: AuditFilters, page: number): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page })) if (value !== null) query.set(key, String(value));
  return `/dashboard/audit?${query.toString()}`;
}
export function auditValue(snapshot: Json | null, field: string): string {
  if (snapshot === null || typeof snapshot !== 'object' || Array.isArray(snapshot) || !(field in snapshot)) return '—';
  const value = snapshot[field];
  if (field === 'is_active' && typeof value === 'boolean') return value ? 'Ativo' : 'Desativado';
  if (value === null || value === undefined) return 'Não informado';
  const labels: Record<string, string> = {
    todo: 'A fazer',
    doing: 'Em andamento',
    done: 'Concluído',
    pending: 'A pagar',
    paid: 'Pago',
    cancelled: 'Cancelado',
    planejamento: 'Planejamento',
    em_andamento: 'Em andamento',
    concluido: 'Concluído',
    pausado: 'Pausado',
    materiais: 'Materiais',
    mao_de_obra: 'Mão de obra',
    equipamentos: 'Equipamentos',
    servicos: 'Serviços',
    transporte: 'Transporte',
    outros: 'Outros',
    admin: 'Administrador',
    manager: 'Gerente',
    member: 'Colaborador',
  };
  if (typeof value === 'string' && ['status', 'payment_status', 'category', 'role'].includes(field))
    return labels[value] || value;
  if (field === 'budget' && typeof value === 'number')
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  if (field === 'amount_cents' && typeof value === 'number' && Number.isSafeInteger(value)) {
    return `R$ ${Math.floor(value / 100).toLocaleString('pt-BR')},${String(value % 100).padStart(2, '0')}`;
  }
  if (field === 'progress' && typeof value === 'number') return `${value}%`;
  if (typeof value === 'string' && ['expense_date', 'due_date'].includes(field))
    return value.split('-').reverse().join('/');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
