import React, { type MouseEventHandler, type ReactNode } from 'react';

interface AppCardBaseProps {
  title?: string;
  meta?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  children?: ReactNode;
  className?: string;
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
      {children ? <div className="oc-app-card__content">{children}</div> : null}
    </div>
    {trailing ? <div className="oc-app-card__trailing">{trailing}</div> : null}
  </>
);

export const AppCard: React.FC<AppCardProps> = (props) => {
  const { className = '', href, onClick } = props;
  const interactive = Boolean(href || onClick);
  const classes = ['oc-app-card', interactive ? 'oc-app-card--interactive' : '', className].filter(Boolean).join(' ');

  if (href) {
    return (
      <a className={classes} href={href}>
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
