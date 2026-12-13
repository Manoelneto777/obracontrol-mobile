import {
  IonAlert,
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
  IonNote,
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
import {
  addOutline,
  cameraOutline,
  closeCircleOutline,
  cloudOutline,
  createOutline,
  documentTextOutline,
  imagesOutline,
  peopleOutline,
  trashOutline,
} from 'ionicons/icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { validateRdoPhotoFile } from '@/lib/rdo';
import { todayInSaoPaulo } from '@/lib/task-planning';
import { getProjects } from '@/services/projects';
import {
  deleteDailyReport,
  deleteDailyReportPhoto,
  getDailyReport,
  getDailyReports,
  listDailyReportPhotos,
  type RdoPhoto,
  saveDailyReport,
  uploadDailyReportPhotos,
} from '@/services/rdo';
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

interface PendingPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

interface ToastState {
  message: string;
  color?: 'success' | 'danger' | 'warning';
}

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
  const [reportPhotos, setReportPhotos] = useState<RdoPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [photosMessage, setPhotosMessage] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<RdoPhoto | null>(null);
  const [uploadingDirectPhotos, setUploadingDirectPhotos] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingReport, setEditingReport] = useState<DailyWorkReportWithDetails | null>(null);
  const [projectId, setProjectId] = useState('');
  const [reportDate, setReportDate] = useState(todayInSaoPaulo());
  const [weatherMorning, setWeatherMorning] = useState<WeatherCondition>('ensolarado');
  const [weatherAfternoon, setWeatherAfternoon] = useState<WeatherCondition>('ensolarado');
  const [siteCondition, setSiteCondition] = useState<SiteCondition>('praticavel');
  const [workforceCount, setWorkforceCount] = useState('0');
  const [activitiesPerformed, setActivitiesPerformed] = useState('');
  const [equipmentUsed, setEquipmentUsed] = useState('');
  const [occurrencesNotes, setOccurrencesNotes] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);

  const [saving, setSaving] = useState(false);
  const [confirmDeleteReportId, setConfirmDeleteReportId] = useState<string | null>(null);
  const [confirmDeletePhoto, setConfirmDeletePhoto] = useState<RdoPhoto | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const formCameraInputRef = useRef<HTMLInputElement | null>(null);
  const formGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const detailCameraInputRef = useRef<HTMLInputElement | null>(null);
  const detailGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPhotosRef = useRef<PendingPhoto[]>([]);

  useEffect(() => {
    pendingPhotosRef.current = pendingPhotos;
  }, [pendingPhotos]);

  useEffect(() => {
    return () => {
      for (const item of pendingPhotosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const clearPendingPhotos = useCallback(() => {
    setPendingPhotos((prev) => {
      for (const item of prev) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
  }, []);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os RDOs.');
    } finally {
      setLoading(false);
    }
  }, [conditionFilter, projectFilter]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const loadPhotosForReport = useCallback(async (reportId: string) => {
    setLoadingPhotos(true);
    setPhotosMessage(null);
    try {
      const res = await listDailyReportPhotos(reportId);
      setReportPhotos(res.photos);
      if (res.error) {
        setPhotosMessage(res.error);
      }
    } finally {
      setLoadingPhotos(false);
    }
  }, []);

  const handleRefresh = async (event: CustomEvent<RefresherEventDetail>) => {
    await loadData();
    event.detail.complete();
  };

  const openReportDetails = (report: DailyWorkReportWithDetails) => {
    setSelectedReport(report);
    setReportPhotos([]);
    void loadPhotosForReport(report.id);
  };

  const openCreateModal = () => {
    clearPendingPhotos();
    setEditingReport(null);
    setProjectId(projectFilter !== 'all' ? projectFilter : (projects[0]?.id ?? ''));
    setReportDate(todayInSaoPaulo());
    setWeatherMorning('ensolarado');
    setWeatherAfternoon('ensolarado');
    setSiteCondition('praticavel');
    setWorkforceCount('0');
    setActivitiesPerformed('');
    setEquipmentUsed('');
    setOccurrencesNotes('');
    setFormOpen(true);
  };

  const openEditModal = (report: DailyWorkReportWithDetails) => {
    clearPendingPhotos();
    setEditingReport(report);
    setProjectId(report.project_id);
    setReportDate(report.report_date);
    setWeatherMorning(report.weather_morning);
    setWeatherAfternoon(report.weather_afternoon);
    setSiteCondition(report.site_condition);
    setWorkforceCount(String(report.workforce_count));
    setActivitiesPerformed(report.activities_performed);
    setEquipmentUsed(report.equipment_used ?? '');
    setOccurrencesNotes(report.occurrences_notes ?? '');
    setFormOpen(true);
    void loadPhotosForReport(report.id);
  };

  const closeFormModal = () => {
    clearPendingPhotos();
    setFormOpen(false);
    setEditingReport(null);
  };

  const handleSelectFormPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const added: PendingPhoto[] = [];
    for (const file of Array.from(fileList)) {
      try {
        validateRdoPhotoFile(file);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl: URL.createObjectURL(file),
        });
      } catch (err) {
        setToast({
          message: err instanceof Error ? err.message : 'Foto inválida selecionada.',
          color: 'danger',
        });
      }
    }

    if (added.length > 0) {
      setPendingPhotos((prev) => [...prev, ...added]);
    }
    event.target.value = '';
  };

  const removePendingPhoto = (id: string) => {
    setPendingPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleDirectUploadInDetails = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!selectedReport || !fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    event.target.value = '';

    setUploadingDirectPhotos(true);
    try {
      const uploadRes = await uploadDailyReportPhotos(selectedReport.id, files);
      if (uploadRes.uploaded > 0 && uploadRes.failed === 0) {
        setToast({
          message: `${uploadRes.uploaded} foto(s) anexada(s) ao RDO!`,
          color: 'success',
        });
      } else if (uploadRes.uploaded > 0 && uploadRes.failed > 0) {
        setToast({
          message: `${uploadRes.uploaded} enviada(s), ${uploadRes.failed} falharam: ${uploadRes.error ?? ''}`,
          color: 'warning',
        });
      } else {
        setToast({
          message: uploadRes.error ?? 'Não foi possível enviar as fotos.',
          color: 'danger',
        });
      }
      await loadPhotosForReport(selectedReport.id);
    } finally {
      setUploadingDirectPhotos(false);
    }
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

      const targetId = editingReport?.id ?? null;
      const res = await saveDailyReport(targetId, form);
      if (!res.success) {
        setToast({ message: res.error ?? 'Não foi possível salvar o RDO.', color: 'danger' });
        return;
      }

      const savedReportId = res.reportId ?? targetId;
      let photoWarning: string | null = null;

      if (savedReportId && pendingPhotos.length > 0) {
        const uploadRes = await uploadDailyReportPhotos(
          savedReportId,
          pendingPhotos.map((p) => p.file),
        );
        if (uploadRes.failed > 0) {
          photoWarning = uploadRes.error ?? 'Algumas fotos não puderam ser enviadas.';
        }
      }

      clearPendingPhotos();
      setFormOpen(false);
      setEditingReport(null);

      if (photoWarning) {
        setToast({
          message: `RDO salvo, porém houve falha no envio de fotos: ${photoWarning}`,
          color: 'warning',
        });
      } else {
        setToast({
          message: targetId ? 'RDO atualizado com sucesso!' : 'RDO emitido com sucesso!',
          color: 'success',
        });
      }

      await loadData();

      if (selectedReport && savedReportId && selectedReport.id === savedReportId) {
        const updatedDetails = await getDailyReport(savedReportId);
        if (updatedDetails) {
          setSelectedReport(updatedDetails);
        }
        await loadPhotosForReport(savedReportId);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteRdo = async (id: string) => {
    setSaving(true);
    try {
      const res = await deleteDailyReport(id);
      if (!res.success) {
        setToast({ message: res.error ?? 'Não foi possível excluir o RDO.', color: 'danger' });
        return;
      }
      setSelectedReport(null);
      setFormOpen(false);
      setEditingReport(null);
      setToast({ message: 'RDO excluído com sucesso.', color: 'success' });
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeletePhoto = async (photo: RdoPhoto) => {
    const res = await deleteDailyReportPhoto(photo.path);
    if (!res.success) {
      setToast({ message: res.error ?? 'Não foi possível remover a foto.', color: 'danger' });
      return;
    }
    setReportPhotos((prev) => prev.filter((p) => p.path !== photo.path));
    if (previewPhoto?.path === photo.path) {
      setPreviewPhoto(null);
    }
    setToast({ message: 'Foto removida.', color: 'success' });
  };

  const activeReportIdForPhotos = editingReport?.id ?? selectedReport?.id ?? null;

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

        <div style={{ paddingBottom: isManagerOrAdmin ? '84px' : '16px' }}>
          {loading ? (
            <div className="ion-padding ion-text-center">
              <IonSpinner name="crescent" />
            </div>
          ) : error ? (
            <div className="ion-padding ion-text-center">
              <IonText color="danger">{error}</IonText>
              <div className="ion-padding-top">
                <IonButton size="small" onClick={() => void loadData()}>
                  Tentar novamente
                </IonButton>
              </div>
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
              <IonCard key={report.id} button onClick={() => openReportDetails(report)}>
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
        </div>

        {isManagerOrAdmin && (
          <IonFab vertical="bottom" horizontal="end" slot="fixed">
            <IonFabButton onClick={openCreateModal} aria-label="Emitir RDO">
              <IonIcon icon={addOutline} />
            </IonFabButton>
          </IonFab>
        )}

        {/* Inputs ocultos para câmera e galeria (detalhes e formulário) */}
        <input
          ref={formCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleSelectFormPhotos}
        />
        <input
          ref={formGalleryInputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={handleSelectFormPhotos}
        />
        <input
          ref={detailCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={(e) => void handleDirectUploadInDetails(e)}
        />
        <input
          ref={detailGalleryInputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => void handleDirectUploadInDetails(e)}
        />

        {/* Modal de detalhes */}
        <IonModal isOpen={Boolean(selectedReport)} onDidDismiss={() => setSelectedReport(null)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Detalhes do RDO</IonTitle>
              <IonButtons slot="end">
                {isManagerOrAdmin && selectedReport && (
                  <IonButton onClick={() => openEditModal(selectedReport)}>
                    <IonIcon icon={createOutline} slot="start" />
                    Editar
                  </IonButton>
                )}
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

              {/* Fotos do RDO */}
              <div style={{ marginTop: '20px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '8px',
                  }}
                >
                  <strong>Fotos do Canteiro ({reportPhotos.length})</strong>
                  {isManagerOrAdmin && (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <IonButton
                        size="small"
                        fill="outline"
                        disabled={uploadingDirectPhotos}
                        onClick={() => detailCameraInputRef.current?.click()}
                      >
                        <IonIcon icon={cameraOutline} slot="start" />
                        Câmera
                      </IonButton>
                      <IonButton
                        size="small"
                        fill="outline"
                        disabled={uploadingDirectPhotos}
                        onClick={() => detailGalleryInputRef.current?.click()}
                      >
                        <IonIcon icon={imagesOutline} slot="start" />
                        Galeria
                      </IonButton>
                    </div>
                  )}
                </div>

                {uploadingDirectPhotos && (
                  <div className="ion-padding-vertical" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <IonSpinner name="crescent" />
                    <IonText color="medium">Enviando foto(s)...</IonText>
                  </div>
                )}

                {loadingPhotos ? (
                  <div className="ion-padding-vertical ion-text-center">
                    <IonSpinner name="crescent" />
                  </div>
                ) : photosMessage ? (
                  <IonNote color="warning" style={{ display: 'block', padding: '6px 0' }}>
                    {photosMessage}
                  </IonNote>
                ) : reportPhotos.length === 0 ? (
                  <IonText color="medium">
                    <p style={{ margin: '4px 0', fontSize: '0.88rem' }}>Nenhuma foto anexada a este RDO.</p>
                  </IonText>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '8px',
                    }}
                  >
                    {reportPhotos.map((photo) => (
                      <div key={photo.path} style={{ position: 'relative' }}>
                        <img
                          src={photo.signedUrl}
                          alt={photo.name}
                          onClick={() => setPreviewPhoto(photo)}
                          style={{
                            width: '100%',
                            height: '96px',
                            objectFit: 'cover',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            display: 'block',
                          }}
                        />
                        {isManagerOrAdmin && (
                          <IonButton
                            fill="clear"
                            color="danger"
                            size="small"
                            aria-label={`Remover foto ${photo.name}`}
                            onClick={() => setConfirmDeletePhoto(photo)}
                            style={{
                              position: 'absolute',
                              top: '-4px',
                              right: '-6px',
                              margin: 0,
                              '--padding-start': '4px',
                              '--padding-end': '4px',
                            }}
                          >
                            <IonIcon icon={closeCircleOutline} slot="icon-only" />
                          </IonButton>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {isManagerOrAdmin && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '24px' }}>
                  <IonButton expand="block" fill="outline" onClick={() => openEditModal(selectedReport)}>
                    <IonIcon icon={createOutline} slot="start" />
                    Editar RDO
                  </IonButton>
                  <IonButton
                    expand="block"
                    color="danger"
                    fill="outline"
                    disabled={saving}
                    onClick={() => setConfirmDeleteReportId(selectedReport.id)}
                  >
                    <IonIcon icon={trashOutline} slot="start" />
                    Excluir RDO
                  </IonButton>
                </div>
              )}
            </IonContent>
          )}
        </IonModal>

        {/* Modal de criação / edição de RDO */}
        <IonModal isOpen={formOpen} onDidDismiss={closeFormModal}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{editingReport ? 'Editar RDO' : 'Emitir RDO no Campo'}</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={closeFormModal}>Cancelar</IonButton>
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
                    disabled={Boolean(editingReport)}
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

              {/* Seção de fotos no formulário */}
              <div className="ion-padding-top">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '8px',
                  }}
                >
                  <strong>Fotos do Canteiro</strong>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <IonButton
                      size="small"
                      fill="outline"
                      type="button"
                      onClick={() => formCameraInputRef.current?.click()}
                    >
                      <IonIcon icon={cameraOutline} slot="start" />
                      Câmera
                    </IonButton>
                    <IonButton
                      size="small"
                      fill="outline"
                      type="button"
                      onClick={() => formGalleryInputRef.current?.click()}
                    >
                      <IonIcon icon={imagesOutline} slot="start" />
                      Galeria
                    </IonButton>
                  </div>
                </div>

                {editingReport && activeReportIdForPhotos === editingReport.id && reportPhotos.length > 0 && (
                  <div style={{ marginBottom: '10px' }}>
                    <IonNote style={{ display: 'block', marginBottom: '6px' }}>
                      Fotos já salvas ({reportPhotos.length})
                    </IonNote>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: '8px',
                      }}
                    >
                      {reportPhotos.map((photo) => (
                        <div key={photo.path} style={{ position: 'relative' }}>
                          <img
                            src={photo.signedUrl}
                            alt={photo.name}
                            style={{
                              width: '100%',
                              height: '80px',
                              objectFit: 'cover',
                              borderRadius: '8px',
                              display: 'block',
                            }}
                          />
                          <IonButton
                            fill="clear"
                            color="danger"
                            size="small"
                            type="button"
                            aria-label={`Remover foto salva ${photo.name}`}
                            onClick={() => setConfirmDeletePhoto(photo)}
                            style={{
                              position: 'absolute',
                              top: '-4px',
                              right: '-6px',
                              margin: 0,
                              '--padding-start': '4px',
                              '--padding-end': '4px',
                            }}
                          >
                            <IonIcon icon={closeCircleOutline} slot="icon-only" />
                          </IonButton>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pendingPhotos.length > 0 && (
                  <div>
                    <IonNote style={{ display: 'block', marginBottom: '6px' }}>
                      Novas fotos a enviar ({pendingPhotos.length})
                    </IonNote>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: '8px',
                      }}
                    >
                      {pendingPhotos.map((item) => (
                        <div key={item.id} style={{ position: 'relative' }}>
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            style={{
                              width: '100%',
                              height: '80px',
                              objectFit: 'cover',
                              borderRadius: '8px',
                              display: 'block',
                            }}
                          />
                          <IonButton
                            fill="clear"
                            color="danger"
                            size="small"
                            type="button"
                            aria-label={`Remover foto pendente ${item.file.name}`}
                            onClick={() => removePendingPhoto(item.id)}
                            style={{
                              position: 'absolute',
                              top: '-4px',
                              right: '-6px',
                              margin: 0,
                              '--padding-start': '4px',
                              '--padding-end': '4px',
                            }}
                          >
                            <IonIcon icon={closeCircleOutline} slot="icon-only" />
                          </IonButton>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <IonButton expand="block" type="submit" disabled={saving || !projectId} style={{ marginTop: '16px' }}>
                {saving ? <IonSpinner name="crescent" /> : editingReport ? 'Salvar Alterações' : 'Salvar RDO'}
              </IonButton>
            </form>
          </IonContent>
        </IonModal>

        {/* Modal de visualização ampliada de foto */}
        <IonModal isOpen={Boolean(previewPhoto)} onDidDismiss={() => setPreviewPhoto(null)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Visualizar Foto</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setPreviewPhoto(null)}>Fechar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          {previewPhoto && (
            <IonContent className="ion-padding">
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '100%',
                  gap: '16px',
                }}
              >
                <img
                  src={previewPhoto.signedUrl}
                  alt={previewPhoto.name}
                  style={{ maxWidth: '100%', maxHeight: '75vh', borderRadius: '8px', objectFit: 'contain' }}
                />
                {isManagerOrAdmin && (
                  <IonButton color="danger" fill="outline" onClick={() => setConfirmDeletePhoto(previewPhoto)}>
                    <IonIcon icon={trashOutline} slot="start" />
                    Excluir Foto
                  </IonButton>
                )}
              </div>
            </IonContent>
          )}
        </IonModal>

        {/* Confirmação de exclusão de RDO */}
        <IonAlert
          isOpen={Boolean(confirmDeleteReportId)}
          header="Excluir RDO?"
          message="Esta ação removerá permanentemente o Relatório Diário de Obra e suas fotos anexadas."
          onDidDismiss={() => setConfirmDeleteReportId(null)}
          buttons={[
            { text: 'Cancelar', role: 'cancel' },
            {
              text: 'Excluir',
              role: 'destructive',
              handler: () => {
                if (confirmDeleteReportId) {
                  void handleConfirmDeleteRdo(confirmDeleteReportId);
                }
              },
            },
          ]}
        />

        {/* Confirmação de exclusão de foto */}
        <IonAlert
          isOpen={Boolean(confirmDeletePhoto)}
          header="Excluir foto?"
          message="Deseja remover esta foto do Relatório Diário de Obra?"
          onDidDismiss={() => setConfirmDeletePhoto(null)}
          buttons={[
            { text: 'Cancelar', role: 'cancel' },
            {
              text: 'Excluir',
              role: 'destructive',
              handler: () => {
                if (confirmDeletePhoto) {
                  void handleConfirmDeletePhoto(confirmDeletePhoto);
                }
              },
            },
          ]}
        />

        <IonToast
          isOpen={Boolean(toast)}
          message={toast?.message ?? ''}
          color={toast?.color}
          duration={3000}
          onDidDismiss={() => setToast(null)}
        />
      </IonContent>
    </IonPage>
  );
};

export default RdoPage;
