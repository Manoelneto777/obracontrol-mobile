import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonList,
  IonNote,
  IonPage,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { keyOutline, lockClosedOutline } from 'ionicons/icons';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/contexts/auth-context';
import { isValidPassword, updatePassword } from '@/services/auth';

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
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Redefinir Senha</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <div style={{ maxWidth: '440px', margin: '24px auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <IonIcon icon={keyOutline} color="primary" style={{ fontSize: '48px' }} />
            <h1 style={{ margin: '8px 0 4px', fontSize: '1.4rem', fontWeight: 700 }}>Nova senha de acesso</h1>
          </div>

          {loading ? (
            <div className="ion-padding ion-text-center">
              <IonSpinner name="crescent" />
            </div>
          ) : !canReset ? (
            <IonCard>
              <IonCardHeader>
                <IonCardTitle>Link inválido ou expirado</IonCardTitle>
                <IonCardSubtitle>
                  Solicite um novo link de recuperação de senha na tela de login para continuar.
                </IonCardSubtitle>
              </IonCardHeader>
              <IonCardContent>
                <IonButton expand="block" onClick={() => navigate('/login', { replace: true })}>
                  Ir para o login
                </IonButton>
              </IonCardContent>
            </IonCard>
          ) : (
            <IonCard>
              <IonCardHeader>
                <IonCardTitle>Defina sua nova senha</IonCardTitle>
                <IonCardSubtitle>Escolha uma senha forte com no mínimo 15 caracteres.</IonCardSubtitle>
              </IonCardHeader>
              <IonCardContent>
                <form onSubmit={handleSubmit}>
                  <IonList lines="full">
                    <IonItem>
                      <IonIcon icon={lockClosedOutline} slot="start" color="medium" />
                      <IonInput
                        label="Nova senha"
                        labelPlacement="stacked"
                        type="password"
                        placeholder="Mínimo 15 caracteres"
                        value={newPassword}
                        required
                        autocomplete="new-password"
                        onIonInput={(e) => setNewPassword(String(e.detail.value ?? ''))}
                      />
                    </IonItem>

                    <IonItem>
                      <IonIcon icon={lockClosedOutline} slot="start" color="medium" />
                      <IonInput
                        label="Confirmar nova senha"
                        labelPlacement="stacked"
                        type="password"
                        placeholder="Repita a nova senha"
                        value={confirmPassword}
                        required
                        autocomplete="new-password"
                        onIonInput={(e) => setConfirmPassword(String(e.detail.value ?? ''))}
                      />
                    </IonItem>
                  </IonList>

                  <IonNote className="ion-padding-top" style={{ display: 'block', fontSize: '0.8rem' }}>
                    Por segurança, utilize entre 15 e 128 caracteres.
                  </IonNote>

                  {errorMsg && (
                    <IonText color="danger">
                      <p style={{ margin: '12px 0 0', fontSize: '0.88rem' }}>{errorMsg}</p>
                    </IonText>
                  )}

                  {successMsg && (
                    <IonText color="success">
                      <p style={{ margin: '12px 0 0', fontSize: '0.88rem' }}>{successMsg}</p>
                    </IonText>
                  )}

                  <IonButton expand="block" type="submit" disabled={submitting} style={{ marginTop: '20px' }}>
                    {submitting ? <IonSpinner name="crescent" /> : 'Salvar nova senha'}
                  </IonButton>

                  <div style={{ textAlign: 'center', marginTop: '10px' }}>
                    <IonButton
                      fill="clear"
                      size="small"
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
              </IonCardContent>
            </IonCard>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default ResetPasswordPage;
