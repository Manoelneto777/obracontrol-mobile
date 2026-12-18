import { IonIcon } from '@ionic/react';
import { arrowBackOutline } from 'ionicons/icons';
import React, { type ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, actions, onBack, backLabel = 'Voltar' }) => (
  <header className="oc-page-header">
    <div className="oc-page-header__hero">
      <div className="oc-page-header__top">
        {onBack ? (
          <button aria-label={backLabel} className="oc-page-header__back" onClick={onBack} type="button">
            <IonIcon aria-hidden="true" icon={arrowBackOutline} />
          </button>
        ) : null}
        <span aria-hidden="true" className="oc-brand-mark">
          <img alt="" className="oc-brand-mark__img" height={24} src="/favicon.png" width={24} />
        </span>
        <h1 className="oc-page-header__title">{title}</h1>
        {actions ? <div className="oc-page-header__actions">{actions}</div> : null}
      </div>
      {subtitle ? <p className="oc-page-header__subtitle">{subtitle}</p> : null}
    </div>
  </header>
);
