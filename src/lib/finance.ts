import { isUuid, textField } from '@/lib/validation';
import type { Expense, ExpenseCategory } from '@/types/database';

export type ExpenseInput = Pick<
  Expense,
  'project_id' | 'description' | 'category' | 'amount_cents' | 'expense_date'
> & { payment_status: 'pending' | 'paid' };

export const expenseCategories: Record<ExpenseCategory, string> = {
  materiais: 'Materiais',
  mao_de_obra: 'Mão de obra',
  equipamentos: 'Equipamentos',
  servicos: 'Serviços',
  transporte: 'Transporte',
  outros: 'Outros',
};
export const expenseStatuses = { pending: 'A pagar', paid: 'Pago', cancelled: 'Cancelado' };
export function isExpenseCategory(value: string): value is ExpenseCategory {
  return Object.hasOwn(expenseCategories, value);
}
export function formatMoney(cents: string | number | bigint): string {
  const value = BigInt(cents);
  const magnitude = value < BigInt(0) ? -value : value;
  return `${value < BigInt(0) ? '-' : ''}R$ ${(magnitude / BigInt(100)).toLocaleString('pt-BR')},${String(magnitude % BigInt(100)).padStart(2, '0')}`;
}
export function expenseAmountInput(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}
export function parseExpense(form: FormData): ExpenseInput {
  const project_id = textField(form, 'project_id');
  const description = textField(form, 'description');
  const category = textField(form, 'category');
  const amount = textField(form, 'amount');
  const expense_date = textField(form, 'expense_date');
  const payment_status = textField(form, 'payment_status');
  if (!isUuid(project_id)) throw new Error('Selecione uma obra válida.');
  if (!description || description.length > 300) throw new Error('Informe uma descrição com até 300 caracteres.');
  if (!isExpenseCategory(category)) throw new Error('Categoria inválida.');
  if (!/^\d{1,10}([.,]\d{1,2})?$/.test(amount))
    throw new Error('Informe um valor positivo com até duas casas decimais, sem separador de milhar.');
  const [units, fraction = ''] = amount.replace(',', '.').split('.');
  const amount_cents = Number(units) * 100 + Number(fraction.padEnd(2, '0'));
  if (amount_cents < 1 || amount_cents > 999999999999) throw new Error('Valor fora do limite permitido.');
  const date = new Date(`${expense_date}T12:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(expense_date) ||
    expense_date < '1900-01-01' ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== expense_date
  )
    throw new Error('Informe uma data válida.');
  if (payment_status !== 'pending' && payment_status !== 'paid') throw new Error('Situação de pagamento inválida.');
  return { project_id, description, category, amount_cents, expense_date, payment_status };
}
