import React from 'react';

import { AppCard, StatusChip, type StatusChipType } from '@/components/ui';
import {
  ASO_LABELS,
  CONTRACT_LABELS,
  describeDueDate,
  type DueDateState,
  dueDateState,
  effectiveAsoStatus,
  NR_TRAININGS,
} from '@/lib/employees';
import type { EmployeeAsoStatus, FieldEmployeeWithDetails } from '@/types/database';

const DUE_STATE_CHIPS: Record<DueDateState, StatusChipType> = {
  ok: 'success',
  expiring: 'warning',
  expired: 'danger',
  missing: 'neutral',
};

const ASO_STATUS_CHIPS: Record<EmployeeAsoStatus, StatusChipType> = {
  em_dia: 'success',
  pendente: 'warning',
  vencido: 'danger',
};

function formatDateBr(isoDate: string | null): string | null {
  return isoDate ? isoDate.split('-').reverse().join('/') : null;
}

function formatCpf(cpf: string | null): string | null {
  const digits = (cpf ?? '').replace(/\D/g, '');
  if (digits.length !== 11) return null;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

interface RowProps {
  label: string;
  date: string | null;
  chip: React.ReactNode;
}

const ComplianceRow: React.FC<RowProps> = ({ label, date, chip }) => (
  <div className="oc-epis-compliance-row">
    <div>
      <span className="oc-epis-compliance-label">{label}</span>
      {date && <span className="oc-epis-compliance-date">Vence em {date}</span>}
    </div>
    {chip}
  </div>
);

export interface EmployeeComplianceCardProps {
  employee: FieldEmployeeWithDetails;
  today: string;
}

/** Resumo de documentos, ASO e treinamentos NR do funcionário, com alertas de vencimento. */
export const EmployeeComplianceCard: React.FC<EmployeeComplianceCardProps> = ({ employee, today }) => {
  const asoStatus = effectiveAsoStatus(employee, today);
  const asoDueState = dueDateState(employee.aso_due_date, today);
  const asoChipType = asoStatus === 'em_dia' && asoDueState === 'expiring' ? 'warning' : ASO_STATUS_CHIPS[asoStatus];
  const asoChipLabel =
    asoStatus === 'em_dia' && asoDueState === 'expiring'
      ? describeDueDate(employee.aso_due_date, today)
      : ASO_LABELS[asoStatus];

  const details = [
    CONTRACT_LABELS[employee.contract_type],
    formatCpf(employee.document_cpf) && `CPF ${formatCpf(employee.document_cpf)}`,
    employee.phone && `Tel. ${employee.phone}`,
    !employee.is_active && 'Inativo',
  ].filter(Boolean);

  return (
    <AppCard className="oc-epis-compliance-card" title="Saúde e treinamentos" meta={details.join(' · ')}>
      <div className="oc-epis-compliance-list">
        <ComplianceRow
          label="ASO"
          date={formatDateBr(employee.aso_due_date)}
          chip={<StatusChip label={asoChipLabel} status={asoChipType} />}
        />
        {NR_TRAININGS.map(({ field, label }) => {
          const dueDate = employee[field];
          return (
            <ComplianceRow
              key={field}
              label={label}
              date={formatDateBr(dueDate)}
              chip={
                <StatusChip
                  label={describeDueDate(dueDate, today)}
                  status={DUE_STATE_CHIPS[dueDateState(dueDate, today)]}
                />
              }
            />
          );
        })}
      </div>
    </AppCard>
  );
};
