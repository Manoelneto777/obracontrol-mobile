import { actionError, getTenantContext, requireProjectManager } from '@/lib/auth';
import { compressRdoPhoto, parseDailyWorkReport, RDO_PHOTOS_BUCKET } from '@/lib/rdo';
import { isUuid } from '@/lib/validation';
import type { DailyWorkReportWithDetails, SiteCondition } from '@/types/database';

export interface RdoActionState {
  success?: boolean;
  error?: string;
  reportId?: string;
}

export interface RdoFilters {
  projectId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  condition?: SiteCondition | 'all' | null;
}

export interface RdoPhoto {
  name: string;
  path: string;
  signedUrl: string;
  createdAt?: string | null;
}

export interface RdoPhotoListResult {
  photos: RdoPhoto[];
  storageUnavailable?: boolean;
  error?: string;
}

export interface RdoPhotoUploadResult {
  success: boolean;
  uploaded: number;
  failed: number;
  error?: string;
}

export async function getDailyReports(filters: RdoFilters = {}): Promise<DailyWorkReportWithDetails[]> {
  const { supabase, companyId } = await getTenantContext();

  let query = supabase
    .from('daily_work_reports')
    .select(
      `
      *,
      project:projects(name)
    `,
    )
    .eq('company_id', companyId);

  if (filters.projectId && isUuid(filters.projectId)) {
    query = query.eq('project_id', filters.projectId);
  }

  if (filters.startDate) {
    query = query.gte('report_date', filters.startDate);
  }

  if (filters.endDate) {
    query = query.lte('report_date', filters.endDate);
  }

  if (filters.condition && filters.condition !== 'all') {
    query = query.eq('site_condition', filters.condition);
  }

  const { data, error } = await query.order('report_date', { ascending: false });

  if (error || !data) {
    console.error('[getDailyReports error]:', error);
    throw new Error('Não foi possível carregar os relatórios diários de obra.');
  }

  const authorIds = Array.from(new Set(data.map((d) => d.created_by).filter((id): id is string => Boolean(id))));
  const authorMap = new Map<string, string>();

  if (authorIds.length > 0) {
    const { data: authors } = await supabase.from('users').select('id, full_name, email').in('id', authorIds);

    if (authors) {
      for (const a of authors) {
        authorMap.set(a.id, a.full_name || a.email);
      }
    }
  }

  return data.map((item) => {
    const project = Array.isArray(item.project) ? item.project[0] : item.project;
    const authorName = item.created_by
      ? authorMap.get(item.created_by) || 'Responsável Técnico'
      : 'Responsável Técnico';
    return {
      ...item,
      project_name: project?.name ?? null,
      author_name: authorName,
    } as DailyWorkReportWithDetails;
  });
}

export async function getDailyReport(id: string): Promise<DailyWorkReportWithDetails | null> {
  if (!isUuid(id)) return null;

  const { supabase, companyId } = await getTenantContext();

  const { data, error } = await supabase
    .from('daily_work_reports')
    .select(
      `
      *,
      project:projects(name)
    `,
    )
    .eq('id', id)
    .eq('company_id', companyId)
    .maybeSingle();

  if (error || !data) return null;

  const project = Array.isArray(data.project) ? data.project[0] : data.project;
  let authorName = 'Responsável Técnico';

  if (data.created_by) {
    const { data: author } = await supabase
      .from('users')
      .select('full_name, email')
      .eq('id', data.created_by)
      .maybeSingle();

    if (author) {
      authorName = author.full_name || author.email || authorName;
    }
  }

  return {
    ...data,
    project_name: project?.name ?? null,
    author_name: authorName,
  } as DailyWorkReportWithDetails;
}

export async function saveDailyReport(id: string | null, form: FormData): Promise<RdoActionState> {
  if (id !== null && !isUuid(id)) {
    return { error: 'Identificador de RDO inválido.' };
  }

  let values: ReturnType<typeof parseDailyWorkReport>;
  try {
    values = parseDailyWorkReport(form);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Dados inválidos.' };
  }

  try {
    const { supabase, companyId, profile, user } = await getTenantContext();
    requireProjectManager(profile.role);

    // Confirma que a obra pertence à empresa
    const { data: project } = await supabase
      .from('projects')
      .select('id')
      .eq('id', values.project_id)
      .eq('company_id', companyId)
      .maybeSingle();

    if (!project) {
      return { error: 'Obra vinculada não encontrada na empresa.' };
    }

    if (id) {
      const { data, error } = await supabase
        .from('daily_work_reports')
        .update({
          report_date: values.report_date,
          weather_morning: values.weather_morning,
          weather_afternoon: values.weather_afternoon,
          site_condition: values.site_condition,
          workforce_count: values.workforce_count,
          activities_performed: values.activities_performed,
          equipment_used: values.equipment_used,
          occurrences_notes: values.occurrences_notes,
        })
        .eq('id', id)
        .eq('company_id', companyId)
        .select('id')
        .maybeSingle();

      if (error) {
        if (error.code === '23505') {
          return { error: 'Já existe um RDO cadastrado para esta obra nesta data.' };
        }
        return { error: 'Não foi possível atualizar o RDO.' };
      }

      if (!data) {
        return { error: 'RDO não encontrado ou alteração não permitida.' };
      }

      return { success: true, reportId: data.id };
    }

    const { data, error } = await supabase
      .from('daily_work_reports')
      .insert({
        ...values,
        company_id: companyId,
        created_by: user.id,
      })
      .select('id')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        return { error: 'Já existe um RDO cadastrado para esta obra nesta data.' };
      }
      return { error: 'Não foi possível cadastrar o RDO.' };
    }

    return { success: true, reportId: data?.id };
  } catch (error) {
    return actionError(error, 'Não foi possível salvar o Relatório Diário de Obra.');
  }
}

export async function deleteDailyReport(id: string): Promise<RdoActionState> {
  if (!isUuid(id)) {
    return { error: 'RDO inválido.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { data, error } = await supabase
      .from('daily_work_reports')
      .delete()
      .eq('id', id)
      .eq('company_id', companyId)
      .select('id')
      .maybeSingle();

    if (error || !data) {
      return { error: 'RDO não encontrado ou exclusão não permitida.' };
    }

    // Limpeza best-effort das fotos do RDO no Storage
    try {
      const folder = `${companyId}/${id}`;
      const { data: files } = await supabase.storage.from(RDO_PHOTOS_BUCKET).list(folder, { limit: 100 });
      const paths = (files ?? [])
        .filter((f) => Boolean(f.name) && !f.name.startsWith('.'))
        .map((f) => `${folder}/${f.name}`);
      if (paths.length > 0) {
        await supabase.storage.from(RDO_PHOTOS_BUCKET).remove(paths);
      }
    } catch {
      // Bucket pode ainda não estar provisionado; não falha a exclusão do registro principal.
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível excluir o RDO.');
  }
}

export async function listDailyReportPhotos(reportId: string): Promise<RdoPhotoListResult> {
  if (!isUuid(reportId)) {
    return { photos: [], error: 'RDO inválido.' };
  }

  try {
    const { supabase, companyId } = await getTenantContext();
    const folder = `${companyId}/${reportId}`;

    const { data: files, error } = await supabase.storage.from(RDO_PHOTOS_BUCKET).list(folder, {
      limit: 50,
      sortBy: { column: 'created_at', order: 'asc' },
    });

    if (error) {
      const bucketMissing = /not found|does not exist/i.test(error.message);
      return {
        photos: [],
        storageUnavailable: bucketMissing,
        error: bucketMissing
          ? 'Bucket de fotos (rdo-photos) não configurado no Supabase Storage.'
          : 'Não foi possível carregar as fotos do RDO.',
      };
    }

    const validFiles = (files ?? []).filter((f) => Boolean(f.name) && !f.name.startsWith('.') && f.id !== null);
    if (validFiles.length === 0) {
      return { photos: [] };
    }

    const paths = validFiles.map((f) => `${folder}/${f.name}`);
    const { data: signed, error: signError } = await supabase.storage
      .from(RDO_PHOTOS_BUCKET)
      .createSignedUrls(paths, 3600);

    if (signError || !signed) {
      return { photos: [], error: 'Não foi possível gerar links das fotos do RDO.' };
    }

    const signedByPath = new Map<string, string>();
    for (const item of signed) {
      if (item.path && item.signedUrl) {
        signedByPath.set(item.path, item.signedUrl);
      }
    }

    const photos: RdoPhoto[] = [];
    for (const file of validFiles) {
      const fullPath = `${folder}/${file.name}`;
      const signedUrl = signedByPath.get(fullPath);
      if (signedUrl) {
        photos.push({
          name: file.name,
          path: fullPath,
          signedUrl,
          createdAt: file.created_at ?? null,
        });
      }
    }

    return { photos };
  } catch (error) {
    return {
      photos: [],
      error: error instanceof Error ? error.message : 'Erro ao listar fotos do RDO.',
    };
  }
}

export async function uploadDailyReportPhotos(reportId: string, files: File[]): Promise<RdoPhotoUploadResult> {
  if (!isUuid(reportId)) {
    return { success: false, uploaded: 0, failed: files.length, error: 'RDO inválido.' };
  }
  if (files.length === 0) {
    return { success: true, uploaded: 0, failed: 0 };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    const { data: report } = await supabase
      .from('daily_work_reports')
      .select('id')
      .eq('id', reportId)
      .eq('company_id', companyId)
      .maybeSingle();

    if (!report) {
      return {
        success: false,
        uploaded: 0,
        failed: files.length,
        error: 'RDO não encontrado na empresa.',
      };
    }

    let uploaded = 0;
    let failed = 0;
    let firstError: string | undefined;

    for (let index = 0; index < files.length; index++) {
      try {
        const prepared = await compressRdoPhoto(files[index]);
        const uniqueSuffix =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID().slice(0, 8)
            : Math.random().toString(36).slice(2, 10);
        const filePath = `${companyId}/${reportId}/${Date.now()}-${index}-${uniqueSuffix}.${prepared.extension}`;

        const { error: uploadError } = await supabase.storage.from(RDO_PHOTOS_BUCKET).upload(filePath, prepared.blob, {
          contentType: prepared.contentType,
          cacheControl: '3600',
          upsert: false,
        });

        if (uploadError) {
          failed++;
          firstError ??= /bucket not found/i.test(uploadError.message)
            ? 'Bucket rdo-photos não encontrado no Supabase Storage.'
            : uploadError.message;
        } else {
          uploaded++;
        }
      } catch (err) {
        failed++;
        firstError ??= err instanceof Error ? err.message : 'Falha ao preparar foto.';
      }
    }

    return {
      success: failed === 0,
      uploaded,
      failed,
      error: failed > 0 ? firstError || `${failed} foto(s) não puderam ser enviadas.` : undefined,
    };
  } catch (error) {
    const res = actionError(error, 'Não foi possível enviar as fotos do RDO.');
    return { success: false, uploaded: 0, failed: files.length, error: res.error };
  }
}

export async function deleteDailyReportPhoto(photoPath: string): Promise<RdoActionState> {
  if (!photoPath || photoPath.includes('..')) {
    return { error: 'Caminho de foto inválido.' };
  }

  try {
    const { supabase, companyId, profile } = await getTenantContext();
    requireProjectManager(profile.role);

    if (!photoPath.startsWith(`${companyId}/`)) {
      return { error: 'Acesso não permitido a esta foto.' };
    }

    const { error } = await supabase.storage.from(RDO_PHOTOS_BUCKET).remove([photoPath]);
    if (error) {
      return { error: 'Não foi possível remover a foto do Storage.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível remover a foto.');
  }
}
