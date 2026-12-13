import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { AuthContext, type AuthContextValue } from '@/contexts/auth-context';
import { validateRdoPhotoFile } from '@/lib/rdo';
import RdoPage from '@/pages/RdoPage';
import type { DailyWorkReportWithDetails, Project } from '@/types/database';

const {
  getDailyReportsMock,
  getDailyReportMock,
  saveDailyReportMock,
  deleteDailyReportMock,
  listDailyReportPhotosMock,
  uploadDailyReportPhotosMock,
  deleteDailyReportPhotoMock,
  getProjectsMock,
} = vi.hoisted(() => ({
  getDailyReportsMock: vi.fn(),
  getDailyReportMock: vi.fn(),
  saveDailyReportMock: vi.fn(),
  deleteDailyReportMock: vi.fn(),
  listDailyReportPhotosMock: vi.fn(),
  uploadDailyReportPhotosMock: vi.fn(),
  deleteDailyReportPhotoMock: vi.fn(),
  getProjectsMock: vi.fn(),
}));

vi.mock('@/services/rdo', () => ({
  getDailyReports: getDailyReportsMock,
  getDailyReport: getDailyReportMock,
  saveDailyReport: saveDailyReportMock,
  deleteDailyReport: deleteDailyReportMock,
  listDailyReportPhotos: listDailyReportPhotosMock,
  uploadDailyReportPhotos: uploadDailyReportPhotosMock,
  deleteDailyReportPhoto: deleteDailyReportPhotoMock,
}));

vi.mock('@/services/projects', () => ({
  getProjects: getProjectsMock,
}));

const managerAuth: AuthContextValue = {
  session: null,
  user: null,
  profile: {
    id: '00000000-0000-0000-0000-000000000001',
    company_id: '00000000-0000-0000-0000-000000000002',
    role: 'manager',
    is_active: true,
    full_name: 'Engenheiro Teste',
    email: 'eng@obracontrol.com.br',
    created_at: '2026-01-01T00:00:00Z',
  },
  role: 'manager',
  companyName: 'Construtora Teste',
  isAuthenticated: true,
  isManagerOrAdmin: true,
  isAdmin: false,
  isPasswordRecovery: false,
  loading: false,
  authError: null,
  authNotice: null,
  clearAuthError: () => undefined,
  clearAuthNotice: () => undefined,
  clearPasswordRecovery: () => undefined,
  processAuthUrl: async () => 'ignored',
  refreshProfile: async () => undefined,
  signOut: async () => undefined,
};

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
];

const sampleReport: DailyWorkReportWithDetails = {
  id: '22222222-2222-2222-2222-222222222222',
  company_id: '00000000-0000-0000-0000-000000000002',
  project_id: '11111111-1111-1111-1111-111111111111',
  report_date: '2026-12-12',
  weather_morning: 'ensolarado',
  weather_afternoon: 'nublado',
  site_condition: 'praticavel',
  workforce_count: 14,
  activities_performed: 'Concretagem dos pilares do segundo pavimento.',
  equipment_used: 'Betoneira 400L',
  occurrences_notes: 'Sem intercorrências.',
  created_by: '00000000-0000-0000-0000-000000000001',
  created_at: '2026-12-12T18:00:00Z',
  updated_at: '2026-12-12T18:00:00Z',
  project_name: 'Residencial Alpha',
  author_name: 'Engenheiro Teste',
};

describe('RdoPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjectsMock.mockResolvedValue(sampleProjects);
    getDailyReportsMock.mockResolvedValue([sampleReport]);
    getDailyReportMock.mockResolvedValue(sampleReport);
    listDailyReportPhotosMock.mockResolvedValue({ photos: [] });
    saveDailyReportMock.mockResolvedValue({ success: true, reportId: sampleReport.id });
    deleteDailyReportMock.mockResolvedValue({ success: true });
  });

  test('carrega relatórios e obras apenas uma vez na montagem (sem duplo fetch)', async () => {
    render(
      <AuthContext.Provider value={managerAuth}>
        <RdoPage />
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Concretagem dos pilares do segundo pavimento.')).toBeInTheDocument();
    });

    expect(getDailyReportsMock).toHaveBeenCalledTimes(1);
    expect(getProjectsMock).toHaveBeenCalledTimes(1);
  });

  test('abre detalhes, solicita confirmação antes de excluir e permite abrir modal de edição', async () => {
    render(
      <AuthContext.Provider value={managerAuth}>
        <RdoPage />
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Concretagem dos pilares do segundo pavimento.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Concretagem dos pilares do segundo pavimento.'));

    await waitFor(() => {
      expect(screen.getByText('Detalhes do RDO')).toBeInTheDocument();
      expect(listDailyReportPhotosMock).toHaveBeenCalledWith(sampleReport.id);
    });

    fireEvent.click(screen.getByText('Excluir RDO'));
    expect(deleteDailyReportMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Editar RDO'));
    await waitFor(() => {
      expect(screen.getByText('Salvar Alterações')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Salvar Alterações'));
    await waitFor(() => {
      expect(saveDailyReportMock).toHaveBeenCalledTimes(1);
    });
    expect(saveDailyReportMock.mock.calls[0][0]).toBe(sampleReport.id);
  });

  test('validateRdoPhotoFile rejeita arquivos não suportados e aceita JPEG válido', () => {
    const invalidFile = new File(['abc'], 'documento.pdf', { type: 'application/pdf' });
    expect(() => validateRdoPhotoFile(invalidFile)).toThrow(/Formato de imagem não suportado/);

    const validFile = new File(['fake-image-bytes'], 'obra.jpg', { type: 'image/jpeg' });
    expect(() => validateRdoPhotoFile(validFile)).not.toThrow();
  });
});
