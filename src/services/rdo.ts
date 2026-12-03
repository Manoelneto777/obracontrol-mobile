import { actionError, getTenantContext, requireProjectManager } from '@/lib/auth';
import { parseDailyWorkReport } from '@/lib/rdo';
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

      return { success: true, reportId: data?.id };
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

    const { error } = await supabase.from('daily_work_reports').delete().eq('id', id).eq('company_id', companyId);

    if (error) {
      return { error: 'Não foi possível excluir o RDO.' };
    }

    return { success: true };
  } catch (error) {
    return actionError(error, 'Não foi possível excluir o RDO.');
  }
}
