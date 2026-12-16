import {
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonInput,
  IonLabel,
  IonList,
  IonModal,
  IonPage,
  IonProgressBar,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { addOutline, createOutline, trashOutline } from 'ionicons/icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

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
import { createProject, deleteProject, getProjects, updateProject } from '@/services/projects';
import type { Project, ProjectStatus } from '@/types/database';

import './ObrasPage.css';

const STATUS_LABELS: Record<ProjectStatus, string> = {
  planejamento: 'Planejamento',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  pausado: 'Pausado',
};

const STATUS_CHIP_TYPES: Record<ProjectStatus, StatusChipType> = {
  planejamento: 'neutral',
  em_andamento: 'info',
  concluido: 'success',
  pausado: 'warning',
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
}

const ObrasPage: React.FC = () => {
  const { isManagerOrAdmin } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('planejamento');
  const [budget, setBudget] = useState('0');
  const [progress, setProgress] = useState('0');
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    try {
      const data = await getProjects();
      setError(null);
      setProjects(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar obras.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadProjects();
    });
    return () => {
      active = false;
    };
  }, [loadProjects]);

  const handleRefresh = async (event: CustomEvent<RefresherEventDetail>) => {
    await loadProjects();
    event.detail.complete();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [projects, search, statusFilter]);

  const summary = useMemo(() => {
    const total = projects.length;
    const inProgress = projects.filter((p) => p.status === 'em_andamento').length;
    const avgProgress = total > 0 ? Math.round(projects.reduce((acc, p) => acc + (p.progress || 0), 0) / total) : 0;
    const totalBudget = projects.reduce((acc, p) => acc + (Number(p.budget) || 0), 0);
    return { total, inProgress, avgProgress, totalBudget };
  }, [projects]);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setStatus('planejamento');
    setBudget('0');
    setProgress('0');
    setModalOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditing(project);
    setName(project.name);
    setStatus(project.status);
    setBudget(String(project.budget ?? 0));
    setProgress(String(project.progress ?? 0));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const form = new FormData();
      form.set('name', name);
      form.set('status', status);
      form.set('budget', budget);
      form.set('progress', progress);
      if (editing?.updated_at) {
        form.set('expected_updated_at', editing.updated_at);
      }

      const res = editing ? await updateProject(editing.id, form) : await createProject(form);
      if (!res.success) {
        setToastMsg(res.error ?? 'Erro ao salvar obra.');
        return;
      }

      setModalOpen(false);
      setToastMsg(editing ? 'Obra atualizada!' : 'Obra cadastrada!');
      await loadProjects();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await deleteProject(editing.id);
      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível excluir a obra.');
        return;
      }
      setModalOpen(false);
      setToastMsg('Obra excluída.');
      await loadProjects();
    } finally {
      setSaving(false);
    }
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <PageHeader title="Obras" />

        <div className="oc-obras-search">
          <IonSearchbar
            placeholder="Buscar obra..."
            value={search}
            onIonInput={(e) => setSearch(String(e.detail.value ?? ''))}
          />
        </div>

        <div className="oc-obras-summary">
          <AppCard className="oc-obras-summary-card" title="Obras ativas">
            <strong className="oc-obras-summary-value num">
              {summary.inProgress} / {summary.total}
            </strong>
          </AppCard>
          <AppCard className="oc-obras-summary-card" title="Progresso médio">
            <strong className="oc-obras-summary-value num">{summary.avgProgress}%</strong>
          </AppCard>
        </div>

        <div aria-label="Filtrar obras por situação" className="oc-obras-filters" role="group">
          {(['all', 'em_andamento', 'planejamento', 'pausado', 'concluido'] as const).map((st) => (
            <IonChip
              key={st}
              outline={statusFilter !== st}
              color={statusFilter === st ? 'primary' : 'medium'}
              onClick={() => setStatusFilter(st)}
              className="oc-obras-filter-chip"
            >
              <IonLabel>{st === 'all' ? 'Todas' : STATUS_LABELS[st]}</IonLabel>
            </IonChip>
          ))}
        </div>

        {loading ? (
          <div className="oc-obras-loading">
            <SkeletonList count={3} />
          </div>
        ) : error ? (
          <ErrorState
            description={error}
            onRetry={() => void loadProjects()}
            title="Não foi possível carregar as obras"
          />
        ) : filtered.length === 0 ? (
          <EmptyState description="Tente ajustar a busca ou os filtros." title="Nenhuma obra encontrada." />
        ) : (
          <div className="oc-obras-project-list">
            {filtered.map((project) => (
              <AppCard
                className="oc-obras-project-card"
                key={project.id}
                meta={formatCurrency(Number(project.budget))}
                title={project.name}
                trailing={
                  <StatusChip label={STATUS_LABELS[project.status]} status={STATUS_CHIP_TYPES[project.status]} />
                }
              >
                <div className="oc-obras-progress-row">
                  <span>Avanço físico</span>
                  <strong className="num">{project.progress}%</strong>
                </div>
                <IonProgressBar
                  value={Math.min(100, Math.max(0, project.progress)) / 100}
                  color={project.status === 'concluido' ? 'success' : 'primary'}
                />

                {isManagerOrAdmin && (
                  <div className="oc-obras-project-actions">
                    <IonButton
                      className="oc-obras-edit-button"
                      fill="clear"
                      size="small"
                      onClick={() => openEditModal(project)}
                    >
                      <IonIcon icon={createOutline} slot="start" />
                      Editar
                    </IonButton>
                  </div>
                )}
              </AppCard>
            ))}
          </div>
        )}

        {isManagerOrAdmin && (
          <IonFab vertical="bottom" horizontal="end" slot="fixed">
            <IonFabButton onClick={openCreateModal} aria-label="Nova obra">
              <IonIcon icon={addOutline} />
            </IonFabButton>
          </IonFab>
        )}

        <IonModal isOpen={modalOpen} onDidDismiss={() => setModalOpen(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{editing ? 'Editar Obra' : 'Nova Obra'}</IonTitle>
              <IonButtons slot="end">
                <IonButton className="oc-link-btn" onClick={() => setModalOpen(false)}>
                  Fechar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>

          <IonContent className="ion-padding">
            <form onSubmit={handleSave}>
              <IonList className="oc-obras-form-fields">
                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Nome da obra"
                  labelPlacement="stacked"
                  value={name}
                  required
                  onIonInput={(e) => setName(String(e.detail.value ?? ''))}
                />

                <IonSelect
                  className="oc-field"
                  fill="outline"
                  label="Situação"
                  labelPlacement="stacked"
                  value={status}
                  onIonChange={(e) => setStatus(e.detail.value as ProjectStatus)}
                >
                  {Object.entries(STATUS_LABELS).map(([key, label]) => (
                    <IonSelectOption key={key} value={key}>
                      {label}
                    </IonSelectOption>
                  ))}
                </IonSelect>

                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Orçamento (R$)"
                  labelPlacement="stacked"
                  type="number"
                  step="0.01"
                  min="0"
                  value={budget}
                  required
                  onIonInput={(e) => setBudget(String(e.detail.value ?? '0'))}
                />

                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Progresso (%)"
                  labelPlacement="stacked"
                  type="number"
                  min="0"
                  max="100"
                  value={progress}
                  required
                  onIonInput={(e) => setProgress(String(e.detail.value ?? '0'))}
                />
              </IonList>

              <div className="oc-obras-modal-actions ion-padding-top">
                <IonButton className="oc-cta" expand="block" type="submit" disabled={saving}>
                  {saving ? <IonSpinner name="crescent" /> : 'Salvar Obra'}
                </IonButton>
                {editing && (
                  <IonButton
                    expand="block"
                    color="danger"
                    fill="outline"
                    className="oc-obras-delete-button"
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                  >
                    <IonIcon icon={trashOutline} slot="start" />
                    Excluir Obra
                  </IonButton>
                )}
              </div>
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

export default ObrasPage;
