import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonChip,
  IonCol,
  IonContent,
  IonFab,
  IonFabButton,
  IonGrid,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonPage,
  IonProgressBar,
  IonRefresher,
  IonRefresherContent,
  IonRow,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToast,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { addOutline, businessOutline, createOutline, trashOutline } from 'ionicons/icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { createProject, deleteProject, getProjects, updateProject } from '@/services/projects';
import type { Project, ProjectStatus } from '@/types/database';

const STATUS_LABELS: Record<ProjectStatus, string> = {
  planejamento: 'Planejamento',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  pausado: 'Pausado',
};

const STATUS_COLORS: Record<ProjectStatus, string> = {
  planejamento: 'medium',
  em_andamento: 'primary',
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
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Obras</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSearchbar
            placeholder="Buscar obra..."
            value={search}
            onIonInput={(e) => setSearch(String(e.detail.value ?? ''))}
          />
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <IonGrid className="ion-padding-horizontal ion-padding-top">
          <IonRow>
            <IonCol size="6">
              <IonCard style={{ margin: 0 }}>
                <IonCardContent className="ion-text-center">
                  <IonText color="medium">
                    <small>Obras ativas</small>
                  </IonText>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                    {summary.inProgress} / {summary.total}
                  </div>
                </IonCardContent>
              </IonCard>
            </IonCol>
            <IonCol size="6">
              <IonCard style={{ margin: 0 }}>
                <IonCardContent className="ion-text-center">
                  <IonText color="medium">
                    <small>Progresso médio</small>
                  </IonText>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{summary.avgProgress}%</div>
                </IonCardContent>
              </IonCard>
            </IonCol>
          </IonRow>
        </IonGrid>

        <div
          className="ion-padding-horizontal ion-padding-top"
          style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}
        >
          {(['all', 'em_andamento', 'planejamento', 'pausado', 'concluido'] as const).map((st) => (
            <IonChip
              key={st}
              outline={statusFilter !== st}
              color={statusFilter === st ? 'primary' : 'medium'}
              onClick={() => setStatusFilter(st)}
              style={{ flexShrink: 0 }}
            >
              <IonLabel>{st === 'all' ? 'Todas' : STATUS_LABELS[st]}</IonLabel>
            </IonChip>
          ))}
        </div>

        {loading ? (
          <div className="ion-padding ion-text-center">
            <IonSpinner name="crescent" />
          </div>
        ) : error ? (
          <div className="ion-padding ion-text-center">
            <IonText color="danger">{error}</IonText>
            <div className="ion-padding-top">
              <IonButton size="small" onClick={() => void loadProjects()}>
                Tentar novamente
              </IonButton>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="ion-padding ion-text-center">
            <IonIcon icon={businessOutline} color="medium" style={{ fontSize: '40px' }} />
            <IonText color="medium">
              <p>Nenhuma obra encontrada.</p>
            </IonText>
          </div>
        ) : (
          filtered.map((project) => (
            <IonCard key={project.id}>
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
                    <IonCardTitle style={{ fontSize: '1.05rem' }}>{project.name}</IonCardTitle>
                    <IonCardSubtitle>{formatCurrency(Number(project.budget))}</IonCardSubtitle>
                  </div>
                  <IonBadge color={STATUS_COLORS[project.status]}>{STATUS_LABELS[project.status]}</IonBadge>
                </div>
              </IonCardHeader>

              <IonCardContent>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '6px',
                    fontSize: '0.85rem',
                  }}
                >
                  <span>Avanço físico</span>
                  <strong>{project.progress}%</strong>
                </div>
                <IonProgressBar
                  value={Math.min(100, Math.max(0, project.progress)) / 100}
                  color={project.status === 'concluido' ? 'success' : 'primary'}
                />

                {isManagerOrAdmin && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      marginTop: '10px',
                    }}
                  >
                    <IonButton fill="clear" size="small" onClick={() => openEditModal(project)}>
                      <IonIcon icon={createOutline} slot="start" />
                      Editar
                    </IonButton>
                  </div>
                )}
              </IonCardContent>
            </IonCard>
          ))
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
                <IonButton onClick={() => setModalOpen(false)}>Fechar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>

          <IonContent className="ion-padding">
            <form onSubmit={handleSave}>
              <IonList>
                <IonItem>
                  <IonInput
                    label="Nome da obra"
                    labelPlacement="stacked"
                    value={name}
                    required
                    onIonInput={(e) => setName(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonSelect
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
                </IonItem>

                <IonItem>
                  <IonInput
                    label="Orçamento (R$)"
                    labelPlacement="stacked"
                    type="number"
                    step="0.01"
                    min="0"
                    value={budget}
                    required
                    onIonInput={(e) => setBudget(String(e.detail.value ?? '0'))}
                  />
                </IonItem>

                <IonItem>
                  <IonInput
                    label="Progresso (%)"
                    labelPlacement="stacked"
                    type="number"
                    min="0"
                    max="100"
                    value={progress}
                    required
                    onIonInput={(e) => setProgress(String(e.detail.value ?? '0'))}
                  />
                </IonItem>
              </IonList>

              <div className="ion-padding-top" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <IonButton expand="block" type="submit" disabled={saving}>
                  {saving ? <IonSpinner name="crescent" /> : 'Salvar Obra'}
                </IonButton>
                {editing && (
                  <IonButton
                    expand="block"
                    color="danger"
                    fill="outline"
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
