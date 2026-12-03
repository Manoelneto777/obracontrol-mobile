import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonList,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTextarea,
  IonTitle,
  IonToast,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { addOutline, cloudOutline, documentTextOutline, peopleOutline, trashOutline } from 'ionicons/icons';
import React, { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { todayInSaoPaulo } from '@/lib/task-planning';
import { getProjects } from '@/services/projects';
import { deleteDailyReport, getDailyReports, saveDailyReport } from '@/services/rdo';
import type { DailyWorkReportWithDetails, Project, SiteCondition, WeatherCondition } from '@/types/database';

const WEATHER_LABELS: Record<WeatherCondition, string> = {
  ensolarado: 'Ensolarado',
  nublado: 'Nublado',
  chuvoso: 'Chuvoso',
  impraticavel: 'Impraticável',
};

const CONDITION_LABELS: Record<SiteCondition, string> = {
  praticavel: 'Praticável',
  impraticavel_parcial: 'Parcialmente impraticável',
  impraticavel_total: 'Totalmente impraticável',
};

const CONDITION_COLORS: Record<SiteCondition, string> = {
  praticavel: 'success',
  impraticavel_parcial: 'warning',
  impraticavel_total: 'danger',
};

function formatDateBr(isoDate: string): string {
  return isoDate ? isoDate.split('-').reverse().join('/') : '';
}

const RdoPage: React.FC = () => {
  const { isManagerOrAdmin } = useAuth();
  const [reports, setReports] = useState<DailyWorkReportWithDetails[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [conditionFilter, setConditionFilter] = useState<SiteCondition | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedReport, setSelectedReport] = useState<DailyWorkReportWithDetails | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [projectId, setProjectId] = useState('');
  const [reportDate, setReportDate] = useState(todayInSaoPaulo());
  const [weatherMorning, setWeatherMorning] = useState<WeatherCondition>('ensolarado');
  const [weatherAfternoon, setWeatherAfternoon] = useState<WeatherCondition>('ensolarado');
  const [siteCondition, setSiteCondition] = useState<SiteCondition>('praticavel');
  const [workforceCount, setWorkforceCount] = useState('0');
  const [activitiesPerformed, setActivitiesPerformed] = useState('');
  const [equipmentUsed, setEquipmentUsed] = useState('');
  const [occurrencesNotes, setOccurrencesNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [reportsData, projectsData] = await Promise.all([
        getDailyReports({
          projectId: projectFilter === 'all' ? null : projectFilter,
          condition: conditionFilter,
        }),
        getProjects(),
      ]);
      setError(null);
      setReports(reportsData);
      setProjects(projectsData);
      if (!projectId && projectsData.length > 0) {
        setProjectId(projectsData[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os RDOs.');
    } finally {
      setLoading(false);
    }
  }, [conditionFilter, projectFilter, projectId]);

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

  const openCreateModal = () => {
    setProjectId(projects[0]?.id ?? '');
    setReportDate(todayInSaoPaulo());
    setWeatherMorning('ensolarado');
    setWeatherAfternoon('ensolarado');
    setSiteCondition('praticavel');
    setWorkforceCount('0');
    setActivitiesPerformed('');
    setEquipmentUsed('');
    setOccurrencesNotes('');
    setCreateOpen(true);
  };

  const handleSaveRdo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const form = new FormData();
      form.set('project_id', projectId);
      form.set('report_date', reportDate);
      form.set('weather_morning', weatherMorning);
      form.set('weather_afternoon', weatherAfternoon);
      form.set('site_condition', siteCondition);
      form.set('workforce_count', workforceCount);
      form.set('activities_performed', activitiesPerformed);
      form.set('equipment_used', equipmentUsed);
      form.set('occurrences_notes', occurrencesNotes);

      const res = await saveDailyReport(null, form);
      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível emitir o RDO.');
        return;
      }

      setCreateOpen(false);
      setToastMsg('RDO emitido com sucesso!');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRdo = async (id: string) => {
    setSaving(true);
    try {
      const res = await deleteDailyReport(id);
      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível excluir o RDO.');
        return;
      }
      setSelectedReport(null);
      setToastMsg('RDO excluído.');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>RDO — Diário de Obra</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <div style={{ display: 'flex', gap: '8px', padding: '4px 12px' }}>
            <IonSelect
              aria-label="Filtrar por obra"
              interface="popover"
              value={projectFilter}
              onIonChange={(e) => setProjectFilter(e.detail.value)}
              style={{ flex: 1 }}
            >
              <IonSelectOption value="all">Todas as obras</IonSelectOption>
              {projects.map((p) => (
                <IonSelectOption key={p.id} value={p.id}>
                  {p.name}
                </IonSelectOption>
              ))}
            </IonSelect>

            <IonSelect
              aria-label="Filtrar por condição"
              interface="popover"
              value={conditionFilter}
              onIonChange={(e) => setConditionFilter(e.detail.value as SiteCondition | 'all')}
              style={{ flex: 1 }}
            >
              <IonSelectOption value="all">Qualquer condição</IonSelectOption>
              {Object.entries(CONDITION_LABELS).map(([k, label]) => (
                <IonSelectOption key={k} value={k}>
                  {label}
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
        ) : reports.length === 0 ? (
          <div className="ion-padding ion-text-center">
            <IonIcon icon={documentTextOutline} color="medium" style={{ fontSize: '40px' }} />
            <IonText color="medium">
              <p>Nenhum RDO registrado para os filtros selecionados.</p>
            </IonText>
          </div>
        ) : (
          reports.map((report) => (
            <IonCard key={report.id} button onClick={() => setSelectedReport(report)}>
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
                    <IonCardTitle style={{ fontSize: '1rem' }}>{report.project_name || 'Obra'}</IonCardTitle>
                    <IonCardSubtitle>
                      {formatDateBr(report.report_date)} · {report.author_name}
                    </IonCardSubtitle>
                  </div>
                  <IonBadge color={CONDITION_COLORS[report.site_condition]}>
                    {CONDITION_LABELS[report.site_condition]}
                  </IonBadge>
                </div>
              </IonCardHeader>
              <IonCardContent>
                <div style={{ display: 'flex', gap: '16px', fontSize: '0.85rem', marginBottom: '8px' }}>
                  <span>
                    <IonIcon icon={cloudOutline} /> Manhã: {WEATHER_LABELS[report.weather_morning]} / Tarde:{' '}
                    {WEATHER_LABELS[report.weather_afternoon]}
                  </span>
                  <span>
                    <IonIcon icon={peopleOutline} /> {report.workforce_count} trab.
                  </span>
                </div>
                <IonText color="medium">
                  <p
                    style={{
                      margin: 0,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {report.activities_performed}
                  </p>
                </IonText>
              </IonCardContent>
            </IonCard>
          ))
        )}

        {isManagerOrAdmin && (
          <IonFab vertical="bottom" horizontal="end" slot="fixed">
            <IonFabButton onClick={openCreateModal} aria-label="Emitir RDO">
              <IonIcon icon={addOutline} />
            </IonFabButton>
          </IonFab>
        )}

        {/* Modal de detalhes */}
        <IonModal isOpen={Boolean(selectedReport)} onDidDismiss={() => setSelectedReport(null)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Detalhes do RDO</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setSelectedReport(null)}>Fechar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          {selectedReport && (
            <IonContent className="ion-padding">
              <h2 style={{ marginTop: 0 }}>{selectedReport.project_name}</h2>
              <p>
                <strong>Data:</strong> {formatDateBr(selectedReport.report_date)}
              </p>
              <p>
                <strong>Responsável:</strong> {selectedReport.author_name}
              </p>
              <p>
                <strong>Clima:</strong> Manhã {WEATHER_LABELS[selectedReport.weather_morning]} · Tarde{' '}
                {WEATHER_LABELS[selectedReport.weather_afternoon]}
              </p>
              <p>
                <strong>Condição do canteiro:</strong> {CONDITION_LABELS[selectedReport.site_condition]}
              </p>
              <p>
                <strong>Efetivo:</strong> {selectedReport.workforce_count} trabalhadores
              </p>
              <p>
                <strong>Atividades executadas:</strong>
                <br />
                {selectedReport.activities_performed}
              </p>
              {selectedReport.equipment_used && (
                <p>
                  <strong>Equipamentos:</strong>
                  <br />
                  {selectedReport.equipment_used}
                </p>
              )}
              {selectedReport.occurrences_notes && (
                <p>
                  <strong>Ocorrências / Observações:</strong>
                  <br />
                  {selectedReport.occurrences_notes}
                </p>
              )}

              {isManagerOrAdmin && (
                <IonButton
                  expand="block"
                  color="danger"
                  fill="outline"
                  disabled={saving}
                  onClick={() => void handleDeleteRdo(selectedReport.id)}
                  style={{ marginTop: '20px' }}
                >
                  <IonIcon icon={trashOutline} slot="start" />
                  Excluir RDO
                </IonButton>
              )}
            </IonContent>
          )}
        </IonModal>

        {/* Modal de emissão rápida de RDO */}
        <IonModal isOpen={createOpen} onDidDismiss={() => setCreateOpen(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Emitir RDO no Campo</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setCreateOpen(false)}>Cancelar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleSaveRdo}>
              <IonList>
                <IonItem>
                  <IonSelect
                    label="Obra"
                    labelPlacement="stacked"
                    value={projectId}
                    onIonChange={(e) => setProjectId(e.detail.value)}
                  >
                    {projects.map((p) => (
                      <IonSelectOption key={p.id} value={p.id}>
                        {p.name}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>

                <IonItem>
                  <IonInput
                    label="Data do relatório"
                    labelPlacement="stacked"
                    type="date"
                    value={reportDate}
                    required
                    onIonInput={(e) => setReportDate(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonSelect
                    label="Clima pela manhã"
                    labelPlacement="stacked"
                    value={weatherMorning}
                    onIonChange={(e) => setWeatherMorning(e.detail.value as WeatherCondition)}
                  >
                    {Object.entries(WEATHER_LABELS).map(([k, v]) => (
                      <IonSelectOption key={k} value={k}>
                        {v}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>

                <IonItem>
                  <IonSelect
                    label="Clima à tarde"
                    labelPlacement="stacked"
                    value={weatherAfternoon}
                    onIonChange={(e) => setWeatherAfternoon(e.detail.value as WeatherCondition)}
                  >
                    {Object.entries(WEATHER_LABELS).map(([k, v]) => (
                      <IonSelectOption key={k} value={k}>
                        {v}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>

                <IonItem>
                  <IonSelect
                    label="Praticabilidade do canteiro"
                    labelPlacement="stacked"
                    value={siteCondition}
                    onIonChange={(e) => setSiteCondition(e.detail.value as SiteCondition)}
                  >
                    {Object.entries(CONDITION_LABELS).map(([k, v]) => (
                      <IonSelectOption key={k} value={k}>
                        {v}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>

                <IonItem>
                  <IonInput
                    label="Efetivo (trabalhadores)"
                    labelPlacement="stacked"
                    type="number"
                    min="0"
                    value={workforceCount}
                    required
                    onIonInput={(e) => setWorkforceCount(String(e.detail.value ?? '0'))}
                  />
                </IonItem>

                <IonItem>
                  <IonTextarea
                    label="Atividades executadas"
                    labelPlacement="stacked"
                    rows={4}
                    placeholder="Descreva os serviços executados hoje..."
                    value={activitiesPerformed}
                    required
                    onIonInput={(e) => setActivitiesPerformed(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonTextarea
                    label="Equipamentos utilizados (opcional)"
                    labelPlacement="stacked"
                    rows={2}
                    value={equipmentUsed}
                    onIonInput={(e) => setEquipmentUsed(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonTextarea
                    label="Ocorrências / Observações (opcional)"
                    labelPlacement="stacked"
                    rows={2}
                    value={occurrencesNotes}
                    onIonInput={(e) => setOccurrencesNotes(String(e.detail.value ?? ''))}
                  />
                </IonItem>
              </IonList>

              <IonButton expand="block" type="submit" disabled={saving || !projectId} style={{ marginTop: '16px' }}>
                {saving ? <IonSpinner name="crescent" /> : 'Salvar RDO'}
              </IonButton>
            </form>
          </IonContent>
        </IonModal>

        <IonToast
          isOpen={Boolean(toastMsg)}
          message={toastMsg ?? ''}
          duration={2600}
          onDidDismiss={() => setToastMsg(null)}
        />
      </IonContent>
    </IonPage>
  );
};

export default RdoPage;
