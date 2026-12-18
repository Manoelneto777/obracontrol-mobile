import {
  IonAlert,
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonInput,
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

import {
  AppCard,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonList,
  StatusChip,
  type StatusChipType,
} from '@/components/ui';
import { useAuth } from '@/contexts/auth-context';
import { CONDITION_LABELS, validateRdoPhotoFile, WEATHER_LABELS } from '@/lib/rdo';
import { todayInSaoPaulo } from '@/lib/task-planning';
import { exportRdoPdf } from '@/services/pdf-export';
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

import './RdoPage.css';

const CONDITION_STATUS_TYPES: Record<SiteCondition, StatusChipType> = {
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
  const { isManagerOrAdmin, companyName } = useAuth();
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
  const [exportingPdf, setExportingPdf] = useState(false);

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

  const handleExportPdf = async () => {
    if (!selectedReport || exportingPdf) return;
    setExportingPdf(true);
    try {
      const { result, skippedPhotos } = await exportRdoPdf({
        report: selectedReport,
        companyName,
        photos: reportPhotos,
      });
      if (result === 'cancelled') return;
      if (skippedPhotos > 0) {
        setToast({
          message: `PDF gerado. ${skippedPhotos} foto(s) não puderam ser incluídas.`,
          color: 'warning',
        });
      } else {
        setToast({
          message: result === 'downloaded' ? 'PDF do RDO baixado.' : 'PDF do RDO gerado.',
          color: 'success',
        });
      }
    } catch (err) {
      console.error('[RDO PDF]:', err);
      setToast({ message: 'Não foi possível gerar o PDF do RDO. Tente novamente.', color: 'danger' });
    } finally {
      setExportingPdf(false);
    }
  };

  const activeReportIdForPhotos = editingReport?.id ?? selectedReport?.id ?? null;

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <PageHeader title="RDO — Diário de Obra" />

        <div className="oc-rdo-controls">
          <div className="oc-rdo-filter-fields">
            <IonSelect
              aria-label="Filtrar por obra"
              className="oc-rdo-filter"
              fill="outline"
              interface="popover"
              value={projectFilter}
              onIonChange={(e) => setProjectFilter(e.detail.value)}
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
              className="oc-rdo-filter"
              fill="outline"
              interface="popover"
              value={conditionFilter}
              onIonChange={(e) => setConditionFilter(e.detail.value as SiteCondition | 'all')}
            >
              <IonSelectOption value="all">Qualquer condição</IonSelectOption>
              {Object.entries(CONDITION_LABELS).map(([k, label]) => (
                <IonSelectOption key={k} value={k}>
                  {label}
                </IonSelectOption>
              ))}
            </IonSelect>
          </div>
        </div>

        <div className={isManagerOrAdmin ? 'oc-rdo-content oc-rdo-content--manager' : 'oc-rdo-content'}>
          {loading ? (
            <div className="oc-rdo-loading">
              <SkeletonList count={3} />
            </div>
          ) : error ? (
            <ErrorState description={error} onRetry={() => void loadData()} title="Não foi possível carregar os RDOs" />
          ) : reports.length === 0 ? (
            <EmptyState
              description="Ajuste os filtros ou registre o diário de obra do dia."
              title="Nenhum RDO registrado para os filtros selecionados."
            />
          ) : (
            <div className="oc-rdo-report-list">
              {reports.map((report) => (
                <AppCard
                  className="oc-rdo-report-card"
                  trailingPlacement="top"
                  key={report.id}
                  meta={`${formatDateBr(report.report_date)} · ${report.author_name}`}
                  title={report.project_name || 'Obra'}
                  trailing={
                    <StatusChip
                      label={CONDITION_LABELS[report.site_condition]}
                      status={CONDITION_STATUS_TYPES[report.site_condition]}
                    />
                  }
                  onClick={() => openReportDetails(report)}
                >
                  <div className="oc-rdo-report-summary">
                    <span>
                      <IonIcon aria-hidden="true" icon={cloudOutline} /> Manhã: {WEATHER_LABELS[report.weather_morning]}{' '}
                      / Tarde: {WEATHER_LABELS[report.weather_afternoon]}
                    </span>
                    <span>
                      <IonIcon aria-hidden="true" icon={peopleOutline} /> {report.workforce_count} trab.
                    </span>
                  </div>
                  <IonText color="medium">
                    <p className="oc-rdo-activities-preview">{report.activities_performed}</p>
                  </IonText>
                </AppCard>
              ))}
            </div>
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
          className="oc-rdo-file-input"
          onChange={handleSelectFormPhotos}
        />
        <input
          ref={formGalleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="oc-rdo-file-input"
          onChange={handleSelectFormPhotos}
        />
        <input
          ref={detailCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="oc-rdo-file-input"
          onChange={(e) => void handleDirectUploadInDetails(e)}
        />
        <input
          ref={detailGalleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="oc-rdo-file-input"
          onChange={(e) => void handleDirectUploadInDetails(e)}
        />

        {/* Modal de detalhes */}
        <IonModal isOpen={Boolean(selectedReport)} onDidDismiss={() => setSelectedReport(null)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Detalhes do RDO</IonTitle>
              <IonButtons slot="end">
                {isManagerOrAdmin && selectedReport && (
                  <IonButton className="oc-link-btn" onClick={() => openEditModal(selectedReport)}>
                    <IonIcon icon={createOutline} slot="start" />
                    Editar
                  </IonButton>
                )}
                <IonButton className="oc-link-btn" onClick={() => setSelectedReport(null)}>
                  Fechar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          {selectedReport && (
            <IonContent className="ion-padding">
              <h2 className="oc-rdo-detail-title">{selectedReport.project_name}</h2>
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
              <div className="oc-rdo-photos-section">
                <div className="oc-rdo-photo-heading">
                  <strong>Fotos do Canteiro ({reportPhotos.length})</strong>
                  {isManagerOrAdmin && (
                    <div className="oc-rdo-photo-actions">
                      <IonButton
                        className="oc-rdo-photo-action"
                        size="small"
                        fill="outline"
                        disabled={uploadingDirectPhotos}
                        onClick={() => detailCameraInputRef.current?.click()}
                      >
                        <IonIcon icon={cameraOutline} slot="start" />
                        Câmera
                      </IonButton>
                      <IonButton
                        className="oc-rdo-photo-action"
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
                  <div className="oc-rdo-upload-progress ion-padding-vertical">
                    <IonSpinner name="crescent" />
                    <IonText color="medium">Enviando foto(s)...</IonText>
                  </div>
                )}

                {loadingPhotos ? (
                  <div className="ion-padding-vertical ion-text-center">
                    <IonSpinner name="crescent" />
                  </div>
                ) : photosMessage ? (
                  <IonNote className="oc-rdo-photo-message" color="warning">
                    {photosMessage}
                  </IonNote>
                ) : reportPhotos.length === 0 ? (
                  <IonText color="medium">
                    <p className="oc-rdo-no-photos">Nenhuma foto anexada a este RDO.</p>
                  </IonText>
                ) : (
                  <div className="oc-rdo-photo-grid">
                    {reportPhotos.map((photo) => (
                      <div className="oc-rdo-photo-tile" key={photo.path}>
                        <button
                          aria-label={`Ampliar foto ${photo.name}`}
                          className="oc-rdo-photo-preview"
                          onClick={() => setPreviewPhoto(photo)}
                          type="button"
                        >
                          <img
                            alt={photo.name}
                            className="oc-rdo-photo-image oc-rdo-photo-image--detail"
                            src={photo.signedUrl}
                          />
                        </button>
                        {isManagerOrAdmin && (
                          <IonButton
                            className="oc-rdo-photo-delete"
                            fill="clear"
                            color="danger"
                            size="small"
                            aria-label={`Remover foto ${photo.name}`}
                            onClick={() => setConfirmDeletePhoto(photo)}
                          >
                            <IonIcon icon={closeCircleOutline} slot="icon-only" />
                          </IonButton>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="oc-rdo-detail-actions">
                <IonButton
                  className="oc-cta oc-rdo-action-button"
                  expand="block"
                  disabled={exportingPdf || loadingPhotos || uploadingDirectPhotos}
                  onClick={() => void handleExportPdf()}
                >
                  {exportingPdf ? (
                    <IonSpinner name="crescent" />
                  ) : (
                    <>
                      <IonIcon icon={documentTextOutline} slot="start" />
                      Exportar PDF
                    </>
                  )}
                </IonButton>
                {isManagerOrAdmin && (
                  <>
                    <IonButton
                      className="oc-rdo-action-button"
                      expand="block"
                      fill="outline"
                      onClick={() => openEditModal(selectedReport)}
                    >
                      <IonIcon icon={createOutline} slot="start" />
                      Editar RDO
                    </IonButton>
                    <IonButton
                      className="oc-rdo-action-button"
                      expand="block"
                      color="danger"
                      fill="outline"
                      disabled={saving}
                      onClick={() => setConfirmDeleteReportId(selectedReport.id)}
                    >
                      <IonIcon icon={trashOutline} slot="start" />
                      Excluir RDO
                    </IonButton>
                  </>
                )}
              </div>
            </IonContent>
          )}
        </IonModal>

        {/* Modal de criação / edição de RDO */}
        <IonModal isOpen={formOpen} onDidDismiss={closeFormModal}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{editingReport ? 'Editar RDO' : 'Emitir RDO no Campo'}</IonTitle>
              <IonButtons slot="end">
                <IonButton className="oc-link-btn" onClick={closeFormModal}>
                  Cancelar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleSaveRdo}>
              <IonList className="oc-rdo-form-fields">
                <IonSelect
                  className="oc-field"
                  fill="outline"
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

                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Data do relatório"
                  labelPlacement="stacked"
                  type="date"
                  value={reportDate}
                  required
                  onIonInput={(e) => setReportDate(String(e.detail.value ?? ''))}
                />

                <IonSelect
                  className="oc-field"
                  fill="outline"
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

                <IonSelect
                  className="oc-field"
                  fill="outline"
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

                <IonSelect
                  className="oc-field"
                  fill="outline"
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

                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Efetivo (trabalhadores)"
                  labelPlacement="stacked"
                  type="number"
                  min="0"
                  value={workforceCount}
                  required
                  onIonInput={(e) => setWorkforceCount(String(e.detail.value ?? '0'))}
                />

                <IonTextarea
                  className="oc-field"
                  fill="outline"
                  label="Atividades executadas"
                  labelPlacement="stacked"
                  rows={4}
                  placeholder="Descreva os serviços executados hoje..."
                  value={activitiesPerformed}
                  required
                  onIonInput={(e) => setActivitiesPerformed(String(e.detail.value ?? ''))}
                />

                <IonTextarea
                  className="oc-field"
                  fill="outline"
                  label="Equipamentos utilizados (opcional)"
                  labelPlacement="stacked"
                  rows={2}
                  value={equipmentUsed}
                  onIonInput={(e) => setEquipmentUsed(String(e.detail.value ?? ''))}
                />

                <IonTextarea
                  className="oc-field"
                  fill="outline"
                  label="Ocorrências / Observações (opcional)"
                  labelPlacement="stacked"
                  rows={2}
                  value={occurrencesNotes}
                  onIonInput={(e) => setOccurrencesNotes(String(e.detail.value ?? ''))}
                />
              </IonList>

              {/* Seção de fotos no formulário */}
              <div className="oc-rdo-form-photos ion-padding-top">
                <div className="oc-rdo-photo-heading">
                  <strong>Fotos do Canteiro</strong>
                  <div className="oc-rdo-photo-actions">
                    <IonButton
                      className="oc-rdo-photo-action"
                      size="small"
                      fill="outline"
                      type="button"
                      onClick={() => formCameraInputRef.current?.click()}
                    >
                      <IonIcon icon={cameraOutline} slot="start" />
                      Câmera
                    </IonButton>
                    <IonButton
                      className="oc-rdo-photo-action"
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
                  <div className="oc-rdo-saved-photos">
                    <IonNote className="oc-rdo-photo-note">Fotos já salvas ({reportPhotos.length})</IonNote>
                    <div className="oc-rdo-photo-grid">
                      {reportPhotos.map((photo) => (
                        <div className="oc-rdo-photo-tile" key={photo.path}>
                          <img
                            alt={photo.name}
                            className="oc-rdo-photo-image oc-rdo-photo-image--form"
                            src={photo.signedUrl}
                          />
                          <IonButton
                            className="oc-rdo-photo-delete"
                            fill="clear"
                            color="danger"
                            size="small"
                            type="button"
                            aria-label={`Remover foto salva ${photo.name}`}
                            onClick={() => setConfirmDeletePhoto(photo)}
                          >
                            <IonIcon icon={closeCircleOutline} slot="icon-only" />
                          </IonButton>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pendingPhotos.length > 0 && (
                  <div className="oc-rdo-pending-photos">
                    <IonNote className="oc-rdo-photo-note">Novas fotos a enviar ({pendingPhotos.length})</IonNote>
                    <div className="oc-rdo-photo-grid">
                      {pendingPhotos.map((item) => (
                        <div className="oc-rdo-photo-tile" key={item.id}>
                          <img
                            alt={item.file.name}
                            className="oc-rdo-photo-image oc-rdo-photo-image--form"
                            src={item.previewUrl}
                          />
                          <IonButton
                            className="oc-rdo-photo-delete"
                            fill="clear"
                            color="danger"
                            size="small"
                            type="button"
                            aria-label={`Remover foto pendente ${item.file.name}`}
                            onClick={() => removePendingPhoto(item.id)}
                          >
                            <IonIcon icon={closeCircleOutline} slot="icon-only" />
                          </IonButton>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <IonButton
                className="oc-cta oc-rdo-save-button"
                expand="block"
                type="submit"
                disabled={saving || !projectId}
              >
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
                <IonButton className="oc-link-btn" onClick={() => setPreviewPhoto(null)}>
                  Fechar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          {previewPhoto && (
            <IonContent className="ion-padding">
              <div className="oc-rdo-photo-preview-modal">
                <img alt={previewPhoto.name} className="oc-rdo-photo-full" src={previewPhoto.signedUrl} />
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
