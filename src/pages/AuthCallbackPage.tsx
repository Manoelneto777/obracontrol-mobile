import { IonContent, IonPage, IonSpinner, IonText } from '@ionic/react';
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/contexts/auth-context';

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
          <IonText color="medium">Validando link de autenticação...</IonText>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default AuthCallbackPage;
