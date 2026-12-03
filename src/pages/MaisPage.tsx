import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { cashOutline, contrastOutline, logOutOutline, peopleOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import React from 'react';

import { useAuth } from '@/contexts/auth-context';
import { useTheme, type ThemePreference } from '@/contexts/theme-context';
import type { UserRole } from '@/types/database';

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
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Mais</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <IonCard>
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
                <IonCardTitle>{profile?.full_name || 'Usuário'}</IonCardTitle>
                <IonCardSubtitle>{profile?.email}</IonCardSubtitle>
              </div>
              {role && <IonBadge color="primary">{ROLE_LABELS[role]}</IonBadge>}
            </div>
          </IonCardHeader>
          {companyName && (
            <IonCardContent style={{ paddingTop: 0 }}>
              Empresa: <strong>{companyName}</strong>
            </IonCardContent>
          )}
        </IonCard>

        <IonList inset>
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
              <IonIcon icon={shieldCheckmarkOutline} slot="start" color="warning" />
              <IonLabel>
                <h2>Auditoria</h2>
                <p>Histórico completo de alterações</p>
              </IonLabel>
            </IonItem>
          )}
        </IonList>

        <IonList inset>
          <IonListHeader>
            <IonLabel>Aparência</IonLabel>
          </IonListHeader>
          <IonItem lines="none">
            <IonIcon icon={contrastOutline} slot="start" />
            <IonLabel>Tema do aplicativo</IonLabel>
          </IonItem>
          <div className="ion-padding-horizontal ion-padding-bottom">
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

        <div className="ion-padding">
          <IonButton expand="block" color="danger" fill="outline" onClick={() => void signOut()}>
            <IonIcon icon={logOutOutline} slot="start" />
            Sair da conta
          </IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default MaisPage;
