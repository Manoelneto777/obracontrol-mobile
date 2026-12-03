import {
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import React, { useCallback, useEffect, useState } from 'react';

import { auditEntities, auditFields, auditOperations, auditValue } from '@/lib/audit';
import { getAuditActors, getAuditEvents, type AuditActor } from '@/services/audit';
import type { AuditEntity, AuditEvent, AuditOperation } from '@/types/database';

const OP_COLORS: Record<AuditOperation, string> = {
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
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/tabs/mais" />
          </IonButtons>
          <IonTitle>Auditoria</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <div style={{ display: 'flex', gap: '6px', padding: '4px 10px' }}>
            <IonSelect
              aria-label="Entidade"
              interface="popover"
              value={entityFilter}
              onIonChange={(e) => {
                setPage(1);
                setEntityFilter(e.detail.value as AuditEntity | 'all');
              }}
              style={{ flex: 1 }}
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
              interface="popover"
              value={operationFilter}
              onIonChange={(e) => {
                setPage(1);
                setOperationFilter(e.detail.value as AuditOperation | 'all');
              }}
              style={{ flex: 1 }}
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
              interface="popover"
              value={actorFilter}
              onIonChange={(e) => {
                setPage(1);
                setActorFilter(e.detail.value);
              }}
              style={{ flex: 1 }}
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
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        {loading ? (
          <div className="ion-padding ion-text-center">
            <IonSpinner name="crescent" />
          </div>
        ) : error ? (
          <div className="ion-padding ion-text-center">
            <IonText color="danger">{error}</IonText>
          </div>
        ) : events.length === 0 ? (
          <div className="ion-padding ion-text-center">
            <IonText color="medium">Nenhum evento encontrado.</IonText>
          </div>
        ) : (
          <>
            {events.map((ev) => (
              <IonCard key={ev.id}>
                <IonCardHeader>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '8px',
                    }}
                  >
                    <div>
                      <IonCardTitle style={{ fontSize: '0.98rem' }}>
                        {auditEntities[ev.entity_type]}: {ev.record_label}
                      </IonCardTitle>
                      <IonCardSubtitle>
                        {ev.actor_name} · {new Date(ev.occurred_at).toLocaleString('pt-BR')}
                      </IonCardSubtitle>
                    </div>
                    <IonBadge color={OP_COLORS[ev.operation]}>{auditOperations[ev.operation]}</IonBadge>
                  </div>
                </IonCardHeader>
                {ev.changed_fields.length > 0 && (
                  <IonCardContent style={{ fontSize: '0.85rem' }}>
                    {ev.changed_fields.map((field) => (
                      <div key={field} style={{ marginBottom: '4px' }}>
                        <strong>{auditFields[field] || field}:</strong>{' '}
                        {ev.operation === 'UPDATE'
                          ? `${auditValue(ev.before_data, field)} → ${auditValue(ev.after_data, field)}`
                          : ev.operation === 'INSERT'
                            ? auditValue(ev.after_data, field)
                            : auditValue(ev.before_data, field)}
                      </div>
                    ))}
                  </IonCardContent>
                )}
              </IonCard>
            ))}

            {totalPages > 1 && (
              <div
                className="ion-padding"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <IonButton
                  size="small"
                  fill="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </IonButton>
                <span>
                  Página {page} de {totalPages}
                </span>
                <IonButton
                  size="small"
                  fill="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Próxima
                </IonButton>
              </div>
            )}
          </>
        )}
      </IonContent>
    </IonPage>
  );
};

export default AuditoriaPage;
