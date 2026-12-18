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
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTextarea,
  IonTitle,
  IonToast,
  IonToggle,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { addOutline, chevronForwardOutline, documentTextOutline } from 'ionicons/icons';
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
import { useAuth } from '@/contexts/auth-context';
import { ASO_LABELS, EPI_STATUS_LABELS } from '@/lib/employees';
import { todayInSaoPaulo } from '@/lib/task-planning';
import {
  getEmployeeEpis,
  getFieldEmployees,
  getSafetySummary,
  saveEmployeeEpi,
  saveFieldEmployee,
  updateEpiStatus,
} from '@/services/employees';
import { exportEpiSheetPdf } from '@/services/pdf-export';
import { getProjects } from '@/services/projects';
import type {
  EmployeeAsoStatus,
  EmployeeContractType,
  EmployeeEpi,
  EpiStatus,
  FieldEmployeeWithDetails,
  Project,
  SafetySummary,
} from '@/types/database';

import './EpisPage.css';

const QUICK_EPIS = [
  'Capacete com jugular',
  'Botina de segurança',
  'Luva de proteção',
  'Óculos de proteção',
  'Protetor auricular',
  'Cinto paraquedista',
];

const ASO_STATUS_TYPES: Record<EmployeeAsoStatus, StatusChipType> = {
  em_dia: 'success',
  pendente: 'warning',
  vencido: 'danger',
};

const EPI_STATUS_TYPES: Record<EpiStatus, StatusChipType> = {
  entregue: 'success',
  devolvido: 'neutral',
  danificado_substituido: 'warning',
};

const EpisPage: React.FC = () => {
  const { isManagerOrAdmin, companyName } = useAuth();
  const [employees, setEmployees] = useState<FieldEmployeeWithDetails[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [summary, setSummary] = useState<SafetySummary | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all'>('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedEmp, setSelectedEmp] = useState<FieldEmployeeWithDetails | null>(null);
  const [empEpis, setEmpEpis] = useState<EmployeeEpi[]>([]);
  const [loadingEpis, setLoadingEpis] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [epiName, setEpiName] = useState('');
  const [caNumber, setCaNumber] = useState('');
  const [deliveredAt, setDeliveredAt] = useState(todayInSaoPaulo());
  const [signatureReceived, setSignatureReceived] = useState(true);
  const [notes, setNotes] = useState('');
  const [savingEpi, setSavingEpi] = useState(false);

  const [newEmpOpen, setNewEmpOpen] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empContract, setEmpContract] = useState<EmployeeContractType>('clt');
  const [empProjectId, setEmpProjectId] = useState('');
  const [savingEmp, setSavingEmp] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [empList, safety, projectList] = await Promise.all([
        getFieldEmployees({ search, status: statusFilter }),
        getSafetySummary(),
        getProjects(),
      ]);
      setEmployees(empList);
      setSummary(safety);
      setProjects(projectList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar funcionários e EPIs.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleRefresh = async (event: CustomEvent<RefresherEventDetail>) => {
    await loadData();
    event.detail.complete();
  };

  const openEmployeeModal = async (emp: FieldEmployeeWithDetails) => {
    setSelectedEmp(emp);
    setEpiName('');
    setCaNumber('');
    setDeliveredAt(todayInSaoPaulo());
    setSignatureReceived(true);
    setNotes('');
    setLoadingEpis(true);
    try {
      const list = await getEmployeeEpis(emp.id);
      setEmpEpis(list);
    } catch {
      setEmpEpis(emp.epis ?? []);
    } finally {
      setLoadingEpis(false);
    }
  };

  const handleDeliverEpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;
    setSavingEpi(true);
    try {
      const form = new FormData();
      form.set('employee_id', selectedEmp.id);
      if (selectedEmp.current_project_id) {
        form.set('project_id', selectedEmp.current_project_id);
      }
      form.set('epi_name', epiName);
      form.set('ca_number', caNumber);
      form.set('delivered_at', deliveredAt);
      form.set('status', 'entregue');
      form.set('signature_received', signatureReceived ? 'true' : 'false');
      form.set('notes', notes);

      const res = await saveEmployeeEpi(null, form);
      if (!res.success) {
        setToastMsg(res.error ?? 'Erro ao registrar entrega.');
        return;
      }

      setEpiName('');
      setCaNumber('');
      setNotes('');
      setToastMsg('Entrega de EPI registrada!');
      const updated = await getEmployeeEpis(selectedEmp.id);
      setEmpEpis(updated);
      await loadData();
    } finally {
      setSavingEpi(false);
    }
  };

  const handleChangeEpiStatus = async (epiId: string, nextStatus: EpiStatus) => {
    if (!selectedEmp) return;
    const res = await updateEpiStatus(epiId, nextStatus);
    if (!res.success) {
      setToastMsg(res.error ?? 'Não foi possível alterar o status.');
      return;
    }
    setToastMsg('Status do EPI atualizado.');
    const updated = await getEmployeeEpis(selectedEmp.id);
    setEmpEpis(updated);
    await loadData();
  };

  const handleExportEpiSheet = async () => {
    if (!selectedEmp || exportingPdf) return;
    setExportingPdf(true);
    try {
      const result = await exportEpiSheetPdf({ employee: selectedEmp, epis: empEpis, companyName });
      if (result === 'downloaded') setToastMsg('Ficha de EPI baixada em PDF.');
    } catch (err) {
      console.error('[EPI PDF]:', err);
      setToastMsg('Não foi possível gerar a ficha de EPI em PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEmp(true);
    try {
      const form = new FormData();
      form.set('full_name', empName);
      form.set('role_title', empRole);
      form.set('contract_type', empContract);
      if (empProjectId) form.set('current_project_id', empProjectId);
      form.set('aso_status', 'em_dia');
      form.set('is_active', 'true');

      const res = await saveFieldEmployee(null, form);
      if (!res.success) {
        setToastMsg(res.error ?? 'Erro ao cadastrar funcionário.');
        return;
      }

      setNewEmpOpen(false);
      setEmpName('');
      setEmpRole('');
      setToastMsg('Funcionário cadastrado!');
      await loadData();
    } finally {
      setSavingEmp(false);
    }
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <PageHeader title="EPIs e Efetivo" />

        <div className="oc-epis-search">
          <IonSearchbar
            placeholder="Buscar funcionário..."
            value={search}
            onIonInput={(e) => setSearch(String(e.detail.value ?? ''))}
          />
        </div>

        {summary && (
          <div className="oc-epis-summary">
            <StatusChip label={`Ativos: ${summary.active_employees}`} status="info" />
            <StatusChip label={`EPIs assinados: ${summary.total_epis_delivered}`} status="success" />
            {summary.aso_alerts_count > 0 && (
              <StatusChip label={`Alertas ASO: ${summary.aso_alerts_count}`} status="warning" />
            )}
            {summary.nr_alerts_count > 0 && (
              <StatusChip label={`Alertas NR: ${summary.nr_alerts_count}`} status="danger" />
            )}
          </div>
        )}

        <div aria-label="Filtrar funcionários" className="oc-epis-filters" role="group">
          <IonChip
            className="oc-epis-filter-chip"
            outline={statusFilter !== 'active'}
            color={statusFilter === 'active' ? 'primary' : 'medium'}
            onClick={() => setStatusFilter('active')}
          >
            <IonLabel>Ativos</IonLabel>
          </IonChip>
          <IonChip
            className="oc-epis-filter-chip"
            outline={statusFilter !== 'all'}
            color={statusFilter === 'all' ? 'primary' : 'medium'}
            onClick={() => setStatusFilter('all')}
          >
            <IonLabel>Todos</IonLabel>
          </IonChip>
        </div>

        {loading ? (
          <div className="oc-epis-loading">
            <SkeletonList count={3} />
          </div>
        ) : error ? (
          <ErrorState description={error} title="Não foi possível carregar funcionários e EPIs" />
        ) : employees.length === 0 ? (
          <EmptyState description="Tente ajustar a busca ou os filtros." title="Nenhum funcionário encontrado." />
        ) : (
          <div className="oc-epis-employee-list">
            {employees.map((emp) => (
              <AppCard
                className="oc-epis-employee-card"
                key={emp.id}
                meta={`${emp.role_title}${emp.project_name ? ` · ${emp.project_name}` : ''}`}
                title={emp.full_name}
                trailing={<StatusChip label={ASO_LABELS[emp.aso_status]} status={ASO_STATUS_TYPES[emp.aso_status]} />}
                onClick={() => void openEmployeeModal(emp)}
              >
                <div className="oc-epis-employee-meta">
                  <span>
                    EPIs ativos entregues: <strong>{emp.epis_count ?? 0}</strong>
                  </span>
                  <span className="oc-epis-card-hint">
                    Entregar / ver histórico <IonIcon aria-hidden="true" icon={chevronForwardOutline} />
                  </span>
                </div>
              </AppCard>
            ))}
          </div>
        )}

        {isManagerOrAdmin && (
          <IonFab vertical="bottom" horizontal="end" slot="fixed">
            <IonFabButton onClick={() => setNewEmpOpen(true)} aria-label="Novo funcionário">
              <IonIcon icon={addOutline} />
            </IonFabButton>
          </IonFab>
        )}

        {/* Modal do funcionário + Entrega rápida de EPI */}
        <IonModal isOpen={Boolean(selectedEmp)} onDidDismiss={() => setSelectedEmp(null)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{selectedEmp?.full_name ?? 'Funcionário'}</IonTitle>
              <IonButtons slot="end">
                <IonButton className="oc-link-btn" onClick={() => setSelectedEmp(null)}>
                  Fechar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          {selectedEmp && (
            <IonContent className="ion-padding">
              <IonText color="medium">
                <p className="oc-epis-employee-role">
                  {selectedEmp.role_title}
                  {selectedEmp.project_name ? ` · ${selectedEmp.project_name}` : ''}
                </p>
              </IonText>

              {isManagerOrAdmin && (
                <AppCard className="oc-epis-quick-card" title="Registrar Entrega Rápida de EPI">
                  <div className="oc-epis-quick-options">
                    {QUICK_EPIS.map((item) => (
                      <IonChip
                        key={item}
                        className="oc-epis-quick-chip"
                        outline={epiName !== item}
                        color={epiName === item ? 'primary' : 'medium'}
                        onClick={() => setEpiName(item)}
                      >
                        <IonLabel>{item}</IonLabel>
                      </IonChip>
                    ))}
                  </div>

                  <form onSubmit={handleDeliverEpi}>
                    <IonList className="oc-epis-form-fields">
                      <IonInput
                        className="oc-field"
                        fill="outline"
                        label="Equipamento (EPI)"
                        labelPlacement="stacked"
                        placeholder="Ex: Capacete com jugular"
                        value={epiName}
                        required
                        onIonInput={(e) => setEpiName(String(e.detail.value ?? ''))}
                      />

                      <IonInput
                        className="oc-field"
                        fill="outline"
                        label="Número do C.A. (opcional)"
                        labelPlacement="stacked"
                        value={caNumber}
                        onIonInput={(e) => setCaNumber(String(e.detail.value ?? ''))}
                      />

                      <IonInput
                        className="oc-field"
                        fill="outline"
                        label="Data da entrega"
                        labelPlacement="stacked"
                        type="date"
                        value={deliveredAt}
                        required
                        onIonInput={(e) => setDeliveredAt(String(e.detail.value ?? ''))}
                      />

                      <IonItem className="oc-epis-toggle-item">
                        <IonToggle
                          checked={signatureReceived}
                          onIonChange={(e) => setSignatureReceived(e.detail.checked)}
                        >
                          Assinatura recebida
                        </IonToggle>
                      </IonItem>

                      <IonTextarea
                        className="oc-field"
                        fill="outline"
                        label="Observações (opcional)"
                        labelPlacement="stacked"
                        value={notes}
                        onIonInput={(e) => setNotes(String(e.detail.value ?? ''))}
                      />
                    </IonList>

                    <div className="oc-epis-submit-row">
                      <IonButton className="oc-cta" expand="block" type="submit" disabled={savingEpi}>
                        {savingEpi ? <IonSpinner name="crescent" /> : 'Registrar Entrega'}
                      </IonButton>
                    </div>
                  </form>
                </AppCard>
              )}

              <div className="oc-epis-history-header">
                <h2 className="oc-epis-history-title">Histórico de EPIs</h2>
                <IonButton
                  className="oc-epis-export-button"
                  fill="outline"
                  size="small"
                  disabled={loadingEpis || exportingPdf}
                  onClick={() => void handleExportEpiSheet()}
                >
                  {exportingPdf ? (
                    <IonSpinner name="crescent" />
                  ) : (
                    <>
                      <IonIcon icon={documentTextOutline} slot="start" />
                      Ficha em PDF
                    </>
                  )}
                </IonButton>
              </div>
              {loadingEpis ? (
                <SkeletonList count={3} variant="row" />
              ) : empEpis.length === 0 ? (
                <EmptyState
                  description="Este histórico ainda está vazio."
                  title="Nenhum EPI registrado para este funcionário."
                />
              ) : (
                <IonList>
                  {empEpis.map((epi) => (
                    <IonItem key={epi.id}>
                      <IonLabel>
                        <h3>{epi.epi_name}</h3>
                        <p>
                          Entrega: {epi.delivered_at.split('-').reverse().join('/')}
                          {epi.ca_number ? ` · CA ${epi.ca_number}` : ''}
                          {epi.signature_received ? ' · Assinado' : ' · Sem assinatura'}
                        </p>
                      </IonLabel>
                      {isManagerOrAdmin ? (
                        <IonSelect
                          slot="end"
                          aria-label="Status do EPI"
                          className="oc-epis-history-select"
                          interface="popover"
                          value={epi.status}
                          onIonChange={(e) => void handleChangeEpiStatus(epi.id, e.detail.value as EpiStatus)}
                        >
                          {Object.entries(EPI_STATUS_LABELS).map(([k, v]) => (
                            <IonSelectOption key={k} value={k}>
                              {v}
                            </IonSelectOption>
                          ))}
                        </IonSelect>
                      ) : (
                        <span slot="end">
                          <StatusChip label={EPI_STATUS_LABELS[epi.status]} status={EPI_STATUS_TYPES[epi.status]} />
                        </span>
                      )}
                    </IonItem>
                  ))}
                </IonList>
              )}
            </IonContent>
          )}
        </IonModal>

        {/* Modal novo funcionário */}
        <IonModal isOpen={newEmpOpen} onDidDismiss={() => setNewEmpOpen(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Novo Funcionário</IonTitle>
              <IonButtons slot="end">
                <IonButton className="oc-link-btn" onClick={() => setNewEmpOpen(false)}>
                  Cancelar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleCreateEmployee}>
              <IonList className="oc-epis-form-fields">
                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Nome completo"
                  labelPlacement="stacked"
                  value={empName}
                  required
                  onIonInput={(e) => setEmpName(String(e.detail.value ?? ''))}
                />
                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="Função / Cargo"
                  labelPlacement="stacked"
                  placeholder="Ex: Pedreiro, Armador"
                  value={empRole}
                  required
                  onIonInput={(e) => setEmpRole(String(e.detail.value ?? ''))}
                />
                <IonSelect
                  className="oc-field"
                  fill="outline"
                  label="Contratação"
                  labelPlacement="stacked"
                  value={empContract}
                  onIonChange={(e) => setEmpContract(e.detail.value as EmployeeContractType)}
                >
                  <IonSelectOption value="clt">CLT</IonSelectOption>
                  <IonSelectOption value="pj">PJ</IonSelectOption>
                  <IonSelectOption value="diarista">Diarista</IonSelectOption>
                  <IonSelectOption value="terceirizado">Terceirizado</IonSelectOption>
                </IonSelect>
                <IonSelect
                  className="oc-field"
                  fill="outline"
                  label="Obra atual (opcional)"
                  labelPlacement="stacked"
                  value={empProjectId}
                  onIonChange={(e) => setEmpProjectId(e.detail.value)}
                >
                  <IonSelectOption value="">Sem obra vinculada</IonSelectOption>
                  {projects.map((p) => (
                    <IonSelectOption key={p.id} value={p.id}>
                      {p.name}
                    </IonSelectOption>
                  ))}
                </IonSelect>
              </IonList>
              <div className="oc-epis-submit-row oc-epis-new-employee-actions">
                <IonButton className="oc-cta" expand="block" type="submit" disabled={savingEmp}>
                  {savingEmp ? <IonSpinner name="crescent" /> : 'Cadastrar Funcionário'}
                </IonButton>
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

export default EpisPage;
