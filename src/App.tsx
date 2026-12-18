import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import React, { Suspense, useEffect } from 'react';
import { Navigate, Route, useLocation, useNavigate } from 'react-router-dom';

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { OfflineBanner } from '@/components/ui';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/auth-context';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { TabsLayout } from '@/layouts/TabsLayout';
import AuthCallbackPage from '@/pages/AuthCallbackPage';
import LoginPage from '@/pages/LoginPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Ionic Dark Mode controlled via .ion-palette-dark on <html> */
import '@ionic/react/css/palettes/dark.class.css';

/* Theme variables */
import './theme/tokens.css';
import './theme/variables.css';
import './theme/components.css';

const DesignSystemShowcase = import.meta.env.DEV ? React.lazy(() => import('@/pages/DesignSystemShowcase')) : null;

/*
 * Rotas só de desenvolvimento ficam numa lista (vazia em produção) em vez de
 * `cond ? <Route/> : null`: o IonRouterOutlet lê `child.type` de cada filho e
 * quebra com filhos `null`, deixando a tela em branco no build de produção.
 */
const devOnlyRoutes: React.ReactElement[] = DesignSystemShowcase
  ? [
      <Route
        key="design-system"
        path="/design-system"
        element={
          <Suspense fallback={null}>
            <DesignSystemShowcase />
          </Suspense>
        }
      />,
    ]
  : [];

setupIonicReact();

const RecoveryRouteWatcher: React.FC = () => {
  const { isPasswordRecovery } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isPasswordRecovery && location.pathname !== '/reset-password') {
      navigate('/reset-password', { replace: true });
    }
  }, [isPasswordRecovery, location.pathname, navigate]);

  return null;
};

const ConnectionStatus: React.FC = () => {
  const online = useOnlineStatus();
  return (
    <div className="oc-connection-status">
      <OfflineBanner visible={!online} />
    </div>
  );
};

const App: React.FC = () => (
  <ThemeProvider>
    <AuthProvider>
      <IonApp>
        <IonReactRouter>
          <RecoveryRouteWatcher />
          <ConnectionStatus />
          <IonRouterOutlet>
            {devOnlyRoutes}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/tabs/*"
              element={
                <ProtectedRoute>
                  <TabsLayout />
                </ProtectedRoute>
              }
            />
            <Route path="/" element={<Navigate to="/tabs/obras" replace />} />
            <Route path="*" element={<Navigate to="/tabs/obras" replace />} />
          </IonRouterOutlet>
        </IonReactRouter>
      </IonApp>
    </AuthProvider>
  </ThemeProvider>
);

export default App;
