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
  IonToggle,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { personAddOutline, trashOutline } from 'ionicons/icons';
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
import {
  changeTeamAccess,
  getTeamAccounts,
  getTeamInvitations,
  getTeamMembers,
  inviteTeamMember,
  revokeTeamInvitation,
  type TeamInvitationSummary,
} from '@/services/team';
import type { InviteRole, TeamAccount, TeamMember, UserRole } from '@/types/database';

import './EquipePage.css';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  manager: 'Gerente',
  member: 'Colaborador',
};

const EquipePage: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [accounts, setAccounts] = useState<TeamAccount[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InviteRole>('member');
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      if (isAdmin) {
        const [memList, accList, invList] = await Promise.all([
          getTeamMembers(),
          getTeamAccounts(),
          getTeamInvitations(),
        ]);
        setError(null);
        setMembers(memList);
        setAccounts(accList);
        setInvitations(invList);
      } else {
        const memList = await getTeamMembers();
        setError(null);
        setMembers(memList);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar equipe.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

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

  const handleRoleChange = async (account: TeamAccount, newRole: UserRole) => {
    const res = await changeTeamAccess(account.id, newRole, account.is_active, account.role, account.is_active);
    if (!res.success) {
      setToastMsg(res.error ?? 'Não foi possível alterar o papel.');
      return;
    }
    setToastMsg('Acesso atualizado.');
    await loadData();
  };

  const handleActiveToggle = async (account: TeamAccount, newActive: boolean) => {
    const res = await changeTeamAccess(account.id, account.role, newActive, account.role, account.is_active);
    if (!res.success) {
      setToastMsg(res.error ?? 'Não foi possível alterar o status.');
      return;
    }
    setToastMsg(newActive ? 'Acesso reativado.' : 'Acesso desativado.');
    await loadData();
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const form = new FormData();
      form.set('email', inviteEmail);
      form.set('role', inviteRole);

      const res = await inviteTeamMember(form);
      if (!res.success) {
        setToastMsg(res.error ?? 'Não foi possível gerar o convite.');
        return;
      }

      setGeneratedToken(res.token ?? null);
      setInviteEmail('');
      setToastMsg('Convite gerado com sucesso!');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (id: string) => {
    const res = await revokeTeamInvitation(id);
    if (!res.success) {
      setToastMsg(res.error ?? 'Não foi possível cancelar o convite.');
      return;
    }
    setToastMsg('Convite cancelado.');
    await loadData();
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <PageHeader
          actions={
            <IonButtons>
              <IonBackButton defaultHref="/tabs/mais" />
            </IonButtons>
          }
          title="Equipe e Acessos"
        />

        {loading ? (
          <div className="oc-equipe-loading">
            <SkeletonList count={3} />
          </div>
        ) : error ? (
          <ErrorState description={error} title="Não foi possível carregar a equipe" />
        ) : isAdmin ? (
          <div className="oc-equipe-content oc-equipe-content--admin">
            <section aria-labelledby="oc-equipe-accounts-title" className="oc-equipe-section">
              <h2 className="oc-equipe-section-title" id="oc-equipe-accounts-title">
                Contas da Empresa ({accounts.length})
              </h2>
              {accounts.map((acc) => {
                const isSelf = acc.id === user?.id;
                return (
                  <AppCard
                    className="oc-equipe-account-card"
                    key={acc.id}
                    meta={acc.email}
                    title={acc.full_name}
                    trailing={
                      <IonToggle
                        className="oc-equipe-account-toggle"
                        checked={acc.is_active}
                        disabled={isSelf}
                        aria-label={`Ativar ou desativar ${acc.full_name}`}
                        onIonChange={(e) => void handleActiveToggle(acc, e.detail.checked)}
                      />
                    }
                  >
                    <div className="oc-equipe-role-select">
                      <IonSelect
                        aria-label={`Papel de ${acc.full_name}`}
                        className="oc-field"
                        fill="outline"
                        interface="popover"
                        value={acc.role}
                        disabled={isSelf}
                        onIonChange={(e) => void handleRoleChange(acc, e.detail.value as UserRole)}
                      >
                        <IonSelectOption value="admin">Administrador</IonSelectOption>
                        <IonSelectOption value="manager">Gerente</IonSelectOption>
                        <IonSelectOption value="member">Colaborador</IonSelectOption>
                      </IonSelect>
                    </div>
                  </AppCard>
                );
              })}
            </section>

            <section aria-labelledby="oc-equipe-invitations-title" className="oc-equipe-section">
              <h2 className="oc-equipe-section-title" id="oc-equipe-invitations-title">
                Convites ({invitations.length})
              </h2>
              {invitations.length === 0 ? (
                <EmptyState
                  description="Convites enviados pela empresa aparecerão aqui."
                  title="Nenhum convite registrado."
                />
              ) : (
                invitations.map((inv) => {
                  const statusLabel = inv.accepted_at ? 'Aceito' : inv.revoked_at ? 'Revogado' : 'Pendente';
                  const statusType: StatusChipType = inv.accepted_at
                    ? 'success'
                    : inv.revoked_at
                      ? 'neutral'
                      : 'warning';
                  return (
                    <AppCard
                      className="oc-equipe-invitation-card"
                      key={inv.id}
                      meta={`${ROLE_LABELS[inv.role]} · Expira em ${inv.expires_at.slice(0, 10).split('-').reverse().join('/')}`}
                      title={inv.email}
                      trailing={
                        <div className="oc-equipe-invitation-actions">
                          <StatusChip label={statusLabel} status={statusType} />
                          {!inv.accepted_at && !inv.revoked_at && (
                            <IonButton
                              className="oc-equipe-revoke-button"
                              fill="clear"
                              color="danger"
                              onClick={() => void handleRevoke(inv.id)}
                              aria-label="Cancelar convite"
                            >
                              <IonIcon icon={trashOutline} slot="icon-only" />
                            </IonButton>
                          )}
                        </div>
                      }
                    />
                  );
                })
              )}
            </section>
          </div>
        ) : (
          <div className="oc-equipe-content">
            <section aria-labelledby="oc-equipe-members-title" className="oc-equipe-section">
              <h2 className="oc-equipe-section-title" id="oc-equipe-members-title">
                Integrantes da Equipe ({members.length})
              </h2>
              {members.length === 0 ? (
                <EmptyState description="Os integrantes vinculados à empresa aparecerão aqui." title="Equipe vazia." />
              ) : (
                members.map((member) => (
                  <AppCard
                    className="oc-equipe-member-card"
                    key={member.id}
                    title={member.full_name}
                    trailing={<StatusChip label={ROLE_LABELS[member.role]} status="info" />}
                  />
                ))
              )}
            </section>
          </div>
        )}

        {isAdmin && (
          <IonFab vertical="bottom" horizontal="end" slot="fixed">
            <IonFabButton
              onClick={() => {
                setGeneratedToken(null);
                setInviteOpen(true);
              }}
              aria-label="Convidar integrante"
            >
              <IonIcon icon={personAddOutline} />
            </IonFabButton>
          </IonFab>
        )}

        <IonModal isOpen={inviteOpen} onDidDismiss={() => setInviteOpen(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Convidar Integrante</IonTitle>
              <IonButtons slot="end">
                <IonButton className="oc-link-btn" onClick={() => setInviteOpen(false)}>
                  Fechar
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleSendInvite}>
              <IonList className="oc-equipe-form-fields">
                <IonInput
                  className="oc-field"
                  fill="outline"
                  label="E-mail do convidado"
                  labelPlacement="stacked"
                  type="email"
                  value={inviteEmail}
                  required
                  onIonInput={(e) => setInviteEmail(String(e.detail.value ?? ''))}
                />
                <IonSelect
                  className="oc-field"
                  fill="outline"
                  label="Papel"
                  labelPlacement="stacked"
                  value={inviteRole}
                  onIonChange={(e) => setInviteRole(e.detail.value as InviteRole)}
                >
                  <IonSelectOption value="member">Colaborador</IonSelectOption>
                  <IonSelectOption value="manager">Gerente</IonSelectOption>
                </IonSelect>
              </IonList>
              <div className="oc-equipe-invite-actions">
                <IonButton className="oc-cta" expand="block" type="submit" disabled={saving}>
                  {saving ? <IonSpinner name="crescent" /> : 'Gerar Convite'}
                </IonButton>
              </div>
            </form>

            {generatedToken && (
              <AppCard
                className="oc-equipe-token-card"
                title="Token gerado"
                meta="Compartilhe este token com o convidado:"
              >
                <code className="oc-equipe-token">{generatedToken}</code>
              </AppCard>
            )}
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

export default EquipePage;
