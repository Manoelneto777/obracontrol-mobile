import { actionError, getTenantContext, requireProjectManager } from '@/lib/auth';
import { parseExpense } from '@/lib/finance';
import { isUuid } from '@/lib/validation';
import type { Expense, ExpenseCategory, ExpenseStatus, FinancialSummary } from '@/types/database';

export interface FinanceActionState {
  success?: boolean;
  error?: string;
}

export interface FinanceFilters {
  projectId: string | null;
  status: ExpenseStatus | 'active' | 'all';
  category: ExpenseCategory | null;
  page: number;
}

export interface FinanceResult {
  expenses: Expense[];
  count: number;
  summary: FinancialSummary;
  pageSize: number;
}

export async function getFinance(filters: FinanceFilters): Promise<FinanceResult> {
  const { supabase, companyId, profile } = await getTenantContext();
  requireProjectManager(profile.role);

  if (
    !Number.isSafeInteger(filters.page) ||
    filters.page < 1 ||
    filters.page > 100000 ||
    (filters.projectId && !isUuid(filters.projectId))
  ) {
    throw new Error('Filtros inválidos.');
  }

  const pageSize = 20;
  let query = supabase.from('expenses').select('*', { count: 'exact' }).eq('company_id', companyId);

  if (filters.projectId) query = query.eq('project_id', filters.projectId);
  if (filters.category) query = query.eq('category', filters.category);
  if (filters.status === 'active') query = query.neq('payment_status', 'cancelled');
  else if (filters.status !== 'all') query = query.eq('payment_status', filters.status);

  const [list, totals] = await Promise.all([
    query
      .order('expense_date', { ascending: false })
      .order('id')
      .range((filters.page - 1) * pageSize, filters.page * pageSize - 1),
    supabase.rpc('get_financial_summary', { project_filter: filters.projectId }),
  ]);

  if (list.error || totals.error || !totals.data?.[0]) {
    throw new Error('Não foi possível carregar os dados financeiros.');
  }

  return {
    expenses: (list.data ?? []) as Expense[],
    count: list.count ?? 0,
    summary: totals.data[0] as FinancialSummary,
    pageSize,
  };
}

export async function saveExpense(id: string | null, form: FormData): Promise<FinanceActionState> {
  if (id !== null && !isUuid(id)) return { error: 'Despesa inválida.' };

  let values: ReturnType<typeof parseExpense>;
  try {
    values = parseExpense(form);
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Dados inválidos.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', values.project_id)
      .eq('company_id', companyId)
      .maybeSingle();

    if (projectError || !project) {
      return { error: 'Obra indisponível ou acesso não permitido.' };
    }

    if (id) {
      const { project_id, ...updates } = values;
      const { data, error } = await supabase
        .from('expenses')
        .update(updates)
        .eq('id', id)
        .eq('project_id', project_id)
        .eq('company_id', companyId)
        .neq('payment_status', 'cancelled')
        .select('id')
        .maybeSingle();

      if (error || !data) {
        return { error: 'Despesa indisponível, cancelada ou alteração não permitida.' };
      }
    } else {
      const { error } = await supabase.from('expenses').insert({ ...values, company_id: companyId });
      if (error) return { error: 'Não foi possível cadastrar a despesa.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível salvar a despesa.');
  }
}

export async function cancelExpense(id: string, projectId: string): Promise<FinanceActionState> {
  if (!isUuid(id) || !isUuid(projectId)) return { error: 'Despesa inválida.' };

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { data, error } = await supabase
      .from('expenses')
      .update({ payment_status: 'cancelled' })
      .eq('id', id)
      .eq('project_id', projectId)
      .eq('company_id', companyId)
      .neq('payment_status', 'cancelled')
      .select('id')
      .maybeSingle();

    if (error || !data) {
      return { error: 'Despesa indisponível ou cancelamento não permitido.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível cancelar a despesa.');
  }
}
