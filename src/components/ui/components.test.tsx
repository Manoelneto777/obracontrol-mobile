import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AppCard, ErrorState, OfflineBanner } from './index';

describe('componentes base do design system', () => {
  it('renderiza AppCard interativo como botão e encaminha o clique', () => {
    const onClick = vi.fn();
    render(<AppCard onClick={onClick} title="Abrir detalhes" />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir detalhes' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('expõe OfflineBanner como status acessível e não renderiza quando oculto', () => {
    const { rerender } = render(<OfflineBanner message="Sem conexão" visible={false} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    rerender(<OfflineBanner message="Sem conexão" visible />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('Sem conexão')).toBeInTheDocument();
  });

  it('oferece uma ação localizada para tentar novamente em ErrorState', () => {
    const onRetry = vi.fn();
    const { container } = render(<ErrorState onRetry={onRetry} />);
    const retryButton = container.querySelector('ion-button');

    if (!retryButton) throw new Error('O botão de repetição não foi renderizado.');

    expect(retryButton).toHaveTextContent('Tentar novamente');
    fireEvent.click(retryButton);

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
