export function todayInSaoPaulo(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function isOverdue(task: { due_date: string | null; status: string }, today: string): boolean {
  return task.status !== 'done' && task.due_date !== null && task.due_date < today;
}

export function formatDueDate(value: string | null): string {
  return value ? value.split('-').reverse().join('/') : 'Sem prazo';
}
