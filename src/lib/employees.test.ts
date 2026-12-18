import { describe, expect, test } from 'vitest';

import {
  daysUntil,
  describeDueDate,
  dueDateState,
  effectiveAsoStatus,
  hasAsoAlert,
  nrAlerts,
  parseFieldEmployee,
} from '@/lib/employees';

const TODAY = '2026-12-18';

function employeeForm(values: Record<string, string>): FormData {
  const form = new FormData();
  form.set('full_name', 'João da Silva');
  form.set('role_title', 'Pedreiro');
  form.set('contract_type', 'clt');
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
}

describe('vencimentos', () => {
  test('daysUntil conta dias corridos, inclusive virando o ano', () => {
    expect(daysUntil('2026-12-18', TODAY)).toBe(0);
    expect(daysUntil('2027-01-17', TODAY)).toBe(30);
    expect(daysUntil('2026-12-15', TODAY)).toBe(-3);
  });

  test('dueDateState classifica ausente, vencido, vencendo e em dia', () => {
    expect(dueDateState(null, TODAY)).toBe('missing');
    expect(dueDateState('2026-12-17', TODAY)).toBe('expired');
    expect(dueDateState('2026-12-18', TODAY)).toBe('expiring');
    expect(dueDateState('2027-01-17', TODAY)).toBe('expiring');
    expect(dueDateState('2027-01-18', TODAY)).toBe('ok');
  });

  test('describeDueDate gera textos curtos', () => {
    expect(describeDueDate(null, TODAY)).toBe('Não informado');
    expect(describeDueDate('2026-12-17', TODAY)).toBe('Vencido há 1 dia');
    expect(describeDueDate('2026-12-08', TODAY)).toBe('Vencido há 10 dias');
    expect(describeDueDate('2026-12-18', TODAY)).toBe('Vence hoje');
    expect(describeDueDate('2026-12-19', TODAY)).toBe('Vence amanhã');
    expect(describeDueDate('2027-01-02', TODAY)).toBe('Vence em 15 dias');
    expect(describeDueDate('2027-06-01', TODAY)).toBe('Em dia');
  });

  test('ASO "em dia" com data vencida passa a contar como vencido', () => {
    expect(effectiveAsoStatus({ aso_status: 'em_dia', aso_due_date: '2026-12-01' }, TODAY)).toBe('vencido');
    expect(effectiveAsoStatus({ aso_status: 'em_dia', aso_due_date: '2027-06-01' }, TODAY)).toBe('em_dia');
    expect(effectiveAsoStatus({ aso_status: 'pendente', aso_due_date: null }, TODAY)).toBe('pendente');
  });

  test('hasAsoAlert e nrAlerts sinalizam o que vence em até 30 dias', () => {
    expect(hasAsoAlert({ aso_status: 'em_dia', aso_due_date: '2027-06-01' }, TODAY)).toBe(false);
    expect(hasAsoAlert({ aso_status: 'em_dia', aso_due_date: '2027-01-05' }, TODAY)).toBe(true);
    expect(hasAsoAlert({ aso_status: 'pendente', aso_due_date: null }, TODAY)).toBe(true);

    expect(nrAlerts({ nr35_due_date: '2026-12-01', nr10_due_date: null, nr18_due_date: '2027-01-10' }, TODAY)).toEqual([
      { label: 'NR-35 (Altura)', dueDate: '2026-12-01', state: 'expired' },
      { label: 'NR-18 (Construção)', dueDate: '2027-01-10', state: 'expiring' },
    ]);
    expect(nrAlerts({ nr35_due_date: '2027-08-01', nr10_due_date: null, nr18_due_date: null }, TODAY)).toEqual([]);
  });
});

describe('parseFieldEmployee', () => {
  test('aceita CPF formatado, diária com vírgula, datas e desativação', () => {
    const values = parseFieldEmployee(
      employeeForm({
        document_cpf: '123.456.789-01',
        daily_cost: '185,50',
        aso_status: 'em_dia',
        aso_due_date: '2027-03-01',
        nr35_due_date: '2027-05-20',
        nr10_due_date: '',
        is_active: 'false',
      }),
    );
    expect(values.document_cpf).toBe('12345678901');
    expect(values.daily_cost_cents).toBe(18550);
    expect(values.aso_due_date).toBe('2027-03-01');
    expect(values.nr35_due_date).toBe('2027-05-20');
    expect(values.nr10_due_date).toBeNull();
    expect(values.is_active).toBe(false);
  });

  test('rejeita CPF incompleto e data inexistente', () => {
    expect(() => parseFieldEmployee(employeeForm({ document_cpf: '123' }))).toThrow(/CPF/);
    expect(() => parseFieldEmployee(employeeForm({ aso_due_date: '2027-02-30' }))).toThrow(/ASO/);
  });
});
