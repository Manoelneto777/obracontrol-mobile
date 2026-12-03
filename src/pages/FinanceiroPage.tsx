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
  IonCol,
  IonContent,
  IonFab,
  IonFabButton,
  IonGrid,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonList,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonRow,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToast,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { addOutline, banOutline } from 'ionicons/icons';
import React, { useCallback, useEffect, useState } from 'react';

import { expenseAmountInput, expenseCategories, expenseStatuses, formatMoney } from '@/lib/finance';
import { todayInSaoPaulo } from '@/lib/task-planning';
import { cancelExpense, getFinance, saveExpense } from '@/services/finance';
import { getProjects } from '@/services/projects';
import type { Expense, ExpenseCategory, ExpenseStatus, FinancialSummary, Project } from '@/types/database';

const STATUS_COLORS: Record<ExpenseStatus, string> = {
  pending: 'warning',
  paid: 'success',
  cancelled: 'medium',
};

const FinanceiroPage: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<ExpenseStatus | 'active' | 'all'>('active');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>('all');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [projectId, setProjectId] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('materiais');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayInSaoPaulo());
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'paid'>('pending');
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [finData, projectsData] = await Promise.all([
        getFinance({
          projectId: projectFilter === 'all' ? null : projectFilter,
          status: statusFilter,
          category: categoryFilter === 'all' ? null : categoryFilter,
          page,
        }),
        getProjects(),
      ]);
      setError(null);
      setExpenses(finData.expenses);
      setSummary(finData.summary);
      setTotalCount(finData.count);
      setPageSize(finData.pageSize);
      setProjects(projectsData);
      if (!projectId && projectsData.length > 0) {
        setProjectId(projectsData[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar financeiro.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, page, projectFilter, projectId, statusFilter]);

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
    setEditing(null);
    setProjectId(projectFilter !== 'all' ? projectFilter : (projects[0]?.id ?? ''));
    setDescription('');
    setCategory('materiais');
    setAmount('');
    setExpenseDate(todayInSaoPaulo());
    setPaymentStatus('pending');
    setModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    if (exp.payment_status === 'cancelled') return;
    setEditing(exp);
    setProjectId(exp.project_id);
    setDescription(exp.description);
    setCategory(exp.category);
    setAmount(expenseAmountInput(exp.amount_cents));
    setExpenseDate(exp.expense_date);
    setPaymentStatus(exp.payment_status === 'paid' ? 'paid' : 'pending');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const form = new FormData();
      form.set('project_id', projectId);
      form.set('description', description);
      form.set('category', category);
      form.set('amount', amount);
      form.set('expense_date', expenseDate);
      form.set('payment_status', paymentStatus);

      const res = await saveExpense(editing?.id ?? null, form);
      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível salvar a despesa.');
        return;
      }

      setModalOpen(false);
      setToastMsg(editing ? 'Despesa atualizada!' : 'Despesa lançada!');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleCancelExpense = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await cancelExpense(editing.id, editing.project_id);
      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível cancelar a despesa.');
        return;
      }
      setModalOpen(false);
      setToastMsg('Despesa cancelada.');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? 'Obra';
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/tabs/mais" />
          </IonButtons>
          <IonTitle>Financeiro</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <div style={{ display: 'flex', gap: '6px', padding: '4px 10px' }}>
            <IonSelect
              aria-label="Obra"
              interface="popover"
              value={projectFilter}
              onIonChange={(e) => {
                setPage(1);
                setProjectFilter(e.detail.value);
              }}
              style={{ flex: 1 }}
            >
              <IonSelectOption value="all">Todas obras</IonSelectOption>
              {projects.map((p) => (
                <IonSelectOption key={p.id} value={p.id}>
                  {p.name}
                </IonSelectOption>
              ))}
            </IonSelect>

            <IonSelect
              aria-label="Status"
              interface="popover"
              value={statusFilter}
              onIonChange={(e) => {
                setPage(1);
                setStatusFilter(e.detail.value as ExpenseStatus | 'active' | 'all');
              }}
              style={{ flex: 1 }}
            >
              <IonSelectOption value="active">Ativas</IonSelectOption>
              <IonSelectOption value="pending">A pagar</IonSelectOption>
              <IonSelectOption value="paid">Pagas</IonSelectOption>
              <IonSelectOption value="cancelled">Canceladas</IonSelectOption>
              <IonSelectOption value="all">Todas</IonSelectOption>
            </IonSelect>

            <IonSelect
              aria-label="Categoria"
              interface="popover"
              value={categoryFilter}
              onIonChange={(e) => {
                setPage(1);
                setCategoryFilter(e.detail.value as ExpenseCategory | 'all');
              }}
              style={{ flex: 1 }}
            >
              <IonSelectOption value="all">Categorias</IonSelectOption>
              {Object.entries(expenseCategories).map(([k, v]) => (
                <IonSelectOption key={k} value={k}>
                  {v}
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

        {summary && (
          <IonGrid className="ion-padding-horizontal ion-padding-top">
            <IonRow>
              <IonCol size="6">
                <IonCard style={{ margin: 0 }}>
                  <IonCardContent>
                    <IonText color="medium">
                      <small>Orçamento</small>
                    </IonText>
                    <div style={{ fontWeight: 700 }}>{formatMoney(summary.budget_cents)}</div>
                  </IonCardContent>
                </IonCard>
              </IonCol>
              <IonCol size="6">
                <IonCard style={{ margin: 0 }}>
                  <IonCardContent>
                    <IonText color="medium">
                      <small>Saldo</small>
                    </IonText>
                    <div
                      style={{
                        fontWeight: 700,
                        color: BigInt(summary.balance_cents) < 0n ? 'var(--ion-color-danger)' : undefined,
                      }}
                    >
                      {formatMoney(summary.balance_cents)}
                    </div>
                  </IonCardContent>
                </IonCard>
              </IonCol>
            </IonRow>
            <IonRow className="ion-margin-top">
              <IonCol size="6">
                <IonCard style={{ margin: 0 }}>
                  <IonCardContent>
                    <IonText color="success">
                      <small>Pago</small>
                    </IonText>
                    <div style={{ fontWeight: 700 }}>{formatMoney(summary.paid_cents)}</div>
                  </IonCardContent>
                </IonCard>
              </IonCol>
              <IonCol size="6">
                <IonCard style={{ margin: 0 }}>
                  <IonCardContent>
                    <IonText color="warning">
                      <small>A pagar</small>
                    </IonText>
                    <div style={{ fontWeight: 700 }}>{formatMoney(summary.pending_cents)}</div>
                  </IonCardContent>
                </IonCard>
              </IonCol>
            </IonRow>
          </IonGrid>
        )}

        {loading ? (
          <div className="ion-padding ion-text-center">
            <IonSpinner name="crescent" />
          </div>
        ) : error ? (
          <div className="ion-padding ion-text-center">
            <IonText color="danger">{error}</IonText>
          </div>
        ) : expenses.length === 0 ? (
          <div className="ion-padding ion-text-center">
            <IonText color="medium">Nenhuma despesa encontrada.</IonText>
          </div>
        ) : (
          <>
            {expenses.map((exp) => (
              <IonCard key={exp.id} button={exp.payment_status !== 'cancelled'} onClick={() => openEditModal(exp)}>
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
                      <IonCardTitle style={{ fontSize: '1rem' }}>{exp.description}</IonCardTitle>
                      <IonCardSubtitle>
                        {projectName(exp.project_id)} · {expenseCategories[exp.category]}
                      </IonCardSubtitle>
                    </div>
                    <IonBadge color={STATUS_COLORS[exp.payment_status]}>{expenseStatuses[exp.payment_status]}</IonBadge>
                  </div>
                </IonCardHeader>
                <IonCardContent>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{exp.expense_date.split('-').reverse().join('/')}</span>
                    <strong>{formatMoney(exp.amount_cents)}</strong>
                  </div>
                </IonCardContent>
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

        <IonFab vertical="bottom" horizontal="end" slot="fixed">
          <IonFabButton onClick={openCreateModal} aria-label="Nova despesa">
            <IonIcon icon={addOutline} />
          </IonFabButton>
        </IonFab>

        <IonModal isOpen={modalOpen} onDidDismiss={() => setModalOpen(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{editing ? 'Editar Despesa' : 'Nova Despesa'}</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setModalOpen(false)}>Fechar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleSave}>
              <IonList>
                <IonItem>
                  <IonSelect
                    label="Obra"
                    labelPlacement="stacked"
                    value={projectId}
                    disabled={Boolean(editing)}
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
                    label="Descrição"
                    labelPlacement="stacked"
                    value={description}
                    required
                    onIonInput={(e) => setDescription(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonSelect
                    label="Categoria"
                    labelPlacement="stacked"
                    value={category}
                    onIonChange={(e) => setCategory(e.detail.value as ExpenseCategory)}
                  >
                    {Object.entries(expenseCategories).map(([k, v]) => (
                      <IonSelectOption key={k} value={k}>
                        {v}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>

                <IonItem>
                  <IonInput
                    label="Valor (R$)"
                    labelPlacement="stacked"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    required
                    onIonInput={(e) => setAmount(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonInput
                    label="Data da despesa"
                    labelPlacement="stacked"
                    type="date"
                    value={expenseDate}
                    required
                    onIonInput={(e) => setExpenseDate(String(e.detail.value ?? ''))}
                  />
                </IonItem>

                <IonItem>
                  <IonSelect
                    label="Pagamento"
                    labelPlacement="stacked"
                    value={paymentStatus}
                    onIonChange={(e) => setPaymentStatus(e.detail.value as 'pending' | 'paid')}
                  >
                    <IonSelectOption value="pending">A pagar</IonSelectOption>
                    <IonSelectOption value="paid">Pago</IonSelectOption>
                  </IonSelect>
                </IonItem>
              </IonList>

              <div className="ion-padding-top" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <IonButton expand="block" type="submit" disabled={saving || !projectId}>
                  {saving ? <IonSpinner name="crescent" /> : 'Salvar Despesa'}
                </IonButton>
                {editing && (
                  <IonButton
                    expand="block"
                    color="danger"
                    fill="outline"
                    type="button"
                    disabled={saving}
                    onClick={() => void handleCancelExpense()}
                  >
                    <IonIcon icon={banOutline} slot="start" />
                    Cancelar Lançamento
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

export default FinanceiroPage;
