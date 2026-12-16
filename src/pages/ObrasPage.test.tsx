import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import ObrasPage from '@/pages/ObrasPage';
import type { Project } from '@/types/database';

const { getProjectsMock } = vi.hoisted(() => ({
  getProjectsMock: vi.fn(),
}));

vi.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({ isManagerOrAdmin: false }),
}));

vi.mock('@/services/projects', () => ({
  createProject: vi.fn(),
  deleteProject: vi.fn(),
  getProjects: getProjectsMock,
  updateProject: vi.fn(),
}));

const sampleProjects: Project[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    company_id: '00000000-0000-0000-0000-000000000002',
    name: 'Residencial Alpha',
    budget: 500000,
    status: 'em_andamento',
    progress: 40,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    company_id: '00000000-0000-0000-0000-000000000002',
    name: 'Residencial Beta',
    budget: 250000,
    status: 'planejamento',
    progress: 0,
    created_at: '2026-01-02T00:00:00Z',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    company_id: '00000000-0000-0000-0000-000000000002',
    name: 'Residencial Gama',
    budget: 750000,
    status: 'pausado',
    progress: 55,
    created_at: '2026-01-03T00:00:00Z',
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    company_id: '00000000-0000-0000-0000-000000000002',
    name: 'Residencial Delta',
    budget: 1000000,
    status: 'concluido',
    progress: 100,
    created_at: '2026-01-04T00:00:00Z',
  },
];

describe('ObrasPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjectsMock.mockResolvedValue(sampleProjects);
  });

  test('apresenta as obras e seus estados, preservando o filtro por situação', async () => {
    render(<ObrasPage />);

    await waitFor(() => {
      expect(screen.getByText('Residencial Alpha')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Obras' })).toBeInTheDocument();
    expect(document.querySelectorAll('.oc-obras-project-card')).toHaveLength(4);
    expect(
      Array.from(document.querySelectorAll('.oc-obras-project-list .oc-status-chip')).map((chip) =>
        chip.textContent?.trim(),
      ),
    ).toEqual(['Em andamento', 'Planejamento', 'Pausado', 'Concluído']);

    fireEvent.click(screen.getAllByText('Em andamento')[0]);

    expect(screen.getByText('Residencial Alpha')).toBeInTheDocument();
    expect(screen.queryByText('Residencial Beta')).not.toBeInTheDocument();
    expect(getProjectsMock).toHaveBeenCalledTimes(1);
  });

  test('mostra o estado vazio quando não há obras', async () => {
    getProjectsMock.mockResolvedValue([]);

    render(<ObrasPage />);

    expect(await screen.findByText('Nenhuma obra encontrada.')).toBeInTheDocument();
    expect(screen.getByText('Tente ajustar a busca ou os filtros.')).toBeInTheDocument();
  });
});
