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
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  IonLabel,
} from '@ionic/react';
import { constructOutline, lockClosedOutline, mailOutline } from 'ionicons/icons';
import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';

import { useAuth } from '@/contexts/auth-context';
import { login, register } from '@/services/auth';

const LoginPage: React.FC = () => {
  const { isAuthenticated, loading: authLoading, authError, clearAuthError, refreshProfile } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [invitationToken, setInvitationToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/tabs/obras" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    clearAuthError();
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await login(email, password);
        if (!res.success) {
          setErrorMsg(res.error ?? 'Não foi possível entrar.');
          return;
        }
        await refreshProfile();
      } else {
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
          setMode('login');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = errorMsg || authError;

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

          <IonSegment
            value={mode}
            onIonChange={(e) => {
              const next = e.detail.value;
              if (next === 'login' || next === 'register') {
                setMode(next);
                setErrorMsg(null);
                setInfoMsg(null);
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

          <IonCard>
            <IonCardHeader>
              <IonCardTitle>{mode === 'login' ? 'Acessar conta' : 'Novo cadastro'}</IonCardTitle>
              <IonCardSubtitle>
                {mode === 'login'
                  ? 'Entre com seu e-mail e senha corporativos'
                  : 'Cadastre sua empresa ou informe um token de convite'}
              </IonCardSubtitle>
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

                {infoMsg && (
                  <IonText color="success">
                    <p style={{ margin: '12px 0 0', fontSize: '0.88rem' }}>{infoMsg}</p>
                  </IonText>
                )}

                <IonButton expand="block" type="submit" disabled={submitting} style={{ marginTop: '20px' }}>
                  {submitting ? <IonSpinner name="crescent" /> : mode === 'login' ? 'Entrar' : 'Concluir cadastro'}
                </IonButton>
              </form>
            </IonCardContent>
          </IonCard>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LoginPage;
