import { IonButton, IonContent, IonIcon, IonInput, IonModal, IonPage } from '@ionic/react';
import { moonOutline, sunnyOutline } from 'ionicons/icons';
import React, { useState } from 'react';

import { AppCard, EmptyState, ErrorState, OfflineBanner, PageHeader, SkeletonList, StatusChip } from '@/components/ui';
import { useTheme } from '@/contexts/theme-context';

import './DesignSystemShowcase.css';

const colorTokens = [
  { name: 'Superfície', className: 'oc-showcase-swatch--surface' },
  { name: 'Superfície elevada', className: 'oc-showcase-swatch--raised' },
  { name: 'Texto', className: 'oc-showcase-swatch--text' },
  { name: 'Texto suave', className: 'oc-showcase-swatch--text-soft' },
  { name: 'Ação', className: 'oc-showcase-swatch--action' },
  { name: 'Ultramarine', className: 'oc-showcase-swatch--ultramarine' },
  { name: 'Âmbar', className: 'oc-showcase-swatch--amber' },
  { name: 'Erro', className: 'oc-showcase-swatch--danger' },
  { name: 'Sucesso', className: 'oc-showcase-swatch--success' },
];

export const DesignSystemShowcase: React.FC = () => {
  const { isDark, toggleDark } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [offlineVisible, setOfflineVisible] = useState(true);

  return (
    <IonPage>
      <IonContent fullscreen>
        <PageHeader
          actions={
            <IonButton
              aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
              className="oc-showcase-theme-toggle"
              fill="clear"
              onClick={() => void toggleDark()}
            >
              <IonIcon aria-hidden="true" icon={isDark ? sunnyOutline : moonOutline} slot="icon-only" />
            </IonButton>
          }
          subtitle="Fundação visual e componentes reutilizáveis"
          title="Design system"
        />

        <main className="oc-showcase">
          <section aria-labelledby="oc-showcase-colors" className="oc-showcase-section">
            <h2 id="oc-showcase-colors">Cores semânticas</h2>
            <div className="oc-showcase-swatches">
              {colorTokens.map(({ name, className }) => (
                <div className="oc-showcase-swatch-card" key={name}>
                  <span aria-hidden="true" className={`oc-showcase-swatch ${className}`} />
                  <span>{name}</span>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="oc-showcase-type" className="oc-showcase-section">
            <h2 id="oc-showcase-type">Tipografia</h2>
            <h3 className="oc-showcase-display-sample">Título em Bricolage Grotesque</h3>
            <p className="oc-showcase-body-sample">
              Texto de leitura em DM Sans, com tamanho confortável e boa legibilidade.
            </p>
            <p className="num oc-showcase-number">R$ 12.345,67</p>
          </section>

          <section aria-labelledby="oc-showcase-shape" className="oc-showcase-section">
            <h2 id="oc-showcase-shape">Raios e sombras</h2>
            <div className="oc-showcase-shape-grid">
              <div className="oc-showcase-shape oc-showcase-shape--chip">Raio 10</div>
              <div className="oc-showcase-shape oc-showcase-shape--field">Raio 14</div>
              <div className="oc-showcase-shape oc-showcase-shape--card">Raio 16</div>
              <div className="oc-showcase-shape oc-showcase-shape--sheet">Raio 28</div>
              <div className="oc-showcase-shadow oc-showcase-shadow--card">Sombra de card</div>
              <div className="oc-showcase-shadow oc-showcase-shadow--cta">Sombra de CTA</div>
            </div>
          </section>

          <section aria-labelledby="oc-showcase-cards" className="oc-showcase-section" id="cards">
            <h2 id="oc-showcase-cards">Cartões</h2>
            <div className="oc-showcase-stack">
              <AppCard
                leading={
                  <span aria-hidden="true" className="oc-showcase-leading-mark">
                    O
                  </span>
                }
                meta="Obra ativa · Atualizada hoje"
                title="Reforma do bloco principal"
                trailing={<StatusChip label="Em andamento" status="info" />}
              />
              <AppCard onClick={() => undefined} meta="Alvo interativo por teclado e toque" title="Cartão interativo" />
              <AppCard href="#cards" title="Cartão com link">
                Abre um destino de demonstração.
              </AppCard>
            </div>
          </section>

          <section aria-labelledby="oc-showcase-status" className="oc-showcase-section">
            <h2 id="oc-showcase-status">Status</h2>
            <div className="oc-showcase-chip-list">
              <StatusChip label="Concluído" status="success" />
              <StatusChip label="Atenção" status="warning" />
              <StatusChip label="Com erro" status="danger" />
              <StatusChip label="Informação" status="info" />
              <StatusChip label="Neutro" status="neutral" />
            </div>
          </section>

          <section aria-labelledby="oc-showcase-loading" className="oc-showcase-section">
            <h2 id="oc-showcase-loading">Carregamento</h2>
            <div className="oc-showcase-skeleton-grid">
              <SkeletonList count={2} variant="card" />
              <SkeletonList count={2} variant="row" />
              <SkeletonList count={1} variant="summary" />
            </div>
          </section>

          <section aria-labelledby="oc-showcase-states" className="oc-showcase-section">
            <h2 id="oc-showcase-states">Estados vazio e erro</h2>
            <div className="oc-showcase-state-grid">
              <EmptyState
                action={{ label: 'Registrar RDO', onClick: () => undefined }}
                description="Registre o primeiro do dia."
                title="Nenhum RDO por aqui ainda"
              />
              <ErrorState description="Confira sua conexão e tente carregar novamente." onRetry={() => undefined} />
            </div>
          </section>

          <section aria-labelledby="oc-showcase-form" className="oc-showcase-section">
            <h2 id="oc-showcase-form">Formulário e ações</h2>
            <form className="oc-showcase-form" onSubmit={(event) => event.preventDefault()}>
              <IonInput
                autocomplete="email"
                className="oc-field"
                enterkeyhint="next"
                fill="outline"
                inputmode="email"
                label="E-mail de exemplo"
                labelPlacement="stacked"
                placeholder="voce@empresa.com.br"
                type="email"
              />
              <div className="oc-showcase-actions">
                <IonButton className="oc-cta" expand="block" type="submit">
                  Salvar alterações
                </IonButton>
                <IonButton className="oc-link-btn" fill="clear" type="button">
                  Ação secundária
                </IonButton>
              </div>
              <div className="oc-divider">ou continue com</div>
            </form>
            <div className="oc-showcase-actions">
              <IonButton className="oc-link-btn" fill="clear" onClick={() => setSheetOpen(true)}>
                Abrir modal em folha
              </IonButton>
              <IonButton className="oc-link-btn" fill="clear" onClick={() => setOfflineVisible((visible) => !visible)}>
                Alternar aviso offline
              </IonButton>
            </div>
            <OfflineBanner message="Sem conexão. Os dados podem estar desatualizados." visible={offlineVisible} />
          </section>
        </main>

        <IonModal
          breakpoints={[0, 0.5, 0.85]}
          handle={false}
          initialBreakpoint={0.5}
          isOpen={sheetOpen}
          onDidDismiss={() => setSheetOpen(false)}
        >
          <div className="oc-showcase-sheet">
            <span aria-hidden="true" className="oc-showcase-sheet__handle" />
            <h2>Modal em folha</h2>
            <p>Superfície elevada com cantos superiores arredondados.</p>
            <IonButton className="oc-cta" onClick={() => setSheetOpen(false)}>
              Fechar
            </IonButton>
          </div>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default DesignSystemShowcase;
