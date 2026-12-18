import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { AuthContext, type AuthContextValue } from '@/contexts/auth-context';
import EpisPage from '@/pages/EpisPage';
import type { FieldEmployeeWithDetails, Project } from '@/types/database';

const {
  getFieldEmployeesMock,
  getSafetySummaryMock,
  getEmployeeEpisMock,
  saveFieldEmployeeMock,
  saveEmployeeEpiMock,
  updateEpiStatusMock,
  getProjectsMock,
} = vi.hoisted(() => ({
  getFieldEmployeesMock: vi.fn(),
  getSafetySummaryMock: vi.fn(),
  getEmployeeEpisMock: vi.fn(),
  saveFieldEmployeeMock: vi.fn(),
  saveEmployeeEpiMock: vi.fn(),
  updateEpiStatusMock: vi.fn(),
  getProjectsMock: vi.fn(),
}));

vi.mock('@/services/employees', () => ({
  getFieldEmployees: getFieldEmployeesMock,
  getSafetySummary: getSafetySummaryMock,
  getEmployeeEpis: getEmployeeEpisMock,
  saveFieldEmployee: saveFieldEmployeeMock,
  saveEmployeeEpi: saveEmployeeEpiMock,
  updateEpiStatus: updateEpiStatusMock,
}));

vi.mock('@/services/projects', () => ({ getProjects: getProjectsMock }));
vi.mock('@/services/pdf-export', () => ({ exportEpiSheetPdf: vi.fn() }));

const baseAuth: AuthContextValue = {
  session: null,
  user: null,
  profile: null,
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

const project: Project = {
  id: '11111111-1111-1111-1111-111111111111',
  company_id: '00000000-0000-0000-0000-000000000002',
  name: 'Residencial Alpha',
  budget: 500000,
  status: 'em_andamento',
  progress: 40,
  created_at: '2026-01-01T00:00:00Z',
};

const employee: FieldEmployeeWithDetails = {
  id: '33333333-3333-3333-3333-333333333333',
  company_id: '00000000-0000-0000-0000-000000000002',
  full_name: 'João da Silva',
  document_cpf: '12345678901',
  role_title: 'Pedreiro',
  contract_type: 'clt',
  phone: '11999990000',
  daily_cost_cents: 18550,
  current_project_id: project.id,
  // ASO marcado "em dia", mas com data no passado: a tela deve tratá-lo como vencido.
  aso_status: 'em_dia',
  aso_due_date: '2020-01-01',
  nr35_due_date: '2099-01-01',
  nr10_due_date: null,
  nr18_due_date: null,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  project_name: 'Residencial Alpha',
  epis: [],
  epis_count: 0,
};

function renderPage(auth: AuthContextValue = baseAuth) {
  return render(
    <AuthContext.Provider value={auth}>
      <EpisPage />
    </AuthContext.Provider>,
  );
}

/**
 * Fecha o modal do funcionário pelo botão, como o usuário faria. Os modais do
 * Ionic vão para o <body> e, se a tela for desmontada com eles abertos, vazam
 * para o próximo teste.
 */
async function closeEmployeeModal() {
  fireEvent.click(screen.getByText('Fechar'));
  await waitFor(() => expect(screen.queryByText('Saúde e treinamentos')).not.toBeInTheDocument());
}

describe('EpisPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getFieldEmployeesMock.mockResolvedValue([employee]);
    getSafetySummaryMock.mockResolvedValue({
      total_employees: 1,
      active_employees: 1,
      total_epis_delivered: 0,
      aso_alerts_count: 1,
      nr_alerts_count: 0,
    });
    getEmployeeEpisMock.mockResolvedValue([]);
    getProjectsMock.mockResolvedValue([project]);
    saveFieldEmployeeMock.mockResolvedValue({ success: true });
  });

  test('mostra ASO vencido pela data e o resumo de saúde e treinamentos', async () => {
    renderPage();

    await waitFor(() => expect(screen.getByText('João da Silva')).toBeInTheDocument());
    expect(screen.getByText('ASO vencido')).toBeInTheDocument();

    fireEvent.click(screen.getByText('João da Silva'));

    await waitFor(() => expect(screen.getByText('Saúde e treinamentos')).toBeInTheDocument());
    expect(screen.getByText('CLT · CPF 123.456.789-01 · Tel. 11999990000')).toBeInTheDocument();
    expect(screen.getByText('Vence em 01/01/2020')).toBeInTheDocument();
    expect(screen.getByText('NR-35 (Altura)')).toBeInTheDocument();
    expect(screen.getAllByText('Não informado')).toHaveLength(2);

    await closeEmployeeModal();
  });

  test('edita o funcionário enviando todos os campos já preenchidos', async () => {
    renderPage();

    await waitFor(() => expect(screen.getByText('João da Silva')).toBeInTheDocument());
    fireEvent.click(screen.getByText('João da Silva'));
    await waitFor(() => expect(screen.getByText('Editar')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Editar'));
    await waitFor(() => expect(screen.getByText('Editar Funcionário')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Salvar Alterações'));
    await waitFor(() => expect(saveFieldEmployeeMock).toHaveBeenCalledTimes(1));

    const [id, form] = saveFieldEmployeeMock.mock.calls[0] as [string, FormData];
    expect(id).toBe(employee.id);
    expect(Object.fromEntries(form.entries())).toEqual({
      full_name: 'João da Silva',
      document_cpf: '123.456.789-01',
      phone: '11999990000',
      role_title: 'Pedreiro',
      contract_type: 'clt',
      daily_cost: '185,50',
      current_project_id: project.id,
      aso_status: 'em_dia',
      aso_due_date: '2020-01-01',
      nr35_due_date: '2099-01-01',
      nr10_due_date: '',
      nr18_due_date: '',
      is_active: 'true',
    });

    // Recarrega a lista para refletir a alteração.
    await waitFor(() => expect(getFieldEmployeesMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('Editar Funcionário')).not.toBeInTheDocument());

    await closeEmployeeModal();
  });

  test('colaborador vê os vencimentos, mas não pode editar', async () => {
    renderPage({ ...baseAuth, role: 'member', isManagerOrAdmin: false });

    await waitFor(() => expect(screen.getByText('João da Silva')).toBeInTheDocument());
    fireEvent.click(screen.getByText('João da Silva'));

    await waitFor(() => expect(screen.getByText('Saúde e treinamentos')).toBeInTheDocument());
    expect(screen.queryByText('Editar')).not.toBeInTheDocument();

    await closeEmployeeModal();
  });
});
