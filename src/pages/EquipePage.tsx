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
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToast,
  IonToggle,
  IonToolbar,
  type RefresherEventDetail,
} from '@ionic/react';
import { personAddOutline, trashOutline } from 'ionicons/icons';
import React, { useCallback, useEffect, useState } from 'react';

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
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/tabs/mais" />
          </IonButtons>
          <IonTitle>Equipe e Acessos</IonTitle>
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
        ) : isAdmin ? (
          <>
            <IonList inset>
              <IonListHeader>
                <IonLabel>Contas da Empresa ({accounts.length})</IonLabel>
              </IonListHeader>
              {accounts.map((acc) => {
                const isSelf = acc.id === user?.id;
                return (
                  <IonItem key={acc.id}>
                    <IonLabel>
                      <h2>{acc.full_name}</h2>
                      <p>{acc.email}</p>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px' }}>
                        <IonSelect
                          aria-label={`Papel de ${acc.full_name}`}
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
                    </IonLabel>
                    <IonToggle
                      slot="end"
                      checked={acc.is_active}
                      disabled={isSelf}
                      aria-label={`Ativar ou desativar ${acc.full_name}`}
                      onIonChange={(e) => void handleActiveToggle(acc, e.detail.checked)}
                    />
                  </IonItem>
                );
              })}
            </IonList>

            <IonList inset>
              <IonListHeader>
                <IonLabel>Convites ({invitations.length})</IonLabel>
              </IonListHeader>
              {invitations.length === 0 ? (
                <IonItem>
                  <IonLabel color="medium">Nenhum convite registrado.</IonLabel>
                </IonItem>
              ) : (
                invitations.map((inv) => {
                  const statusLabel = inv.accepted_at ? 'Aceito' : inv.revoked_at ? 'Revogado' : 'Pendente';
                  const statusColor = inv.accepted_at ? 'success' : inv.revoked_at ? 'medium' : 'warning';
                  return (
                    <IonItem key={inv.id}>
                      <IonLabel>
                        <h3>{inv.email}</h3>
                        <p>
                          {ROLE_LABELS[inv.role]} · Expira em{' '}
                          {inv.expires_at.slice(0, 10).split('-').reverse().join('/')}
                        </p>
                      </IonLabel>
                      <IonBadge color={statusColor} slot="end">
                        {statusLabel}
                      </IonBadge>
                      {!inv.accepted_at && !inv.revoked_at && (
                        <IonButton
                          slot="end"
                          fill="clear"
                          color="danger"
                          onClick={() => void handleRevoke(inv.id)}
                          aria-label="Cancelar convite"
                        >
                          <IonIcon icon={trashOutline} slot="icon-only" />
                        </IonButton>
                      )}
                    </IonItem>
                  );
                })
              )}
            </IonList>
          </>
        ) : (
          <IonList inset>
            <IonListHeader>
              <IonLabel>Integrantes da Equipe ({members.length})</IonLabel>
            </IonListHeader>
            {members.map((m) => (
              <IonItem key={m.id}>
                <IonLabel>
                  <h2>{m.full_name}</h2>
                </IonLabel>
                <IonBadge slot="end" color="primary">
                  {ROLE_LABELS[m.role]}
                </IonBadge>
              </IonItem>
            ))}
          </IonList>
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
                <IonButton onClick={() => setInviteOpen(false)}>Fechar</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent className="ion-padding">
            <form onSubmit={handleSendInvite}>
              <IonList>
                <IonItem>
                  <IonInput
                    label="E-mail do convidado"
                    labelPlacement="stacked"
                    type="email"
                    value={inviteEmail}
                    required
                    onIonInput={(e) => setInviteEmail(String(e.detail.value ?? ''))}
                  />
                </IonItem>
                <IonItem>
                  <IonSelect
                    label="Papel"
                    labelPlacement="stacked"
                    value={inviteRole}
                    onIonChange={(e) => setInviteRole(e.detail.value as InviteRole)}
                  >
                    <IonSelectOption value="member">Colaborador</IonSelectOption>
                    <IonSelectOption value="manager">Gerente</IonSelectOption>
                  </IonSelect>
                </IonItem>
              </IonList>
              <IonButton expand="block" type="submit" disabled={saving} style={{ marginTop: '16px' }}>
                {saving ? <IonSpinner name="crescent" /> : 'Gerar Convite'}
              </IonButton>
            </form>

            {generatedToken && (
              <IonCard className="ion-margin-top">
                <IonCardHeader>
                  <IonCardTitle style={{ fontSize: '1rem' }}>Token gerado</IonCardTitle>
                  <IonCardSubtitle>Compartilhe este token com o convidado:</IonCardSubtitle>
                </IonCardHeader>
                <IonCardContent>
                  <code style={{ wordBreak: 'break-all', fontSize: '0.85rem' }}>{generatedToken}</code>
                </IonCardContent>
              </IonCard>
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
