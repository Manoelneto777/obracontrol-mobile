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
  IonLabel,
  IonList,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToast,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { addOutline, checkboxOutline, createOutline, trashOutline } from 'ionicons/icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { formatDueDate, isOverdue, todayInSaoPaulo } from '@/lib/task-planning';
import { getProjects } from '@/services/projects';
import {
  createTask,
  deleteTask,
  getAllTasks,
  updateTask,
  updateTaskStatus,
  type TaskWithProject,
} from '@/services/tasks';
import { getTeamMembers } from '@/services/team';
import type { Project, TaskStatus, TeamMember } from '@/types/database';

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'A Fazer',
  doing: 'Em Andamento',
  done: 'Concluído',
};

const TarefasPage: React.FC = () => {
  const { isManagerOrAdmin } = useAuth();
  const [tasks, setTasks] = useState<TaskWithProject[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [activeSegment, setActiveSegment] = useState<TaskStatus>('todo');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskWithProject | null>(null);
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const today = todayInSaoPaulo();

  const loadData = useCallback(async () => {
    try {
      const [tasksData, projectsData, teamData] = await Promise.all([getAllTasks(), getProjects(), getTeamMembers()]);
      setError(null);
      setTasks(tasksData);
      setProjects(projectsData);
      setMembers(teamData);
      if (!projectId && projectsData.length > 0) {
        setProjectId(projectsData[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar tarefas.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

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

  const projectTasks = useMemo(() => {
    if (projectFilter === 'all') return tasks;
    return tasks.filter((t) => t.project_id === projectFilter);
  }, [projectFilter, tasks]);

  const counts = useMemo(
    () => ({
      todo: projectTasks.filter((t) => t.status === 'todo').length,
      doing: projectTasks.filter((t) => t.status === 'doing').length,
      done: projectTasks.filter((t) => t.status === 'done').length,
    }),
    [projectTasks],
  );

  const segmentTasks = useMemo(
    () => projectTasks.filter((t) => t.status === activeSegment),
    [activeSegment, projectTasks],
  );

  const memberName = useCallback(
    (id: string | null) => {
      if (!id) return 'Sem responsável';
      return members.find((m) => m.id === id)?.full_name ?? 'Integrante';
    },
    [members],
  );

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setProjectId(projectFilter !== 'all' ? projectFilter : (projects[0]?.id ?? ''));
    setStatus(activeSegment);
    setAssigneeId('');
    setDueDate('');
    setModalOpen(true);
  };

  const openEditModal = (task: TaskWithProject) => {
    setEditing(task);
    setTitle(task.title);
    setProjectId(task.project_id);
    setStatus(task.status);
    setAssigneeId(task.assignee_id ?? '');
    setDueDate(task.due_date ?? '');
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const form = new FormData();
      form.set('title', title);
      form.set('status', status);
      form.set('assignee_id', assigneeId);
      form.set('due_date', dueDate);

      const res = editing ? await updateTask(editing.id, editing.project_id, form) : await createTask(projectId, form);

      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível salvar a tarefa.');
        return;
      }

      setModalOpen(false);
      setToastMsg(editing ? 'Tarefa atualizada!' : 'Tarefa criada!');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleMoveStatus = async (task: TaskWithProject, nextStatus: TaskStatus) => {
    const res = await updateTaskStatus(task.id, nextStatus, task.project_id);
    if (!res.success) {
      setToastMsg(res.error ?? 'Não foi possível mover a tarefa.');
      return;
    }
    setToastMsg(`Movida para ${STATUS_LABELS[nextStatus]}.`);
    await loadData();
  };

  const handleDelete = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await deleteTask(editing.id, editing.project_id);
      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível excluir a tarefa.');
        return;
      }
      setModalOpen(false);
      setToastMsg('Tarefa excluída.');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Tarefas</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={activeSegment} onIonChange={(e) => setActiveSegment(e.detail.value as TaskStatus)}>
            <IonSegmentButton value="todo">
              <IonLabel>A Fazer ({counts.todo})</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="doing">
              <IonLabel>Andamento ({counts.doing})</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="done">
              <IonLabel>Concluído ({counts.done})</IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>
        <IonToolbar>
          <IonSelect
            aria-label="Filtrar tarefas por obra"
            interface="popover"
            value={projectFilter}
            onIonChange={(e) => setProjectFilter(e.detail.value)}
            className="ion-padding-horizontal"
          >
            <IonSelectOption value="all">Todas as obras</IonSelectOption>
            {projects.map((p) => (
              <IonSelectOption key={p.id} value={p.id}>
                {p.name}
              </IonSelectOption>
            ))}
          </IonSelect>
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
        ) : segmentTasks.length === 0 ? (
          <div className="ion-padding ion-text-center">
            <IonIcon icon={checkboxOutline} color="medium" style={{ fontSize: '40px' }} />
            <IonText color="medium">
              <p>Nenhuma tarefa em &ldquo;{STATUS_LABELS[activeSegment]}&rdquo;.</p>
            </IonText>
          </div>
        ) : (
          segmentTasks.map((task) => {
            const overdue = isOverdue(task, today);
            return (
              <IonCard key={task.id}>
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
                      <IonCardTitle style={{ fontSize: '1rem' }}>{task.title}</IonCardTitle>
                      <IonCardSubtitle>
                        {task.project_name} · {memberName(task.assignee_id)}
                      </IonCardSubtitle>
                    </div>
                    {overdue && <IonBadge color="danger">Atrasada</IonBadge>}
                  </div>
                </IonCardHeader>

                <IonCardContent>
                  <div style={{ fontSize: '0.85rem', marginBottom: '10px' }}>
                    Prazo: <strong>{formatDueDate(task.due_date)}</strong>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {task.status !== 'todo' && (
                        <IonButton size="small" fill="outline" onClick={() => void handleMoveStatus(task, 'todo')}>
                          A Fazer
                        </IonButton>
                      )}
                      {task.status !== 'doing' && (
                        <IonButton
                          size="small"
                          fill="outline"
                          color="warning"
                          onClick={() => void handleMoveStatus(task, 'doing')}
                        >
                          Andamento
                        </IonButton>
                      )}
                      {task.status !== 'done' && (
                        <IonButton
                          size="small"
                          fill="outline"
                          color="success"
                          onClick={() => void handleMoveStatus(task, 'done')}
                        >
                          Concluir
                        </IonButton>
                      )}
                    </div>

                    <IonButton size="small" fill="clear" onClick={() => openEditModal(task)}>
                      <IonIcon icon={createOutline} slot="icon-only" />
                    </IonButton>
                  </div>
                </IonCardContent>
              </IonCard>
            );
          })
        )}

        <IonFab vertical="bottom" horizontal="end" slot="fixed">
          <IonFabButton onClick={openCreateModal} aria-label="Nova tarefa">
            <IonIcon icon={addOutline} />
          </IonFabButton>
        </IonFab>

        <IonModal isOpen={modalOpen} onDidDismiss={() => setModalOpen(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{editing ? 'Editar Tarefa' : 'Nova Tarefa'}</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setModalOpen(false)}>Fechar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleSaveTask}>
              <IonList>
                {!editing && (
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
                )}

                <IonItem>
                  <IonInput
                    label="Título da tarefa"
                    labelPlacement="stacked"
                    value={title}
                    required
                    onIonInput={(e) => setTitle(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonSelect
                    label="Situação"
                    labelPlacement="stacked"
                    value={status}
                    onIonChange={(e) => setStatus(e.detail.value as TaskStatus)}
                  >
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <IonSelectOption key={k} value={k}>
                        {v}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>

                <IonItem>
                  <IonSelect
                    label="Responsável (opcional)"
                    labelPlacement="stacked"
                    value={assigneeId}
                    onIonChange={(e) => setAssigneeId(e.detail.value)}
                  >
                    <IonSelectOption value="">Sem responsável</IonSelectOption>
                    {members.map((m) => (
                      <IonSelectOption key={m.id} value={m.id}>
                        {m.full_name}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>

                <IonItem>
                  <IonInput
                    label="Prazo (opcional)"
                    labelPlacement="stacked"
                    type="date"
                    value={dueDate}
                    onIonInput={(e) => setDueDate(String(e.detail.value ?? ''))}
                  />
                </IonItem>
              </IonList>

              <div className="ion-padding-top" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <IonButton expand="block" type="submit" disabled={saving || (!editing && !projectId)}>
                  {saving ? <IonSpinner name="crescent" /> : 'Salvar Tarefa'}
                </IonButton>
                {editing && isManagerOrAdmin && (
                  <IonButton
                    expand="block"
                    color="danger"
                    fill="outline"
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDelete()}
                  >
                    <IonIcon icon={trashOutline} slot="start" />
                    Excluir Tarefa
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

export default TarefasPage;
