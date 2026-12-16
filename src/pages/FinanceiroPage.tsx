import {
  IonBackButton,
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
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { addOutline, arrowDownOutline, arrowUpOutline, banOutline, removeOutline } from 'ionicons/icons';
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
import { expenseAmountInput, expenseCategories, expenseStatuses, formatMoney } from '@/lib/finance';
import { todayInSaoPaulo } from '@/lib/task-planning';
import { cancelExpense, getFinance, saveExpense } from '@/services/finance';
import { getProjects } from '@/services/projects';
import type { Expense, ExpenseCategory, ExpenseStatus, FinancialSummary, Project } from '@/types/database';

import './FinanceiroPage.css';

const STATUS_CHIP_TYPES: Record<ExpenseStatus, StatusChipType> = {
  pending: 'warning',
  paid: 'success',
  cancelled: 'neutral',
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
  const balanceCents = summary ? BigInt(summary.balance_cents) : BigInt(0);
  const balanceTone = balanceCents < 0n ? 'negative' : balanceCents > 0n ? 'positive' : 'neutral';
  const balanceIcon = balanceCents < 0n ? arrowDownOutline : balanceCents > 0n ? arrowUpOutline : removeOutline;

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <div className="oc-finance-header">
          <PageHeader
            actions={
              <IonButtons>
                <IonBackButton defaultHref="/tabs/mais" />
              </IonButtons>
            }
            title="Financeiro"
          />
        </div>

        <div className="oc-finance-controls">
          <div className="oc-finance-filter-fields">
            <IonSelect
              aria-label="Obra"
              className="oc-finance-filter"
              fill="outline"
              interface="popover"
              value={projectFilter}
              onIonChange={(e) => {
                setPage(1);
                setProjectFilter(e.detail.value);
              }}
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
              className="oc-finance-filter"
              fill="outline"
              interface="popover"
              value={statusFilter}
              onIonChange={(e) => {
                setPage(1);
                setStatusFilter(e.detail.value as ExpenseStatus | 'active' | 'all');
              }}
            >
              <IonSelectOption value="active">Ativas</IonSelectOption>
              <IonSelectOption value="pending">A pagar</IonSelectOption>
              <IonSelectOption value="paid">Pagas</IonSelectOption>
              <IonSelectOption value="cancelled">Canceladas</IonSelectOption>
              <IonSelectOption value="all">Todas</IonSelectOption>
            </IonSelect>

            <IonSelect
              aria-label="Categoria"
              className="oc-finance-filter"
              fill="outline"
              interface="popover"
              value={categoryFilter}
              onIonChange={(e) => {
                setPage(1);
                setCategoryFilter(e.detail.value as ExpenseCategory | 'all');
              }}
            >
              <IonSelectOption value="all">Categorias</IonSelectOption>
              {Object.entries(expenseCategories).map(([k, v]) => (
                <IonSelectOption key={k} value={k}>
                  {v}
                </IonSelectOption>
              ))}
            </IonSelect>
          </div>
        </div>

        {summary && (
          <div className="oc-finance-summary">
            <AppCard className="oc-finance-summary-card" title="Orçamento">
              <strong className="oc-finance-summary-value num">{formatMoney(summary.budget_cents)}</strong>
            </AppCard>
            <AppCard className="oc-finance-summary-card" title="Saldo">
              <div className={`oc-finance-balance oc-finance-balance--${balanceTone}`}>
                <IonIcon aria-hidden="true" icon={balanceIcon} />
                <strong className="oc-finance-summary-value num">
                  {balanceCents > 0n ? '+' : ''}
                  {formatMoney(summary.balance_cents)}
                </strong>
              </div>
            </AppCard>
            <AppCard className="oc-finance-summary-card" title="Pago">
              <strong className="oc-finance-summary-value num">{formatMoney(summary.paid_cents)}</strong>
            </AppCard>
            <AppCard className="oc-finance-summary-card" title="A pagar">
              <strong className="oc-finance-summary-value num">{formatMoney(summary.pending_cents)}</strong>
            </AppCard>
          </div>
        )}

        {loading ? (
          <div className="oc-finance-loading">
            <SkeletonList count={3} />
          </div>
        ) : error ? (
          <ErrorState description={error} title="Não foi possível carregar o financeiro" />
        ) : expenses.length === 0 ? (
          <EmptyState
            description="Tente alterar os filtros ou registre uma despesa."
            title="Nenhuma despesa encontrada."
          />
        ) : (
          <>
            <div className="oc-finance-expense-list">
              {expenses.map((exp) => {
                const cardProps = {
                  className: 'oc-finance-expense-card',
                  meta: `${projectName(exp.project_id)} · ${expenseCategories[exp.category]}`,
                  title: exp.description,
                  trailing: (
                    <StatusChip
                      label={expenseStatuses[exp.payment_status]}
                      status={STATUS_CHIP_TYPES[exp.payment_status]}
                    />
                  ),
                };
                const cardContent = (
                  <div className="oc-finance-expense-details">
                    <span>{exp.expense_date.split('-').reverse().join('/')}</span>
                    <strong className="num">{formatMoney(exp.amount_cents)}</strong>
                  </div>
                );

                return exp.payment_status === 'cancelled' ? (
                  <AppCard key={exp.id} {...cardProps}>
                    {cardContent}
                  </AppCard>
                ) : (
                  <AppCard key={exp.id} {...cardProps} onClick={() => openEditModal(exp)}>
                    {cardContent}
                  </AppCard>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="oc-finance-pagination">
                <IonButton
                  className="oc-finance-page-button"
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
                  className="oc-finance-page-button"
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
                <IonButton className="oc-link-btn" onClick={() => setModalOpen(false)}>
                  Fechar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleSave}>
              <IonList className="oc-finance-form-fields">
                <IonSelect
                  className="oc-field"
                  fill="outline"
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

                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Descrição"
                  labelPlacement="stacked"
                  value={description}
                  required
                  onIonInput={(e) => setDescription(String(e.detail.value ?? ''))}
                />

                <IonSelect
                  className="oc-field"
                  fill="outline"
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

                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Valor (R$)"
                  labelPlacement="stacked"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  required
                  onIonInput={(e) => setAmount(String(e.detail.value ?? ''))}
                />

                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Data da despesa"
                  labelPlacement="stacked"
                  type="date"
                  value={expenseDate}
                  required
                  onIonInput={(e) => setExpenseDate(String(e.detail.value ?? ''))}
                />

                <IonSelect
                  className="oc-field"
                  fill="outline"
                  label="Pagamento"
                  labelPlacement="stacked"
                  value={paymentStatus}
                  onIonChange={(e) => setPaymentStatus(e.detail.value as 'pending' | 'paid')}
                >
                  <IonSelectOption value="pending">A pagar</IonSelectOption>
                  <IonSelectOption value="paid">Pago</IonSelectOption>
                </IonSelect>
              </IonList>

              <div className="oc-finance-modal-actions ion-padding-top">
                <IonButton className="oc-cta" expand="block" type="submit" disabled={saving || !projectId}>
                  {saving ? <IonSpinner name="crescent" /> : 'Salvar Despesa'}
                </IonButton>
                {editing && (
                  <IonButton
                    className="oc-finance-cancel-button"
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
