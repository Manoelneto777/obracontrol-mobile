import type { EmployeeAsoStatus, EmployeeContractType, FieldEmployeeWithDetails } from '@/types/database';

/**
 * Conversão entre o funcionário salvo e os campos do formulário de cadastro/edição.
 * Os valores do formulário são sempre texto; `parseFieldEmployee` faz a validação final.
 */
export interface EmployeeFormValues {
  full_name: string;
  document_cpf: string;
  phone: string;
  role_title: string;
  contract_type: EmployeeContractType;
  daily_cost: string;
  current_project_id: string;
  aso_status: EmployeeAsoStatus;
  aso_due_date: string;
  nr35_due_date: string;
  nr10_due_date: string;
  nr18_due_date: string;
  is_active: boolean;
}

export type EmployeeTextField = {
  [K in keyof EmployeeFormValues]: EmployeeFormValues[K] extends string ? K : never;
}[keyof EmployeeFormValues];

function formatCpfInput(cpf: string | null): string {
  const digits = (cpf ?? '').replace(/\D/g, '');
  if (digits.length !== 11) return digits;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function centsToInput(cents: number): string {
  return cents > 0 ? (cents / 100).toFixed(2).replace('.', ',') : '';
}

export function employeeToFormValues(employee: FieldEmployeeWithDetails | null): EmployeeFormValues {
  return {
    full_name: employee?.full_name ?? '',
    document_cpf: formatCpfInput(employee?.document_cpf ?? null),
    phone: employee?.phone ?? '',
    role_title: employee?.role_title ?? '',
    contract_type: employee?.contract_type ?? 'clt',
    daily_cost: centsToInput(employee?.daily_cost_cents ?? 0),
    current_project_id: employee?.current_project_id ?? '',
    aso_status: employee?.aso_status ?? 'em_dia',
    aso_due_date: employee?.aso_due_date ?? '',
    nr35_due_date: employee?.nr35_due_date ?? '',
    nr10_due_date: employee?.nr10_due_date ?? '',
    nr18_due_date: employee?.nr18_due_date ?? '',
    is_active: employee?.is_active ?? true,
  };
}

export function formValuesToFormData(values: EmployeeFormValues): FormData {
  const form = new FormData();
  form.set('full_name', values.full_name);
  form.set('document_cpf', values.document_cpf);
  form.set('phone', values.phone);
  form.set('role_title', values.role_title);
  form.set('contract_type', values.contract_type);
  form.set('daily_cost', values.daily_cost);
  form.set('current_project_id', values.current_project_id);
  form.set('aso_status', values.aso_status);
  form.set('aso_due_date', values.aso_due_date);
  form.set('nr35_due_date', values.nr35_due_date);
  form.set('nr10_due_date', values.nr10_due_date);
  form.set('nr18_due_date', values.nr18_due_date);
  form.set('is_active', values.is_active ? 'true' : 'false');
  return form;
}
