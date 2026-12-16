import { IonButton, IonContent, IonIcon, IonInput, IonList, IonNote, IonPage, IonSpinner } from '@ionic/react';
import { alertCircleOutline, checkmarkCircleOutline, keyOutline, lockClosedOutline } from 'ionicons/icons';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppCard, ErrorState, PageHeader, SkeletonList } from '@/components/ui';
import { useAuth } from '@/contexts/auth-context';
import { isValidPassword, updatePassword } from '@/services/auth';

import './ResetPasswordPage.css';

const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { session, isAuthenticated, isPasswordRecovery, loading, clearPasswordRecovery, refreshProfile } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canReset = Boolean(session || isPasswordRecovery);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isValidPassword(newPassword)) {
      setErrorMsg('A nova senha deve conter entre 15 e 128 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('As senhas digitadas não conferem.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await updatePassword(newPassword);
      if (!res.success) {
        setErrorMsg(res.error ?? 'Não foi possível redefinir a senha.');
        return;
      }

      clearPasswordRecovery();
      await refreshProfile();
      setSuccessMsg(res.message ?? 'Senha atualizada com sucesso!');
      setTimeout(() => {
        navigate(isAuthenticated ? '/tabs/obras' : '/login', { replace: true });
      }, 1200);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <PageHeader title="Redefinir Senha" />

        <div className="oc-reset-content">
          <div className="oc-reset-intro">
            <IonIcon aria-hidden="true" className="oc-reset-key-icon" icon={keyOutline} />
            <h2>Nova senha de acesso</h2>
          </div>

          {loading ? (
            <div className="oc-reset-loading">
              <SkeletonList count={2} variant="row" />
            </div>
          ) : !canReset ? (
            <ErrorState
              action={{
                label: 'Ir para o login',
                onClick: () => navigate('/login', { replace: true }),
              }}
              description="Solicite um novo link de recuperação de senha na tela de login para continuar."
              title="Link inválido ou expirado"
            />
          ) : (
            <AppCard
              className="oc-reset-form-card"
              title="Defina sua nova senha"
              meta="Escolha uma senha forte com no mínimo 15 caracteres."
            >
              <form onSubmit={handleSubmit}>
                <IonList className="oc-reset-form-fields">
                  <div className="oc-reset-field-row">
                    <IonIcon aria-hidden="true" className="oc-reset-field-icon" icon={lockClosedOutline} />
                    <IonInput
                      aria-describedby={
                        errorMsg ? 'oc-reset-password-error oc-reset-password-note' : 'oc-reset-password-note'
                      }
                      aria-invalid={Boolean(errorMsg)}
                      className="oc-field"
                      fill="outline"
                      label="Nova senha"
                      labelPlacement="stacked"
                      type="password"
                      placeholder="Mínimo 15 caracteres"
                      value={newPassword}
                      required
                      autocomplete="new-password"
                      onIonInput={(e) => setNewPassword(String(e.detail.value ?? ''))}
                    />
                  </div>

                  <div className="oc-reset-field-row">
                    <IonIcon aria-hidden="true" className="oc-reset-field-icon" icon={lockClosedOutline} />
                    <IonInput
                      aria-describedby={errorMsg ? 'oc-reset-password-error' : undefined}
                      aria-invalid={Boolean(errorMsg)}
                      className="oc-field"
                      fill="outline"
                      label="Confirmar nova senha"
                      labelPlacement="stacked"
                      type="password"
                      placeholder="Repita a nova senha"
                      value={confirmPassword}
                      required
                      autocomplete="new-password"
                      onIonInput={(e) => setConfirmPassword(String(e.detail.value ?? ''))}
                    />
                  </div>
                </IonList>

                <IonNote className="oc-reset-password-note" id="oc-reset-password-note">
                  Por segurança, utilize entre 15 e 128 caracteres.
                </IonNote>

                {errorMsg && (
                  <div className="oc-reset-feedback oc-reset-feedback--error" id="oc-reset-password-error" role="alert">
                    <IonIcon aria-hidden="true" icon={alertCircleOutline} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div aria-live="polite" className="oc-reset-feedback oc-reset-feedback--success" role="status">
                    <IonIcon aria-hidden="true" icon={checkmarkCircleOutline} />
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="oc-reset-form-actions">
                  <IonButton className="oc-cta" expand="block" type="submit" disabled={submitting}>
                    {submitting ? <IonSpinner name="crescent" /> : 'Salvar nova senha'}
                  </IonButton>

                  <IonButton
                    className="oc-link-btn"
                    fill="clear"
                    type="button"
                    onClick={() => {
                      clearPasswordRecovery();
                      navigate('/login', { replace: true });
                    }}
                  >
                    Voltar para o login
                  </IonButton>
                </div>
              </form>
            </AppCard>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default ResetPasswordPage;
