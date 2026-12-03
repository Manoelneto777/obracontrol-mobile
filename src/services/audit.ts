import { parseAuditFilters, type AuditFilters } from '@/lib/audit';
import { getTenantContext, requireProjectManager } from '@/lib/auth';
import type { AuditEvent } from '@/types/database';

export interface AuditEventsResult {
  events: AuditEvent[];
  count: number;
  pageSize: number;
  filters: AuditFilters;
}

export interface AuditActor {
  actor_id: string | null;
  actor_name: string;
}

export async function getAuditEvents(params: Record<string, unknown> = {}): Promise<AuditEventsResult> {
  const { supabase, profile } = await getTenantContext();
  requireProjectManager(profile.role);

  const filters = parseAuditFilters(params);
  const pageSize = 20;

  const { data, error, count } = await supabase
    .rpc(
      'get_audit_events',
      {
        start_day: filters.from,
        end_day: filters.to,
        entity_filter: filters.entity,
        actor_filter: filters.actor === 'system' ? null : filters.actor,
        system_only: filters.actor === 'system',
        record_filter: filters.record,
        project_filter: filters.project,
        operation_filter: filters.operation,
      },
      { count: 'exact' },
    )
    .range((filters.page - 1) * pageSize, filters.page * pageSize - 1);

  if (error) throw new Error('Não foi possível carregar o histórico de auditoria.');

  return {
    events: (data ?? []) as AuditEvent[],
    count: count ?? 0,
    pageSize,
    filters,
  };
}

export async function getAuditActors(): Promise<AuditActor[]> {
  const { supabase, profile } = await getTenantContext();
  requireProjectManager(profile.role);

  const { data, error } = await supabase.rpc('list_audit_actors');
  if (error) throw new Error('Não foi possível carregar os autores do histórico.');
  return (data ?? []) as AuditActor[];
}
