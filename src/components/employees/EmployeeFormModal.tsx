import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonModal,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/react';
import React, { useState } from 'react';

import {
  employeeToFormValues,
  type EmployeeFormValues,
  type EmployeeTextField,
  formValuesToFormData,
} from '@/lib/employee-form';
import { ASO_LABELS, CONTRACT_LABELS, NR_TRAININGS, type NrDueDateField } from '@/lib/employees';
import { saveFieldEmployee } from '@/services/employees';
import type { EmployeeAsoStatus, EmployeeContractType, FieldEmployeeWithDetails, Project } from '@/types/database';

export interface EmployeeFormModalProps {
  isOpen: boolean;
  /** Funcionário a editar; `null` para cadastrar um novo. */
  employee: FieldEmployeeWithDetails | null;
  projects: Project[];
  onDismiss: () => void;
  onSaved: (message: string) => void;
}

/**
 * Formulário completo do funcionário (cadastro e edição). Monte com uma `key`
 * nova a cada abertura para que os campos sejam preenchidos a partir de
 * `employee` sem precisar de efeitos.
 */
export const EmployeeFormModal: React.FC<EmployeeFormModalProps> = ({
  isOpen,
  employee,
  projects,
  onDismiss,
  onSaved,
}) => {
  const [values, setValues] = useState<EmployeeFormValues>(() => employeeToFormValues(employee));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isEditing = Boolean(employee);

  const update = <K extends keyof EmployeeFormValues>(field: K, value: EmployeeFormValues[K]) => {
    setError(null);
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const textInput = (field: EmployeeTextField) => (e: CustomEvent<{ value?: string | null }>) =>
    update(field, String(e.detail.value ?? ''));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveFieldEmployee(employee?.id ?? null, formValuesToFormData(values));
      if (!res.success) {
        setError(res.error ?? 'Não foi possível salvar o funcionário.');
        return;
      }
      onSaved(isEditing ? 'Dados do funcionário atualizados.' : 'Funcionário cadastrado!');
    } finally {
      setSaving(false);
    }
  };

  const dateField = (field: 'aso_due_date' | NrDueDateField, label: string) => (
    <IonInput
      key={field}
      className="oc-field"
      fill="outline"
      label={label}
      labelPlacement="stacked"
      type="date"
      value={values[field]}
      onIonInput={textInput(field)}
    />
  );

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onDismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{isEditing ? 'Editar Funcionário' : 'Novo Funcionário'}</IonTitle>
          <IonButtons slot="end">
            <IonButton className="oc-link-btn" onClick={onDismiss}>
              Cancelar
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <form onSubmit={handleSubmit}>
          <h3 className="oc-epis-form-section">Dados pessoais</h3>
          <IonList className="oc-epis-form-fields">
            <IonInput
              className="oc-field"
              fill="outline"
              label="Nome completo"
              labelPlacement="stacked"
              value={values.full_name}
              required
              onIonInput={textInput('full_name')}
            />
            <IonInput
              className="oc-field"
              fill="outline"
              label="CPF (opcional)"
              labelPlacement="stacked"
              inputmode="numeric"
              maxlength={14}
              placeholder="000.000.000-00"
              value={values.document_cpf}
              onIonInput={textInput('document_cpf')}
            />
            <IonInput
              className="oc-field"
              fill="outline"
              label="Telefone (opcional)"
              labelPlacement="stacked"
              type="tel"
              placeholder="(11) 99999-0000"
              value={values.phone}
              onIonInput={textInput('phone')}
            />
          </IonList>

          <h3 className="oc-epis-form-section">Contratação</h3>
          <IonList className="oc-epis-form-fields">
            <IonInput
              className="oc-field"
              fill="outline"
              label="Função / Cargo"
              labelPlacement="stacked"
              placeholder="Ex: Pedreiro, Armador"
              value={values.role_title}
              required
              onIonInput={textInput('role_title')}
            />
            <IonSelect
              className="oc-field"
              fill="outline"
              label="Contratação"
              labelPlacement="stacked"
              value={values.contract_type}
              onIonChange={(e) => update('contract_type', e.detail.value as EmployeeContractType)}
            >
              {Object.entries(CONTRACT_LABELS).map(([key, label]) => (
                <IonSelectOption key={key} value={key}>
                  {label}
                </IonSelectOption>
              ))}
            </IonSelect>
            <IonInput
              className="oc-field"
              fill="outline"
              label="Custo diário em R$ (opcional)"
              labelPlacement="stacked"
              inputmode="decimal"
              placeholder="0,00"
              value={values.daily_cost}
              onIonInput={textInput('daily_cost')}
            />
            <IonSelect
              className="oc-field"
              fill="outline"
              label="Obra atual (opcional)"
              labelPlacement="stacked"
              value={values.current_project_id}
              onIonChange={(e) => update('current_project_id', String(e.detail.value ?? ''))}
            >
              <IonSelectOption value="">Sem obra vinculada</IonSelectOption>
              {projects.map((p) => (
                <IonSelectOption key={p.id} value={p.id}>
                  {p.name}
                </IonSelectOption>
              ))}
            </IonSelect>
          </IonList>

          <h3 className="oc-epis-form-section">Saúde e treinamentos</h3>
          <IonList className="oc-epis-form-fields">
            <IonSelect
              className="oc-field"
              fill="outline"
              label="Situação do ASO"
              labelPlacement="stacked"
              value={values.aso_status}
              onIonChange={(e) => update('aso_status', e.detail.value as EmployeeAsoStatus)}
            >
              {Object.entries(ASO_LABELS).map(([key, label]) => (
                <IonSelectOption key={key} value={key}>
                  {label}
                </IonSelectOption>
              ))}
            </IonSelect>
            {dateField('aso_due_date', 'Vencimento do ASO')}
            {NR_TRAININGS.map(({ field, label }) => dateField(field, `Vencimento ${label}`))}
          </IonList>
          <IonNote className="oc-epis-form-hint">
            Deixe em branco os treinamentos que não se aplicam. Os alertas aparecem 30 dias antes do vencimento.
          </IonNote>

          {isEditing && (
            <IonItem className="oc-epis-toggle-item">
              <IonToggle checked={values.is_active} onIonChange={(e) => update('is_active', e.detail.checked)}>
                Funcionário ativo
              </IonToggle>
            </IonItem>
          )}

          {error && (
            <IonNote className="oc-epis-form-error" color="danger" role="alert">
              {error}
            </IonNote>
          )}

          <div className="oc-epis-submit-row oc-epis-new-employee-actions">
            <IonButton className="oc-cta" expand="block" type="submit" disabled={saving}>
              {saving ? <IonSpinner name="crescent" /> : isEditing ? 'Salvar Alterações' : 'Cadastrar Funcionário'}
            </IonButton>
          </div>
        </form>
      </IonContent>
    </IonModal>
  );
};
