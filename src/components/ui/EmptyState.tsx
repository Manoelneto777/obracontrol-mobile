import { IonButton } from '@ionic/react';
import React, { useId } from 'react';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

export interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: EmptyStateAction;
}

export const StateRing: React.FC = () => (
  <svg aria-hidden="true" className="oc-state-ring" viewBox="0 0 64 64">
    <circle cx="32" cy="32" fill="none" r="24" stroke="var(--border-subtle)" strokeDasharray="2 6" strokeWidth="2" />
    <circle
      cx="32"
      cy="32"
      fill="none"
      r="24"
      stroke="var(--amber)"
      strokeDasharray="34 151"
      strokeLinecap="round"
      strokeWidth="3"
      transform="rotate(-90 32 32)"
    />
  </svg>
);

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'Nada por aqui ainda',
  description = 'Novos registros aparecerão aqui.',
  action,
}) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="oc-state">
      <StateRing />
      <h2 className="oc-state__title" id={titleId}>
        {title}
      </h2>
      <p className="oc-state__description">{description}</p>
      {action ? (
        <IonButton className="oc-cta" onClick={action.onClick}>
          {action.label}
        </IonButton>
      ) : null}
    </section>
  );
};
