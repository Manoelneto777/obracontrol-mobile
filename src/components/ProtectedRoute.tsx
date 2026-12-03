import { IonContent, IonPage, IonSpinner, IonText } from '@ionic/react';
import React from 'react';
import { Navigate } from 'react-router-dom';

import { useAuth } from '@/contexts/auth-context';
import type { UserRole } from '@/types/database';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  redirectTo?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles, redirectTo = '/login' }) => {
  const { isAuthenticated, loading, role } = useAuth();

  if (loading) {
    return (
      <IonPage>
        <IonContent className="ion-padding">
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
            }}
          >
            <IonSpinner name="crescent" />
            <IonText color="medium">Verificando sessão...</IonText>
          </div>
        </IonContent>
      </IonPage>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return <Navigate to="/tabs/obras" replace />;
  }

  return <>{children}</>;
};
