import { isUuid, textField } from '@/lib/validation';
import type { EmployeeAsoStatus, EmployeeContractType, EpiStatus, FieldEmployee } from '@/types/database';

export const EPI_STATUS_LABELS: Record<EpiStatus, string> = {
  entregue: 'Entregue',
  devolvido: 'Devolvido',
  danificado_substituido: 'Substituído',
};

export const ASO_LABELS: Record<EmployeeAsoStatus, string> = {
  em_dia: 'ASO em dia',
  pendente: 'ASO pendente',
  vencido: 'ASO vencido',
};

export const CONTRACT_LABELS: Record<EmployeeContractType, string> = {
  clt: 'CLT',
  pj: 'PJ',
  diarista: 'Diarista',
  terceirizado: 'Terceirizado',
};

// ---------------------------------------------------------------------------
// Vencimentos de ASO e treinamentos NR
// ---------------------------------------------------------------------------

/** Antecedência (em dias) com que um vencimento passa a gerar alerta. */
export const EXPIRING_WINDOW_DAYS = 30;

export type DueDateState = 'missing' | 'ok' | 'expiring' | 'expired';

export type NrDueDateField = 'nr35_due_date' | 'nr10_due_date' | 'nr18_due_date';

export const NR_TRAININGS: { field: NrDueDateField; label: string }[] = [
  { field: 'nr35_due_date', label: 'NR-35 (Altura)' },
  { field: 'nr10_due_date', label: 'NR-10 (Elétrica)' },
  { field: 'nr18_due_date', label: 'NR-18 (Construção)' },
];

function isoToUtcMs(isoDate: string): number {
  return Date.parse(`${isoDate.slice(0, 10)}T00:00:00.000Z`);
}

/** Dias corridos de `today` até `dueDate` (negativo quando já venceu). */
export function daysUntil(dueDate: string, today: string): number {
  return Math.round((isoToUtcMs(dueDate) - isoToUtcMs(today)) / 86_400_000);
}

/** Situação de um vencimento. Vence no próprio dia = ainda válido, mas em alerta. */
export function dueDateState(
  dueDate: string | null | undefined,
  today: string,
  windowDays: number = EXPIRING_WINDOW_DAYS,
): DueDateState {
  if (!dueDate) return 'missing';
  const days = daysUntil(dueDate, today);
  if (days < 0) return 'expired';
  if (days <= windowDays) return 'expiring';
  return 'ok';
}

/** Texto curto para um vencimento: "Vencido há 3 dias", "Vence hoje", "Vence em 12 dias". */
export function describeDueDate(dueDate: string | null | undefined, today: string): string {
  if (!dueDate) return 'Não informado';
  const days = daysUntil(dueDate, today);
  if (days < 0) return days === -1 ? 'Vencido há 1 dia' : `Vencido há ${-days} dias`;
  if (days === 0) return 'Vence hoje';
  if (days === 1) return 'Vence amanhã';
  return days <= EXPIRING_WINDOW_DAYS ? `Vence em ${days} dias` : 'Em dia';
}

/**
 * Situação efetiva do ASO: um ASO marcado "em dia" cuja data de vencimento
 * já passou é tratado como vencido, para o alerta não depender de alguém
 * lembrar de trocar o status manualmente.
 */
export function effectiveAsoStatus(
  employee: Pick<FieldEmployee, 'aso_status' | 'aso_due_date'>,
  today: string,
): EmployeeAsoStatus {
  if (employee.aso_status === 'em_dia' && dueDateState(employee.aso_due_date, today) === 'expired') {
    return 'vencido';
  }
  return employee.aso_status;
}

export function hasAsoAlert(employee: Pick<FieldEmployee, 'aso_status' | 'aso_due_date'>, today: string): boolean {
  if (effectiveAsoStatus(employee, today) !== 'em_dia') return true;
  return dueDateState(employee.aso_due_date, today) === 'expiring';
}

export function nrAlerts(
  employee: Pick<FieldEmployee, NrDueDateField>,
  today: string,
): { label: string; dueDate: string; state: 'expiring' | 'expired' }[] {
  return NR_TRAININGS.flatMap(({ field, label }) => {
    const dueDate = employee[field];
    const state = dueDateState(dueDate, today);
    return dueDate && (state === 'expiring' || state === 'expired') ? [{ label, dueDate, state }] : [];
  });
}

// ---------------------------------------------------------------------------
// Validação dos formulários
// ---------------------------------------------------------------------------

function parseOptionalDate(rawDate: string, fieldName: string): string | null {
  if (!rawDate) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || rawDate < '1900-01-01' || rawDate > '9999-12-31') {
    throw new Error(`Data de ${fieldName} inválida.`);
  }
  const date = new Date(`${rawDate}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== rawDate) {
    throw new Error(`Data de ${fieldName} inexistente.`);
  }
  return rawDate;
}

export function parseFieldEmployee(form: FormData): {
  full_name: string;
  document_cpf: string | null;
  role_title: string;
  contract_type: EmployeeContractType;
  phone: string | null;
  daily_cost_cents: number;
  current_project_id: string | null;
  aso_status: EmployeeAsoStatus;
  aso_due_date: string | null;
  nr35_due_date: string | null;
  nr10_due_date: string | null;
  nr18_due_date: string | null;
  is_active: boolean;
} {
  const fullName = textField(form, 'full_name');
  const rawCpf = textField(form, 'document_cpf').replace(/[^\d]/g, '');
  const roleTitle = textField(form, 'role_title');
  const contractType = textField(form, 'contract_type') as EmployeeContractType;
  const phone = textField(form, 'phone');
  const rawDailyCost = textField(form, 'daily_cost');
  const currentProjectId = textField(form, 'current_project_id');
  const asoStatus = (textField(form, 'aso_status') || 'em_dia') as EmployeeAsoStatus;
  const asoDueDate = textField(form, 'aso_due_date');
  const nr35DueDate = textField(form, 'nr35_due_date');
  const nr10DueDate = textField(form, 'nr10_due_date');
  const nr18DueDate = textField(form, 'nr18_due_date');
  const isActiveRaw = form.get('is_active');
  const isActive = isActiveRaw === null ? true : isActiveRaw === 'true' || isActiveRaw === 'on';

  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    throw new Error('Informe o nome completo do funcionário (2 a 120 caracteres).');
  }

  if (rawCpf && rawCpf.length !== 11) {
    throw new Error('CPF deve conter exatamente 11 dígitos numéricos.');
  }

  if (!roleTitle || roleTitle.length < 2 || roleTitle.length > 80) {
    throw new Error('Informe a função/cargo do funcionário (ex: Pedreiro, Servente).');
  }

  const validContracts: EmployeeContractType[] = ['clt', 'pj', 'diarista', 'terceirizado'];
  if (!validContracts.includes(contractType)) {
    throw new Error('Tipo de contratação inválido.');
  }

  if (phone && (phone.length < 8 || phone.length > 20)) {
    throw new Error('Telefone para contato inválido.');
  }

  let dailyCostCents = 0;
  if (rawDailyCost) {
    if (!/^\d{1,8}([.,]\d{1,2})?$/.test(rawDailyCost)) {
      throw new Error('Informe um valor de diária/custo válido sem separador de milhar.');
    }
    const [integers, decimals = ''] = rawDailyCost.replace(',', '.').split('.');
    dailyCostCents = Number(integers) * 100 + Number(decimals.padEnd(2, '0').slice(0, 2));
  }

  if (currentProjectId && !isUuid(currentProjectId)) {
    throw new Error('Obra vinculada inválida.');
  }

  const validAsoStatuses: EmployeeAsoStatus[] = ['em_dia', 'vencido', 'pendente'];
  if (!validAsoStatuses.includes(asoStatus)) {
    throw new Error('Situação do ASO inválida.');
  }

  return {
    full_name: fullName,
    document_cpf: rawCpf || null,
    role_title: roleTitle,
    contract_type: contractType,
    phone: phone || null,
    daily_cost_cents: dailyCostCents,
    current_project_id: currentProjectId || null,
    aso_status: asoStatus,
    aso_due_date: parseOptionalDate(asoDueDate, 'ASO'),
    nr35_due_date: parseOptionalDate(nr35DueDate, 'NR-35 (Altura)'),
    nr10_due_date: parseOptionalDate(nr10DueDate, 'NR-10 (Elétrica)'),
    nr18_due_date: parseOptionalDate(nr18DueDate, 'NR-18 (Construção)'),
    is_active: isActive,
  };
}

export function parseEmployeeEpi(form: FormData): {
  employee_id: string;
  project_id: string | null;
  epi_name: string;
  ca_number: string | null;
  delivered_at: string;
  status: EpiStatus;
  signature_received: boolean;
  notes: string | null;
} {
  const employeeId = textField(form, 'employee_id');
  const projectId = textField(form, 'project_id');
  const epiName = textField(form, 'epi_name');
  const caNumber = textField(form, 'ca_number');
  const deliveredAt = textField(form, 'delivered_at');
  const status = (textField(form, 'status') || 'entregue') as EpiStatus;
  const signatureReceived = form.get('signature_received') === 'true' || form.get('signature_received') === 'on';
  const notes = textField(form, 'notes');

  if (!isUuid(employeeId)) {
    throw new Error('Funcionário obrigatório.');
  }

  if (projectId && !isUuid(projectId)) {
    throw new Error('Obra vinculada inválida.');
  }

  if (!epiName || epiName.length < 2 || epiName.length > 150) {
    throw new Error('Informe o nome do equipamento de proteção (ex: Capacete com Jugular).');
  }

  if (caNumber && caNumber.length > 30) {
    throw new Error('Número de C.A. deve ter até 30 caracteres.');
  }

  const validStatuses: EpiStatus[] = ['entregue', 'devolvido', 'danificado_substituido'];
  if (!validStatuses.includes(status)) {
    throw new Error('Status do EPI inválido.');
  }

  if (notes && notes.length > 500) {
    throw new Error('Observações devem ter no máximo 500 caracteres.');
  }

  return {
    employee_id: employeeId,
    project_id: projectId || null,
    epi_name: epiName,
    ca_number: caNumber || null,
    delivered_at: parseOptionalDate(deliveredAt, 'Entrega') || new Date().toISOString().slice(0, 10),
    status,
    signature_received: signatureReceived,
    notes: notes || null,
  };
}
