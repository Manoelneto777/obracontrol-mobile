import { actionError, getTenantContext, requireProjectManager } from '@/lib/auth';
import { parseEmployeeEpi, parseFieldEmployee } from '@/lib/employees';
import { isUuid } from '@/lib/validation';
import type { EmployeeEpi, EpiStatus, FieldEmployeeWithDetails, SafetySummary } from '@/types/database';

export interface EmployeeActionState {
  success?: boolean;
  error?: string;
}

export interface EmployeeFilters {
  projectId?: string | null;
  status?: 'all' | 'active' | 'inactive';
  search?: string | null;
}

export async function getFieldEmployees(filters: EmployeeFilters = {}): Promise<FieldEmployeeWithDetails[]> {
  const { supabase, companyId } = await getTenantContext();

  let query = supabase
    .from('field_employees')
    .select(
      `
      *,
      project:projects(name),
      epis:employee_epis(id, status, epi_name, ca_number, delivered_at, signature_received)
    `,
    )
    .eq('company_id', companyId);

  if (filters.status === 'active') {
    query = query.eq('is_active', true);
  } else if (filters.status === 'inactive') {
    query = query.eq('is_active', false);
  }

  if (filters.projectId && isUuid(filters.projectId)) {
    query = query.eq('current_project_id', filters.projectId);
  }

  if (filters.search && filters.search.trim()) {
    query = query.ilike('full_name', `%${filters.search.trim()}%`);
  }

  const { data, error } = await query.order('full_name', { ascending: true });

  if (error || !data) {
    throw new Error('Não foi possível carregar a lista de funcionários.');
  }

  return data.map((item) => {
    const project = Array.isArray(item.project) ? item.project[0] : item.project;
    const episList = (item.epis as unknown as EmployeeEpi[]) || [];
    return {
      ...item,
      project_name: project?.name ?? null,
      epis: episList,
      epis_count: episList.filter((e) => e.status === 'entregue').length,
    } as FieldEmployeeWithDetails;
  });
}

export async function getSafetySummary(): Promise<SafetySummary> {
  const { supabase, companyId } = await getTenantContext();

  const [employeesRes, episRes] = await Promise.all([
    supabase
      .from('field_employees')
      .select('id, is_active, aso_status, aso_due_date, nr35_due_date, nr10_due_date, nr18_due_date')
      .eq('company_id', companyId),
    supabase.from('employee_epis').select('id, status, signature_received').eq('company_id', companyId),
  ]);

  const employees = employeesRes.data ?? [];
  const epis = episRes.data ?? [];

  const thirtyDaysAhead = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  let asoAlerts = 0;
  let nrAlerts = 0;

  for (const emp of employees) {
    if (!emp.is_active) continue;

    if (emp.aso_status === 'vencido' || emp.aso_status === 'pendente') {
      asoAlerts++;
    } else if (emp.aso_due_date && emp.aso_due_date <= thirtyDaysAhead) {
      asoAlerts++;
    }

    const nrs = [emp.nr35_due_date, emp.nr10_due_date, emp.nr18_due_date].filter(Boolean) as string[];
    const hasExpiringNr = nrs.some((due) => due <= thirtyDaysAhead);
    if (hasExpiringNr) {
      nrAlerts++;
    }
  }

  const deliveredEpisCount = epis.filter((e) => e.status === 'entregue' && e.signature_received).length;

  return {
    total_employees: employees.length,
    active_employees: employees.filter((e) => e.is_active).length,
    total_epis_delivered: deliveredEpisCount,
    aso_alerts_count: asoAlerts,
    nr_alerts_count: nrAlerts,
  };
}

export async function saveFieldEmployee(id: string | null, form: FormData): Promise<EmployeeActionState> {
  if (id !== null && !isUuid(id)) {
    return { error: 'Identificador de funcionário inválido.' };
  }

  let values: ReturnType<typeof parseFieldEmployee>;
  try {
    values = parseFieldEmployee(form);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Dados inválidos.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    if (values.current_project_id) {
      const { data: project } = await supabase
        .from('projects')
        .select('id')
        .eq('id', values.current_project_id)
        .eq('company_id', companyId)
        .maybeSingle();

      if (!project) {
        return { error: 'Obra vinculada não encontrada na empresa.' };
      }
    }

    if (id) {
      const { error } = await supabase.from('field_employees').update(values).eq('id', id).eq('company_id', companyId);

      if (error) {
        return { error: 'Não foi possível atualizar o funcionário.' };
      }
    } else {
      const { error } = await supabase.from('field_employees').insert({ ...values, company_id: companyId });

      if (error) {
        return { error: 'Não foi possível cadastrar o funcionário.' };
      }
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível salvar os dados do funcionário.');
  }
}

export async function toggleEmployeeActive(id: string, newActiveState: boolean): Promise<EmployeeActionState> {
  if (!isUuid(id)) {
    return { error: 'Funcionário inválido.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { error } = await supabase
      .from('field_employees')
      .update({ is_active: newActiveState })
      .eq('id', id)
      .eq('company_id', companyId);

    if (error) {
      return { error: 'Não foi possível alterar a situação do funcionário.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível atualizar o status do funcionário.');
  }
}

export async function saveEmployeeEpi(id: string | null, form: FormData): Promise<EmployeeActionState> {
  if (id !== null && !isUuid(id)) {
    return { error: 'Identificador de EPI inválido.' };
  }

  let values: ReturnType<typeof parseEmployeeEpi>;
  try {
    values = parseEmployeeEpi(form);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Dados inválidos.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { data: employee } = await supabase
      .from('field_employees')
      .select('id, current_project_id')
      .eq('id', values.employee_id)
      .eq('company_id', companyId)
      .maybeSingle();

    if (!employee) {
      return { error: 'Funcionário não encontrado na empresa.' };
    }

    const projectId = values.project_id || employee.current_project_id;

    if (id) {
      const { error } = await supabase
        .from('employee_epis')
        .update({
          project_id: projectId,
          epi_name: values.epi_name,
          ca_number: values.ca_number,
          delivered_at: values.delivered_at,
          status: values.status,
          signature_received: values.signature_received,
          notes: values.notes,
        })
        .eq('id', id)
        .eq('company_id', companyId);

      if (error) {
        return { error: 'Não foi possível atualizar o registro do EPI.' };
      }
    } else {
      const { error } = await supabase.from('employee_epis').insert({
        ...values,
        project_id: projectId,
        company_id: companyId,
      });

      if (error) {
        console.error('[saveEmployeeEpi error]:', error);
        return { error: error.message || 'Não foi possível registrar a entrega do EPI.' };
      }
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível registrar a entrega do EPI.');
  }
}

export async function updateEpiStatus(id: string, newStatus: EpiStatus): Promise<EmployeeActionState> {
  if (!isUuid(id)) {
    return { error: 'Identificador de EPI inválido.' };
  }

  const validStatuses: EpiStatus[] = ['entregue', 'devolvido', 'danificado_substituido'];
  if (!validStatuses.includes(newStatus)) {
    return { error: 'Status inválido.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { error } = await supabase
      .from('employee_epis')
      .update({ status: newStatus })
      .eq('id', id)
      .eq('company_id', companyId);

    if (error) {
      return { error: 'Não foi possível atualizar o status do EPI.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível alterar o status do EPI.');
  }
}

export async function getEmployeeEpis(employeeId: string): Promise<EmployeeEpi[]> {
  if (!isUuid(employeeId)) {
    throw new Error('Funcionário inválido.');
  }

  const { supabase, companyId } = await getTenantContext();

  const { data, error } = await supabase
    .from('employee_epis')
    .select('*')
    .eq('employee_id', employeeId)
    .eq('company_id', companyId)
    .order('delivered_at', { ascending: false });

  if (error || !data) {
    throw new Error('Não foi possível carregar o histórico de EPIs.');
  }

  return data;
}
