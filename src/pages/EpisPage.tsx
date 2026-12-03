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
import { addOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import React, { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { todayInSaoPaulo } from '@/lib/task-planning';
import {
  getEmployeeEpis,
  getFieldEmployees,
  getSafetySummary,
  saveEmployeeEpi,
  saveFieldEmployee,
  updateEpiStatus,
} from '@/services/employees';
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

const QUICK_EPIS = [
  'Capacete com jugular',
  'Botina de segurança',
  'Luva de proteção',
  'Óculos de proteção',
  'Protetor auricular',
  'Cinto paraquedista',
];

const EPI_STATUS_LABELS: Record<EpiStatus, string> = {
  entregue: 'Entregue',
  devolvido: 'Devolvido',
  danificado_substituido: 'Substituído',
};

const ASO_COLORS: Record<EmployeeAsoStatus, string> = {
  em_dia: 'success',
  pendente: 'warning',
  vencido: 'danger',
};

const ASO_LABELS: Record<EmployeeAsoStatus, string> = {
  em_dia: 'ASO em dia',
  pendente: 'ASO pendente',
  vencido: 'ASO vencido',
};

const EpisPage: React.FC = () => {
  const { isManagerOrAdmin } = useAuth();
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
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>EPIs e Efetivo</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSearchbar
            placeholder="Buscar funcionário..."
            value={search}
            onIonInput={(e) => setSearch(String(e.detail.value ?? ''))}
          />
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        {summary && (
          <div
            className="ion-padding-horizontal ion-padding-top"
            style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}
          >
            <IonChip color="primary" style={{ flexShrink: 0 }}>
              <IonLabel>Ativos: {summary.active_employees}</IonLabel>
            </IonChip>
            <IonChip color="success" style={{ flexShrink: 0 }}>
              <IonLabel>EPIs assinados: {summary.total_epis_delivered}</IonLabel>
            </IonChip>
            {summary.aso_alerts_count > 0 && (
              <IonChip color="warning" style={{ flexShrink: 0 }}>
                <IonLabel>Alertas ASO: {summary.aso_alerts_count}</IonLabel>
              </IonChip>
            )}
            {summary.nr_alerts_count > 0 && (
              <IonChip color="danger" style={{ flexShrink: 0 }}>
                <IonLabel>Alertas NR: {summary.nr_alerts_count}</IonLabel>
              </IonChip>
            )}
          </div>
        )}

        <div className="ion-padding-horizontal ion-padding-top" style={{ display: 'flex', gap: '8px' }}>
          <IonChip
            outline={statusFilter !== 'active'}
            color={statusFilter === 'active' ? 'primary' : 'medium'}
            onClick={() => setStatusFilter('active')}
          >
            <IonLabel>Ativos</IonLabel>
          </IonChip>
          <IonChip
            outline={statusFilter !== 'all'}
            color={statusFilter === 'all' ? 'primary' : 'medium'}
            onClick={() => setStatusFilter('all')}
          >
            <IonLabel>Todos</IonLabel>
          </IonChip>
        </div>

        {loading ? (
          <div className="ion-padding ion-text-center">
            <IonSpinner name="crescent" />
          </div>
        ) : error ? (
          <div className="ion-padding ion-text-center">
            <IonText color="danger">{error}</IonText>
          </div>
        ) : employees.length === 0 ? (
          <div className="ion-padding ion-text-center">
            <IonIcon icon={shieldCheckmarkOutline} color="medium" style={{ fontSize: '40px' }} />
            <IonText color="medium">
              <p>Nenhum funcionário encontrado.</p>
            </IonText>
          </div>
        ) : (
          employees.map((emp) => (
            <IonCard key={emp.id} button onClick={() => void openEmployeeModal(emp)}>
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
                    <IonCardTitle style={{ fontSize: '1.02rem' }}>{emp.full_name}</IonCardTitle>
                    <IonCardSubtitle>
                      {emp.role_title}
                      {emp.project_name ? ` · ${emp.project_name}` : ''}
                    </IonCardSubtitle>
                  </div>
                  <IonBadge color={ASO_COLORS[emp.aso_status]}>{ASO_LABELS[emp.aso_status]}</IonBadge>
                </div>
              </IonCardHeader>
              <IonCardContent>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                  <span>
                    EPIs ativos entregues: <strong>{emp.epis_count ?? 0}</strong>
                  </span>
                  <IonText color="primary">Tocar para entregar / ver histórico</IonText>
                </div>
              </IonCardContent>
            </IonCard>
          ))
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
                <IonButton onClick={() => setSelectedEmp(null)}>Fechar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          {selectedEmp && (
            <IonContent className="ion-padding">
              <IonText color="medium">
                <p style={{ marginTop: 0 }}>
                  {selectedEmp.role_title}
                  {selectedEmp.project_name ? ` · ${selectedEmp.project_name}` : ''}
                </p>
              </IonText>

              {isManagerOrAdmin && (
                <IonCard style={{ margin: '0 0 16px' }}>
                  <IonCardHeader>
                    <IonCardTitle style={{ fontSize: '1rem' }}>Registrar Entrega Rápida de EPI</IonCardTitle>
                  </IonCardHeader>
                  <IonCardContent>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                      {QUICK_EPIS.map((item) => (
                        <IonChip
                          key={item}
                          outline={epiName !== item}
                          color={epiName === item ? 'primary' : 'medium'}
                          onClick={() => setEpiName(item)}
                        >
                          <IonLabel>{item}</IonLabel>
                        </IonChip>
                      ))}
                    </div>

                    <form onSubmit={handleDeliverEpi}>
                      <IonList>
                        <IonItem>
                          <IonInput
                            label="Equipamento (EPI)"
                            labelPlacement="stacked"
                            placeholder="Ex: Capacete com jugular"
                            value={epiName}
                            required
                            onIonInput={(e) => setEpiName(String(e.detail.value ?? ''))}
                          />
                        </IonItem>

                        <IonItem>
                          <IonInput
                            label="Número do C.A. (opcional)"
                            labelPlacement="stacked"
                            value={caNumber}
                            onIonInput={(e) => setCaNumber(String(e.detail.value ?? ''))}
                          />
                        </IonItem>

                        <IonItem>
                          <IonInput
                            label="Data da entrega"
                            labelPlacement="stacked"
                            type="date"
                            value={deliveredAt}
                            required
                            onIonInput={(e) => setDeliveredAt(String(e.detail.value ?? ''))}
                          />
                        </IonItem>

                        <IonItem>
                          <IonToggle
                            checked={signatureReceived}
                            onIonChange={(e) => setSignatureReceived(e.detail.checked)}
                          >
                            Assinatura recebida
                          </IonToggle>
                        </IonItem>

                        <IonItem>
                          <IonTextarea
                            label="Observações (opcional)"
                            labelPlacement="stacked"
                            value={notes}
                            onIonInput={(e) => setNotes(String(e.detail.value ?? ''))}
                          />
                        </IonItem>
                      </IonList>

                      <IonButton expand="block" type="submit" disabled={savingEpi} style={{ marginTop: '12px' }}>
                        {savingEpi ? <IonSpinner name="crescent" /> : 'Registrar Entrega'}
                      </IonButton>
                    </form>
                  </IonCardContent>
                </IonCard>
              )}

              <h3 style={{ fontSize: '1rem', margin: '8px 0' }}>Histórico de EPIs</h3>
              {loadingEpis ? (
                <div className="ion-text-center ion-padding">
                  <IonSpinner name="crescent" />
                </div>
              ) : empEpis.length === 0 ? (
                <IonText color="medium">
                  <p>Nenhum EPI registrado para este funcionário.</p>
                </IonText>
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
                        <IonBadge slot="end">{EPI_STATUS_LABELS[epi.status]}</IonBadge>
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
                <IonButton onClick={() => setNewEmpOpen(false)}>Cancelar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleCreateEmployee}>
              <IonList>
                <IonItem>
                  <IonInput
                    label="Nome completo"
                    labelPlacement="stacked"
                    value={empName}
                    required
                    onIonInput={(e) => setEmpName(String(e.detail.value ?? ''))}
                  />
                </IonItem>
                <IonItem>
                  <IonInput
                    label="Função / Cargo"
                    labelPlacement="stacked"
                    placeholder="Ex: Pedreiro, Armador"
                    value={empRole}
                    required
                    onIonInput={(e) => setEmpRole(String(e.detail.value ?? ''))}
                  />
                </IonItem>
                <IonItem>
                  <IonSelect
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
                </IonItem>
                <IonItem>
                  <IonSelect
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
                </IonItem>
              </IonList>
              <IonButton expand="block" type="submit" disabled={savingEmp} style={{ marginTop: '16px' }}>
                {savingEmp ? <IonSpinner name="crescent" /> : 'Cadastrar Funcionário'}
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

export default EpisPage;
