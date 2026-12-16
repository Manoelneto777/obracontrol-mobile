import { IonIcon } from '@ionic/react';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  ellipseOutline,
  informationCircleOutline,
} from 'ionicons/icons';
import React from 'react';

export type StatusChipType = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface StatusChipProps {
  status: StatusChipType;
  label: string;
}

const statusIcons = {
  success: checkmarkCircleOutline,
  warning: alertCircleOutline,
  danger: closeCircleOutline,
  info: informationCircleOutline,
  neutral: ellipseOutline,
};

export const StatusChip: React.FC<StatusChipProps> = ({ status, label }) => (
  <span className={`oc-status-chip oc-status-chip--${status}`}>
    <IonIcon aria-hidden="true" icon={statusIcons[status]} />
    <span>{label}</span>
  </span>
);
