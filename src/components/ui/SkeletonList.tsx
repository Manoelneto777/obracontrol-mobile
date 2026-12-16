import { IonSkeletonText } from '@ionic/react';
import React from 'react';

export type SkeletonListVariant = 'card' | 'row' | 'summary';

export interface SkeletonListProps {
  variant?: SkeletonListVariant;
  count?: number;
}

export const SkeletonList: React.FC<SkeletonListProps> = ({ variant = 'card', count = 3 }) => (
  <div
    aria-busy="true"
    aria-label="Carregando…"
    className={`oc-skeleton-list oc-skeleton-list--${variant}`}
    role="status"
  >
    {Array.from({ length: Math.max(0, Math.floor(count)) }, (_, index) => (
      <div aria-hidden="true" className="oc-skeleton-item" key={index}>
        <IonSkeletonText animated className="oc-skeleton-line oc-skeleton-line--title" />
        {variant === 'summary' ? (
          <div className="oc-skeleton-summary-lines">
            <IonSkeletonText animated className="oc-skeleton-line oc-skeleton-line--summary" />
            <IonSkeletonText animated className="oc-skeleton-line oc-skeleton-line--summary" />
          </div>
        ) : (
          <IonSkeletonText animated className="oc-skeleton-line oc-skeleton-line--detail" />
        )}
      </div>
    ))}
  </div>
);
