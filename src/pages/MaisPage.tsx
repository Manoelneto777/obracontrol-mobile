import {
  IonButton,
  IonContent,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonSegment,
  IonSegmentButton,
} from '@ionic/react';
import { cashOutline, contrastOutline, logOutOutline, peopleOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import React from 'react';

import { AppCard, PageHeader, StatusChip } from '@/components/ui';
import { useAuth } from '@/contexts/auth-context';
import { useTheme, type ThemePreference } from '@/contexts/theme-context';
import type { UserRole } from '@/types/database';

import './MaisPage.css';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  manager: 'Gerente',
  member: 'Colaborador',
};

const MaisPage: React.FC = () => {
  const { profile, role, companyName, isManagerOrAdmin, signOut } = useAuth();
  const { preference, setPreference } = useTheme();

  return (
    <IonPage>
      <IonContent fullscreen>
        <PageHeader title="Mais" />

        <div className="oc-mais-content">
          <AppCard
            className="oc-mais-profile-card"
            meta={profile?.email}
            title={profile?.full_name || 'Usuário'}
            trailing={role ? <StatusChip label={ROLE_LABELS[role]} status="info" /> : undefined}
          >
            {companyName ? (
              <>
                Empresa: <strong>{companyName}</strong>
              </>
            ) : undefined}
          </AppCard>

          <IonList className="oc-mais-list" inset>
            <IonListHeader>
              <IonLabel>Gestão</IonLabel>
            </IonListHeader>

            {isManagerOrAdmin && (
              <IonItem button routerLink="/tabs/mais/financeiro" detail>
                <IonIcon icon={cashOutline} slot="start" color="success" />
                <IonLabel>
                  <h2>Financeiro</h2>
                  <p>Despesas, orçamento e saldo por obra</p>
                </IonLabel>
              </IonItem>
            )}

            <IonItem button routerLink="/tabs/mais/equipe" detail>
              <IonIcon icon={peopleOutline} slot="start" color="primary" />
              <IonLabel>
                <h2>Equipe e Acessos</h2>
                <p>Integrantes, papéis e convites</p>
              </IonLabel>
            </IonItem>

            {isManagerOrAdmin && (
              <IonItem button routerLink="/tabs/mais/auditoria" detail>
                <IonIcon icon={shieldCheckmarkOutline} slot="start" color="primary" />
                <IonLabel>
                  <h2>Auditoria</h2>
                  <p>Histórico completo de alterações</p>
                </IonLabel>
              </IonItem>
            )}
          </IonList>

          <IonList className="oc-mais-list" inset>
            <IonListHeader>
              <IonLabel>Aparência</IonLabel>
            </IonListHeader>
            <IonItem lines="none">
              <IonIcon icon={contrastOutline} slot="start" />
              <IonLabel>Tema do aplicativo</IonLabel>
            </IonItem>
            <div className="oc-mais-segment">
              <IonSegment value={preference} onIonChange={(e) => void setPreference(e.detail.value as ThemePreference)}>
                <IonSegmentButton value="system">
                  <IonLabel>Sistema</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="light">
                  <IonLabel>Claro</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="dark">
                  <IonLabel>Escuro</IonLabel>
                </IonSegmentButton>
              </IonSegment>
            </div>
          </IonList>

          <IonButton
            className="oc-mais-signout"
            expand="block"
            color="danger"
            fill="outline"
            onClick={() => void signOut()}
          >
            <IonIcon icon={logOutOutline} slot="start" />
            Sair da conta
          </IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default MaisPage;
