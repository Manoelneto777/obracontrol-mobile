import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, test } from 'vitest';

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AuthContext, type AuthContextValue } from '@/contexts/auth-context';
import { ThemeContext, type ThemeContextValue } from '@/contexts/theme-context';
import MaisPage from '@/pages/MaisPage';
import type { UserRole } from '@/types/database';

function makeAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: null,
    user: null,
    profile: null,
    role: null,
    companyName: null,
    isAuthenticated: false,
    isManagerOrAdmin: false,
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
    ...overrides,
  };
}

const themeValue: ThemeContextValue = {
  preference: 'system',
  isDark: false,
  setPreference: async () => undefined,
  toggleDark: async () => undefined,
};

function makeAuthenticatedAuth(role: UserRole): AuthContextValue {
  return makeAuthValue({
    isAuthenticated: true,
    role,
    isManagerOrAdmin: role === 'admin' || role === 'manager',
    isAdmin: role === 'admin',
    profile: {
      id: '00000000-0000-0000-0000-000000000001',
      company_id: '00000000-0000-0000-0000-000000000002',
      role,
      is_active: true,
      full_name: 'Usuário Teste',
      email: 'teste@obracontrol.com.br',
      created_at: '2026-01-01T00:00:00Z',
    },
    companyName: 'Construtora Teste',
  });
}

describe('ProtectedRoute e controle de acesso por papel', () => {
  test('redireciona para /login quando não há sessão ativa', () => {
    render(
      <AuthContext.Provider value={makeAuthValue({ isAuthenticated: false, loading: false })}>
        <MemoryRouter initialEntries={['/tabs/obras']}>
          <Routes>
            <Route path="/login" element={<div>Tela de Login</div>} />
            <Route
              path="/tabs/obras"
              element={
                <ProtectedRoute>
                  <div>Área Protegida</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Tela de Login')).toBeInTheDocument();
    expect(screen.queryByText('Área Protegida')).not.toBeInTheDocument();
  });

  test('bloqueia colaborador comum em rota restrita a admin/manager', () => {
    render(
      <AuthContext.Provider value={makeAuthenticatedAuth('member')}>
        <MemoryRouter initialEntries={['/tabs/mais/financeiro']}>
          <Routes>
            <Route path="/tabs/obras" element={<div>Tela Obras</div>} />
            <Route
              path="/tabs/mais/financeiro"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <div>Tela Financeiro</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Tela Obras')).toBeInTheDocument();
    expect(screen.queryByText('Tela Financeiro')).not.toBeInTheDocument();
  });

  test('oculta Financeiro e Auditoria no menu Mais para member e exibe para manager', () => {
    const { rerender } = render(
      <ThemeContext.Provider value={themeValue}>
        <AuthContext.Provider value={makeAuthenticatedAuth('member')}>
          <MemoryRouter>
            <MaisPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeContext.Provider>,
    );

    expect(screen.queryByText('Financeiro')).not.toBeInTheDocument();
    expect(screen.queryByText('Auditoria')).not.toBeInTheDocument();
    expect(screen.getByText('Equipe e Acessos')).toBeInTheDocument();

    rerender(
      <ThemeContext.Provider value={themeValue}>
        <AuthContext.Provider value={makeAuthenticatedAuth('manager')}>
          <MemoryRouter>
            <MaisPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeContext.Provider>,
    );

    expect(screen.getByText('Financeiro')).toBeInTheDocument();
    expect(screen.getByText('Auditoria')).toBeInTheDocument();
    expect(screen.getByText('Equipe e Acessos')).toBeInTheDocument();
  });
});
