import { isUuid, textField } from '@/lib/validation';
import type { SiteCondition, WeatherCondition } from '@/types/database';

const VALID_WEATHERS: WeatherCondition[] = ['ensolarado', 'nublado', 'chuvoso', 'impraticavel'];
const VALID_CONDITIONS: SiteCondition[] = ['praticavel', 'impraticavel_parcial', 'impraticavel_total'];

export const WEATHER_LABELS: Record<WeatherCondition, string> = {
  ensolarado: 'Ensolarado',
  nublado: 'Nublado',
  chuvoso: 'Chuvoso',
  impraticavel: 'Impraticável',
};

export const CONDITION_LABELS: Record<SiteCondition, string> = {
  praticavel: 'Praticável',
  impraticavel_parcial: 'Parcialmente impraticável',
  impraticavel_total: 'Totalmente impraticável',
};

export const RDO_PHOTOS_BUCKET = 'rdo-photos';
export const MAX_RDO_RAW_PHOTO_BYTES = 20 * 1024 * 1024;
export const MAX_RDO_UPLOAD_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_RDO_PHOTO_DIMENSION = 1600;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;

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

export function validateRdoPhotoFile(file: File): void {
  const mime = (file.type || '').toLowerCase();
  const hasValidMime = mime ? ALLOWED_MIME_TYPES.has(mime) : false;
  const hasValidExt = ALLOWED_EXTENSIONS.test(file.name || '');

  if (!hasValidMime && !hasValidExt) {
    throw new Error('Formato de imagem não suportado. Envie arquivos JPG, PNG, WEBP ou HEIC.');
  }

  if (file.size <= 0) {
    throw new Error('O arquivo de imagem selecionado está vazio.');
  }

  if (file.size > MAX_RDO_RAW_PHOTO_BYTES) {
    throw new Error('A foto selecionada excede o limite de 20 MB.');
  }
}

function inferExtension(file: File): string {
  const match = file.name.match(/\.([a-zA-Z0-9]+)$/);
  if (match) {
    return match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  }
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpg';
}

export async function compressRdoPhoto(file: File): Promise<{
  blob: Blob;
  contentType: string;
  extension: string;
}> {
  validateRdoPhotoFile(file);

  const fallback = () => {
    if (file.size > MAX_RDO_UPLOAD_PHOTO_BYTES) {
      throw new Error('Não foi possível compactar a foto para menos de 5 MB.');
    }
    return {
      blob: file,
      contentType: file.type || 'image/jpeg',
      extension: inferExtension(file),
    };
  };

  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return fallback();
  }

  try {
    const bitmap = await createImageBitmap(file);
    try {
      const largestSide = Math.max(bitmap.width, bitmap.height);
      const scale = largestSide > MAX_RDO_PHOTO_DIMENSION ? MAX_RDO_PHOTO_DIMENSION / largestSide : 1;
      const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
      const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return fallback();
      }

      ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
      const compressed = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.8);
      });

      if (!compressed || compressed.size <= 0) {
        return fallback();
      }

      if (compressed.size > MAX_RDO_UPLOAD_PHOTO_BYTES) {
        throw new Error('A imagem compactada ainda excede 5 MB.');
      }

      return {
        blob: compressed,
        contentType: 'image/jpeg',
        extension: 'jpg',
      };
    } finally {
      bitmap.close();
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('5 MB')) {
      throw error;
    }
    return fallback();
  }
}
