import { IonContent, IonPage, IonSpinner } from '@ionic/react';
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { PageHeader } from '@/components/ui';
import { useAuth } from '@/contexts/auth-context';

import './AuthCallbackPage.css';

const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { processAuthUrl } = useAuth();

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(async () => {
      const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
      const result = await processAuthUrl(currentUrl);
      if (!active) return;

      if (result === 'recovery') {
        navigate('/reset-password', { replace: true });
      } else if (result === 'authenticated') {
        navigate('/tabs/obras', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    });

    return () => {
      active = false;
    };
  }, [navigate, processAuthUrl]);

  return (
    <IonPage>
      <IonContent fullscreen>
        <PageHeader title="Autenticação" />
        <div aria-live="polite" className="oc-auth-callback-loading" role="status">
          <IonSpinner aria-hidden="true" color="primary" name="crescent" />
          <span>Validando link de autenticação...</span>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default AuthCallbackPage;
