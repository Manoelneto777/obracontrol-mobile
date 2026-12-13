import type { Session, User } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

import type { UserProfile, UserRole } from '@/types/database';

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  companyName: string | null;
  isAuthenticated: boolean;
  isManagerOrAdmin: boolean;
  isAdmin: boolean;
  isPasswordRecovery: boolean;
  loading: boolean;
  authError: string | null;
  authNotice: string | null;
  clearAuthError: () => void;
  clearAuthNotice: () => void;
  clearPasswordRecovery: () => void;
  processAuthUrl: (url: string) => Promise<'recovery' | 'authenticated' | 'confirmed' | 'error' | 'ignored'>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider.');
  }
  return ctx;
}
