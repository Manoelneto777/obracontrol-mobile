import { IonButton, IonIcon } from '@ionic/react';
import { refreshOutline } from 'ionicons/icons';
import React, { useId } from 'react';

import { StateRing } from './EmptyState';
import type { EmptyStateAction } from './EmptyState';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  action?: EmptyStateAction;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Não foi possível carregar',
  description = 'Ocorreu um problema ao buscar estas informações.',
  onRetry,
  action,
}) => {
  const titleId = useId();
  const actionLabel = onRetry ? 'Tentar novamente' : action?.label;
  const handleAction = onRetry ?? action?.onClick;

  return (
    <section aria-labelledby={titleId} className="oc-state">
      <StateRing />
      <h2 className="oc-state__title" id={titleId}>
        {title}
      </h2>
      <p className="oc-state__description">{description}</p>
      {handleAction && actionLabel ? (
        <IonButton className="oc-cta" onClick={handleAction}>
          <IonIcon aria-hidden="true" icon={refreshOutline} slot="start" />
          {actionLabel}
        </IonButton>
      ) : null}
    </section>
  );
};
