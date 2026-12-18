import { useIonRouter } from '@ionic/react';
import React, { type MouseEvent, type MouseEventHandler, type ReactNode } from 'react';

interface AppCardBaseProps {
  title?: string;
  meta?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** 'top' coloca o trailing (ex.: chip de status) acima do título, liberando largura para o texto. */
  trailingPlacement?: 'side' | 'top';
}

export type AppCardProps = AppCardBaseProps &
  (
    | { href: string; onClick?: never }
    | { onClick: MouseEventHandler<HTMLButtonElement>; href?: never }
    | { href?: never; onClick?: never }
  );

const AppCardContent: React.FC<AppCardBaseProps> = ({ title, meta, leading, trailing, children }) => (
  <>
    {leading ? <div className="oc-app-card__leading">{leading}</div> : null}
    <div className="oc-app-card__body">
      {title ? <div className="oc-app-card__title">{title}</div> : null}
      {meta ? <div className="oc-app-card__meta">{meta}</div> : null}
    </div>
    {trailing ? <div className="oc-app-card__trailing">{trailing}</div> : null}
    {children ? <div className="oc-app-card__content">{children}</div> : null}
  </>
);

export const AppCard: React.FC<AppCardProps> = (props) => {
  const { className = '', href, onClick, trailingPlacement = 'side' } = props;
  const router = useIonRouter();
  const interactive = Boolean(href || onClick);
  const classes = [
    'oc-app-card',
    interactive ? 'oc-app-card--interactive' : '',
    trailingPlacement === 'top' ? 'oc-app-card--trailing-top' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (href) {
    // Rotas internas navegam pelo roteador do Ionic, sem recarregar a página.
    const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
      if (!href.startsWith('/') || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      router.push(href);
    };

    return (
      <a className={classes} href={href} onClick={handleLinkClick}>
        <AppCardContent {...props} />
      </a>
    );
  }

  if (onClick) {
    return (
      <button className={classes} onClick={onClick} type="button">
        <AppCardContent {...props} />
      </button>
    );
  }

  return (
    <div className={classes}>
      <AppCardContent {...props} />
    </div>
  );
};
