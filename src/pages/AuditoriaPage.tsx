import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSelect,
  IonSelectOption,
  type RefresherEventDetail,
} from '@ionic/react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  AppCard,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonList,
  StatusChip,
  type StatusChipType,
} from '@/components/ui';
import { auditEntities, auditFields, auditOperations, auditValue } from '@/lib/audit';
import { getAuditActors, getAuditEvents, type AuditActor } from '@/services/audit';
import type { AuditEntity, AuditEvent, AuditOperation } from '@/types/database';

import './AuditoriaPage.css';

const OP_STATUS: Record<AuditOperation, StatusChipType> = {
  INSERT: 'success',
  UPDATE: 'warning',
  DELETE: 'danger',
};

const AuditoriaPage: React.FC = () => {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [actors, setActors] = useState<AuditActor[]>([]);
  const [entityFilter, setEntityFilter] = useState<AuditEntity | 'all'>('all');
  const [operationFilter, setOperationFilter] = useState<AuditOperation | 'all'>('all');
  const [actorFilter, setActorFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [eventsRes, actorsRes] = await Promise.all([
        getAuditEvents({
          entity: entityFilter === 'all' ? null : entityFilter,
          operation: operationFilter === 'all' ? null : operationFilter,
          actor: actorFilter === 'all' ? null : actorFilter,
          page: String(page),
        }),
        getAuditActors(),
      ]);
      setError(null);
      setEvents(eventsRes.events);
      setTotalCount(eventsRes.count);
      setPageSize(eventsRes.pageSize);
      setActors(actorsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar auditoria.');
    } finally {
      setLoading(false);
    }
  }, [actorFilter, entityFilter, operationFilter, page]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleRefresh = async (event: CustomEvent<RefresherEventDetail>) => {
    await loadData();
    event.detail.complete();
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <PageHeader
          actions={
            <IonButtons>
              <IonBackButton defaultHref="/tabs/mais" />
            </IonButtons>
          }
          title="Auditoria"
        />

        <div className="oc-auditoria-filters">
          <IonSelect
            aria-label="Entidade"
            className="oc-field"
            fill="outline"
            interface="popover"
            value={entityFilter}
            onIonChange={(e) => {
              setPage(1);
              setEntityFilter(e.detail.value as AuditEntity | 'all');
            }}
          >
            <IonSelectOption value="all">Registros</IonSelectOption>
            {Object.entries(auditEntities).map(([k, v]) => (
              <IonSelectOption key={k} value={k}>
                {v}
              </IonSelectOption>
            ))}
          </IonSelect>

          <IonSelect
            aria-label="Operação"
            className="oc-field"
            fill="outline"
            interface="popover"
            value={operationFilter}
            onIonChange={(e) => {
              setPage(1);
              setOperationFilter(e.detail.value as AuditOperation | 'all');
            }}
          >
            <IonSelectOption value="all">Operações</IonSelectOption>
            {Object.entries(auditOperations).map(([k, v]) => (
              <IonSelectOption key={k} value={k}>
                {v}
              </IonSelectOption>
            ))}
          </IonSelect>

          <IonSelect
            aria-label="Autor"
            className="oc-field"
            fill="outline"
            interface="popover"
            value={actorFilter}
            onIonChange={(e) => {
              setPage(1);
              setActorFilter(e.detail.value);
            }}
          >
            <IonSelectOption value="all">Autores</IonSelectOption>
            <IonSelectOption value="system">Sistema</IonSelectOption>
            {actors
              .filter((a) => Boolean(a.actor_id))
              .map((a) => (
                <IonSelectOption key={a.actor_id!} value={a.actor_id!}>
                  {a.actor_name}
                </IonSelectOption>
              ))}
          </IonSelect>
        </div>

        {loading ? (
          <div className="oc-auditoria-results">
            <SkeletonList count={5} variant="row" />
          </div>
        ) : error ? (
          <div className="oc-auditoria-results">
            <ErrorState description={error} title="Não foi possível carregar a auditoria" />
          </div>
        ) : events.length === 0 ? (
          <div className="oc-auditoria-results">
            <EmptyState
              description="Tente alterar os filtros para consultar outros registros."
              title="Nenhum evento encontrado."
            />
          </div>
        ) : (
          <div className="oc-auditoria-results">
            {events.map((ev) => (
              <AppCard
                className="oc-auditoria-event-card"
                key={ev.id}
                meta={`${ev.actor_name} · ${new Date(ev.occurred_at).toLocaleString('pt-BR')}`}
                title={`${auditEntities[ev.entity_type]}: ${ev.record_label}`}
                trailing={<StatusChip label={auditOperations[ev.operation]} status={OP_STATUS[ev.operation]} />}
              >
                {ev.changed_fields.length > 0 && (
                  <div className="oc-auditoria-changed-fields">
                    {ev.changed_fields.map((field) => (
                      <div className="oc-auditoria-changed-field" key={field}>
                        <strong>{auditFields[field] || field}:</strong>{' '}
                        {ev.operation === 'UPDATE'
                          ? `${auditValue(ev.before_data, field)} → ${auditValue(ev.after_data, field)}`
                          : ev.operation === 'INSERT'
                            ? auditValue(ev.after_data, field)
                            : auditValue(ev.before_data, field)}
                      </div>
                    ))}
                  </div>
                )}
              </AppCard>
            ))}

            {totalPages > 1 && (
              <div className="oc-auditoria-pagination">
                <IonButton
                  className="oc-auditoria-pagination-button"
                  size="small"
                  fill="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </IonButton>
                <span className="oc-auditoria-page-count">
                  Página {page} de {totalPages}
                </span>
                <IonButton
                  className="oc-auditoria-pagination-button"
                  size="small"
                  fill="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Próxima
                </IonButton>
              </div>
            )}
          </div>
        )}
      </IonContent>
    </IonPage>
  );
};

export default AuditoriaPage;
