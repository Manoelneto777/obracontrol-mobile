import { IonIcon, IonLabel, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs } from '@ionic/react';
import {
  businessOutline,
  checkboxOutline,
  documentTextOutline,
  menuOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import React from 'react';
import { Navigate, Route } from 'react-router-dom';

import { ProtectedRoute } from '@/components/ProtectedRoute';
import AuditoriaPage from '@/pages/AuditoriaPage';
import EpisPage from '@/pages/EpisPage';
import EquipePage from '@/pages/EquipePage';
import FinanceiroPage from '@/pages/FinanceiroPage';
import MaisPage from '@/pages/MaisPage';
import ObrasPage from '@/pages/ObrasPage';
import RdoPage from '@/pages/RdoPage';
import TarefasPage from '@/pages/TarefasPage';

export const TabsLayout: React.FC = () => {
  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route path="/tabs/obras" element={<ObrasPage />} />
        <Route path="/tabs/rdo" element={<RdoPage />} />
        <Route path="/tabs/epis" element={<EpisPage />} />
        <Route path="/tabs/tarefas" element={<TarefasPage />} />
        <Route path="/tabs/mais" element={<MaisPage />} />
        <Route
          path="/tabs/mais/financeiro"
          element={
            <ProtectedRoute allowedRoles={['admin', 'manager']}>
              <FinanceiroPage />
            </ProtectedRoute>
          }
        />
        <Route path="/tabs/mais/equipe" element={<EquipePage />} />
        <Route
          path="/tabs/mais/auditoria"
          element={
            <ProtectedRoute allowedRoles={['admin', 'manager']}>
              <AuditoriaPage />
            </ProtectedRoute>
          }
        />
        <Route path="/tabs" element={<Navigate to="/tabs/obras" replace />} />
        <Route path="*" element={<Navigate to="/tabs/obras" replace />} />
      </IonRouterOutlet>

      <IonTabBar slot="bottom">
        <IonTabButton tab="obras" href="/tabs/obras">
          <IonIcon aria-hidden="true" icon={businessOutline} />
          <IonLabel>Obras</IonLabel>
        </IonTabButton>
        <IonTabButton tab="rdo" href="/tabs/rdo">
          <IonIcon aria-hidden="true" icon={documentTextOutline} />
          <IonLabel>RDO</IonLabel>
        </IonTabButton>
        <IonTabButton tab="epis" href="/tabs/epis">
          <IonIcon aria-hidden="true" icon={shieldCheckmarkOutline} />
          <IonLabel>EPIs</IonLabel>
        </IonTabButton>
        <IonTabButton tab="tarefas" href="/tabs/tarefas">
          <IonIcon aria-hidden="true" icon={checkboxOutline} />
          <IonLabel>Tarefas</IonLabel>
        </IonTabButton>
        <IonTabButton tab="mais" href="/tabs/mais">
          <IonIcon aria-hidden="true" icon={menuOutline} />
          <IonLabel>Mais</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
};
