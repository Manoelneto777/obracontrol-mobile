import type { Session, User } from '@supabase/supabase-js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AuthContext } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';
import { isUserRole } from '@/lib/validation';
import { logout as logoutService } from '@/services/auth';
import type { UserProfile, UserRole } from '@/types/database';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadUserProfile = useCallback(async (currentSession: Session | null) => {
    const currentReqId = ++requestIdRef.current;

    if (!currentSession?.user) {
      setSession(null);
      setUser(null);
      setProfile(null);
      setCompanyName(null);
      setLoading(false);
      return;
    }

    try {
      const { data: userProfile, error } = await supabase
        .from('users')
        .select('id, company_id, role, is_active, full_name, email, created_at')
        .eq('id', currentSession.user.id)
        .maybeSingle();

      if (currentReqId !== requestIdRef.current) return;

      if (error || !userProfile || userProfile.is_active !== true || !isUserRole(userProfile.role)) {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        if (currentReqId !== requestIdRef.current) return;
        setSession(null);
        setUser(null);
        setProfile(null);
        setCompanyName(null);
        setAuthError('Acesso desativado ou indisponível. Procure um administrador da empresa.');
        setLoading(false);
        return;
      }

      const typedProfile = userProfile as UserProfile;
      setSession(currentSession);
      setUser(currentSession.user);
      setProfile(typedProfile);
      setAuthError(null);

      const { data: company } = await supabase
        .from('companies')
        .select('name')
        .eq('id', typedProfile.company_id)
        .maybeSingle();

      if (currentReqId === requestIdRef.current) {
        setCompanyName(company?.name ?? null);
      }
    } catch {
      if (currentReqId !== requestIdRef.current) return;
      setSession(null);
      setUser(null);
      setProfile(null);
      setCompanyName(null);
    } finally {
      if (currentReqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        return loadUserProfile(data.session);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      if (nextSession) {
        setLoading(true);
      }
      void loadUserProfile(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await loadUserProfile(data.session);
  }, [loadUserProfile]);

  const signOut = useCallback(async () => {
    await logoutService();
    setSession(null);
    setUser(null);
    setProfile(null);
    setCompanyName(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo(() => {
    const role: UserRole | null = profile?.role ?? null;
    const isAuthenticated = Boolean(session && user && profile && profile.is_active === true);
    return {
      session,
      user,
      profile,
      role,
      companyName,
      isAuthenticated,
      isManagerOrAdmin: role === 'admin' || role === 'manager',
      isAdmin: role === 'admin',
      loading,
      authError,
      clearAuthError,
      refreshProfile,
      signOut,
    };
  }, [authError, clearAuthError, companyName, loading, profile, refreshProfile, session, signOut, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
