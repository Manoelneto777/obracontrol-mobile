import { isUuid, textField } from '@/lib/validation';
import type { SiteCondition, WeatherCondition } from '@/types/database';

const VALID_WEATHERS: WeatherCondition[] = ['ensolarado', 'nublado', 'chuvoso', 'impraticavel'];
const VALID_CONDITIONS: SiteCondition[] = ['praticavel', 'impraticavel_parcial', 'impraticavel_total'];

export function parseDailyWorkReport(form: FormData): {
  project_id: string;
  report_date: string;
  weather_morning: WeatherCondition;
  weather_afternoon: WeatherCondition;
  site_condition: SiteCondition;
  workforce_count: number;
  activities_performed: string;
  equipment_used: string | null;
  occurrences_notes: string | null;
} {
  const projectId = textField(form, 'project_id');
  const reportDate = textField(form, 'report_date') || new Date().toISOString().slice(0, 10);
  const weatherMorning = (textField(form, 'weather_morning') || 'ensolarado') as WeatherCondition;
  const weatherAfternoon = (textField(form, 'weather_afternoon') || 'ensolarado') as WeatherCondition;
  const siteCondition = (textField(form, 'site_condition') || 'praticavel') as SiteCondition;
  const rawWorkforce = textField(form, 'workforce_count');
  const activitiesPerformed = textField(form, 'activities_performed');
  const equipmentUsed = textField(form, 'equipment_used');
  const occurrencesNotes = textField(form, 'occurrences_notes');

  if (!isUuid(projectId)) {
    throw new Error('Obra vinculada obrigatória e inválida.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate) || reportDate < '1900-01-01' || reportDate > '9999-12-31') {
    throw new Error('Data do relatório diário inválida.');
  }

  const parsedDate = new Date(`${reportDate}T12:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== reportDate) {
    throw new Error('Data do relatório inexistente no calendário.');
  }

  if (!VALID_WEATHERS.includes(weatherMorning) || !VALID_WEATHERS.includes(weatherAfternoon)) {
    throw new Error('Condição climática informada inválida.');
  }

  if (!VALID_CONDITIONS.includes(siteCondition)) {
    throw new Error('Condição de praticabilidade do canteiro inválida.');
  }

  const workforceCount = rawWorkforce ? Number(rawWorkforce) : 0;
  if (!Number.isInteger(workforceCount) || workforceCount < 0 || workforceCount > 10000) {
    throw new Error('Efetivo de trabalhadores deve ser um número inteiro positivo.');
  }

  if (!activitiesPerformed || activitiesPerformed.length < 5 || activitiesPerformed.length > 3000) {
    throw new Error('Descreva as atividades executadas no dia (entre 5 e 3.000 caracteres).');
  }

  if (equipmentUsed && equipmentUsed.length > 1000) {
    throw new Error('A lista de equipamentos deve ter no máximo 1.000 caracteres.');
  }

  if (occurrencesNotes && occurrencesNotes.length > 2000) {
    throw new Error('As ocorrências e observações devem ter no máximo 2.000 caracteres.');
  }

  return {
    project_id: projectId,
    report_date: reportDate,
    weather_morning: weatherMorning,
    weather_afternoon: weatherAfternoon,
    site_condition: siteCondition,
    workforce_count: workforceCount,
    activities_performed: activitiesPerformed,
    equipment_used: equipmentUsed || null,
    occurrences_notes: occurrencesNotes || null,
  };
}
