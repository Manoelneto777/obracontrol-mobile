import { IonIcon } from '@ionic/react';
import { cloudOfflineOutline } from 'ionicons/icons';
import React from 'react';

export interface OfflineBannerProps {
  visible: boolean;
  message?: string;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  visible,
  message = 'Sem conexão. Algumas informações podem estar desatualizadas.',
}) => {
  if (!visible) return null;

  return (
    <div aria-live="polite" className="oc-offline-banner" role="status">
      <IonIcon aria-hidden="true" icon={cloudOfflineOutline} />
      <span>{message}</span>
    </div>
  );
};
