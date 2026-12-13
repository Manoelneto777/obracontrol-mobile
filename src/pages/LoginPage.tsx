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
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { constructOutline, lockClosedOutline, mailOutline } from 'ionicons/icons';
import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';

import { useAuth } from '@/contexts/auth-context';
import { login, register, requestPasswordReset, resendSignupConfirmation } from '@/services/auth';

type LoginMode = 'login' | 'register' | 'forgot' | 'resend';

const LoginPage: React.FC = () => {
  const {
    isAuthenticated,
    isPasswordRecovery,
    loading: authLoading,
    authError,
    authNotice,
    clearAuthError,
    clearAuthNotice,
    refreshProfile,
  } = useAuth();
  const [mode, setMode] = useState<LoginMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [invitationToken, setInvitationToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResendHint, setShowResendHint] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!authLoading && isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/tabs/obras" replace />;
  }

  const switchMode = (next: LoginMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setShowResendHint(false);
    clearAuthError();
    clearAuthNotice();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setShowResendHint(false);
    clearAuthError();
    clearAuthNotice();
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await login(email, password);
        if (!res.success) {
          setErrorMsg(res.error ?? 'Não foi possível entrar.');
          setShowResendHint(Boolean(res.needsEmailConfirmation));
          return;
        }
        await refreshProfile();
      } else if (mode === 'register') {
        const res = await register({
          companyName,
          fullName,
          invitationToken,
          email,
          password,
        });
        if (!res.success) {
          setErrorMsg(res.error ?? 'Não foi possível concluir o cadastro.');
          return;
        }
        if (res.hasSession) {
          await refreshProfile();
        } else if (res.message) {
          setInfoMsg(res.message);
          setShowResendHint(true);
          setMode('login');
        }
      } else if (mode === 'forgot') {
        const res = await requestPasswordReset(email);
        if (!res.success) {
          setErrorMsg(res.error ?? 'Não foi possível enviar o link de recuperação.');
          return;
        }
        setInfoMsg(res.message ?? 'Verifique seu e-mail para redefinir a senha.');
      } else {
        const res = await resendSignupConfirmation(email);
        if (!res.success) {
          setErrorMsg(res.error ?? 'Não foi possível reenviar a confirmação.');
          return;
        }
        setInfoMsg(res.message ?? 'Link de confirmação reenviado.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickResend = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setResending(true);
    try {
      const res = await resendSignupConfirmation(email);
      if (!res.success) {
        setErrorMsg(res.error ?? 'Não foi possível reenviar a confirmação.');
        return;
      }
      setInfoMsg(res.message ?? 'Link de confirmação reenviado.');
      setShowResendHint(false);
    } finally {
      setResending(false);
    }
  };

  const displayedError = errorMsg || authError;
  const displayedInfo = infoMsg || authNotice;

  const cardTitle =
    mode === 'login'
      ? 'Acessar conta'
      : mode === 'register'
        ? 'Novo cadastro'
        : mode === 'forgot'
          ? 'Recuperar senha'
          : 'Reenviar confirmação';

  const cardSubtitle =
    mode === 'login'
      ? 'Entre com seu e-mail e senha corporativos'
      : mode === 'register'
        ? 'Cadastre sua empresa ou informe um token de convite'
        : mode === 'forgot'
          ? 'Enviaremos um link de redefinição para seu e-mail'
          : 'Reenvie o link de confirmação do seu cadastro';

  const submitLabel =
    mode === 'login'
      ? 'Entrar'
      : mode === 'register'
        ? 'Concluir cadastro'
        : mode === 'forgot'
          ? 'Enviar link de recuperação'
          : 'Reenviar e-mail de confirmação';

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>ObraControl</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <div
          style={{
            maxWidth: '440px',
            margin: '24px auto',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <IonIcon icon={constructOutline} color="primary" style={{ fontSize: '48px' }} />
            <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem', fontWeight: 700 }}>ObraControl Mobile</h1>
            <IonText color="medium">
              <p style={{ margin: 0, fontSize: '0.9rem' }}>Gestão de obras, RDO, EPIs e tarefas direto no canteiro</p>
            </IonText>
          </div>

          {(mode === 'login' || mode === 'register') && (
            <IonSegment
              value={mode}
              onIonChange={(e) => {
                const next = e.detail.value;
                if (next === 'login' || next === 'register') {
                  switchMode(next);
                }
              }}
              style={{ marginBottom: '16px' }}
            >
              <IonSegmentButton value="login">
                <IonLabel>Entrar</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="register">
                <IonLabel>Criar Conta</IonLabel>
              </IonSegmentButton>
            </IonSegment>
          )}

          <IonCard>
            <IonCardHeader>
              <IonCardTitle>{cardTitle}</IonCardTitle>
              <IonCardSubtitle>{cardSubtitle}</IonCardSubtitle>
            </IonCardHeader>

            <IonCardContent>
              <form onSubmit={handleSubmit}>
                <IonList lines="full">
                  {mode === 'register' && (
                    <>
                      <IonItem>
                        <IonInput
                          label="Nome completo"
                          labelPlacement="stacked"
                          placeholder="Seu nome"
                          value={fullName}
                          required
                          onIonInput={(e) => setFullName(String(e.detail.value ?? ''))}
                        />
                      </IonItem>

                      <IonItem>
                        <IonInput
                          label="Token de convite (opcional)"
                          labelPlacement="stacked"
                          placeholder="64 caracteres hexadecimais"
                          value={invitationToken}
                          onIonInput={(e) => setInvitationToken(String(e.detail.value ?? ''))}
                        />
                      </IonItem>

                      {!invitationToken.trim() && (
                        <IonItem>
                          <IonInput
                            label="Nome da empresa"
                            labelPlacement="stacked"
                            placeholder="Construtora Exemplo Ltda"
                            value={companyName}
                            required
                            onIonInput={(e) => setCompanyName(String(e.detail.value ?? ''))}
                          />
                        </IonItem>
                      )}
                    </>
                  )}

                  <IonItem>
                    <IonIcon icon={mailOutline} slot="start" color="medium" />
                    <IonInput
                      label="E-mail"
                      labelPlacement="stacked"
                      type="email"
                      placeholder="voce@empresa.com.br"
                      value={email}
                      required
                      autocomplete="email"
                      onIonInput={(e) => setEmail(String(e.detail.value ?? ''))}
                    />
                  </IonItem>

                  {(mode === 'login' || mode === 'register') && (
                    <IonItem>
                      <IonIcon icon={lockClosedOutline} slot="start" color="medium" />
                      <IonInput
                        label="Senha"
                        labelPlacement="stacked"
                        type="password"
                        placeholder={mode === 'register' ? 'Mínimo 15 caracteres' : 'Sua senha'}
                        value={password}
                        required
                        autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
                        onIonInput={(e) => setPassword(String(e.detail.value ?? ''))}
                      />
                    </IonItem>
                  )}
                </IonList>

                {mode === 'register' && (
                  <IonNote className="ion-padding-top" style={{ display: 'block', fontSize: '0.8rem' }}>
                    Por segurança, a senha deve conter entre 15 e 128 caracteres.
                  </IonNote>
                )}

                {displayedError && (
                  <IonText color="danger">
                    <p style={{ margin: '12px 0 0', fontSize: '0.88rem' }}>{displayedError}</p>
                  </IonText>
                )}

                {displayedInfo && (
                  <IonText color="success">
                    <p style={{ margin: '12px 0 0', fontSize: '0.88rem' }}>{displayedInfo}</p>
                  </IonText>
                )}

                {showResendHint && mode === 'login' && (
                  <IonButton
                    expand="block"
                    fill="outline"
                    color="secondary"
                    type="button"
                    disabled={resending || !email.trim()}
                    onClick={() => void handleQuickResend()}
                    style={{ marginTop: '12px' }}
                  >
                    {resending ? <IonSpinner name="crescent" /> : 'Reenviar e-mail de confirmação'}
                  </IonButton>
                )}

                <IonButton expand="block" type="submit" disabled={submitting} style={{ marginTop: '20px' }}>
                  {submitting ? <IonSpinner name="crescent" /> : submitLabel}
                </IonButton>

                {mode === 'login' && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      marginTop: '10px',
                      gap: '2px',
                    }}
                  >
                    <IonButton fill="clear" size="small" type="button" onClick={() => switchMode('forgot')}>
                      Esqueci minha senha
                    </IonButton>
                    <IonButton
                      fill="clear"
                      size="small"
                      color="medium"
                      type="button"
                      onClick={() => switchMode('resend')}
                    >
                      Reenviar confirmação de e-mail
                    </IonButton>
                  </div>
                )}

                {(mode === 'forgot' || mode === 'resend') && (
                  <div style={{ textAlign: 'center', marginTop: '10px' }}>
                    <IonButton fill="clear" size="small" type="button" onClick={() => switchMode('login')}>
                      Voltar para o login
                    </IonButton>
                  </div>
                )}
              </form>
            </IonCardContent>
          </IonCard>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LoginPage;
