import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { Session, User } from '@supabase/supabase-js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AuthContext } from '@/contexts/auth-context';
import { parseAuthCallbackUrl } from '@/lib/auth-redirect';
import { supabase } from '@/lib/supabase';
import { isUserRole } from '@/lib/validation';
import { handleAuthCallbackUrl, logout as logoutService } from '@/services/auth';
import type { UserProfile, UserRole } from '@/types/database';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const requestIdRef = useRef(0);
  const processedUrlsRef = useRef<Set<string>>(new Set());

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
        setIsPasswordRecovery(false);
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

  const processAuthUrl = useCallback(
    async (url: string): Promise<'recovery' | 'authenticated' | 'confirmed' | 'error' | 'ignored'> => {
      if (!url || processedUrlsRef.current.has(url)) {
        return 'ignored';
      }
      processedUrlsRef.current.add(url);

      const res = await handleAuthCallbackUrl(url);
      if (!res.handled) {
        return 'ignored';
      }

      if (res.error) {
        setAuthError(res.error);
        return 'error';
      }

      if (res.type === 'recovery') {
        setIsPasswordRecovery(true);
        const { data } = await supabase.auth.getSession();
        await loadUserProfile(data.session);
        return 'recovery';
      }

      if (res.hasSession) {
        setAuthNotice('E-mail confirmado com sucesso! Sessão iniciada.');
        const { data } = await supabase.auth.getSession();
        await loadUserProfile(data.session);
        return 'authenticated';
      }

      setAuthNotice('E-mail confirmado com sucesso! Agora você já pode entrar.');
      return 'confirmed';
    },
    [loadUserProfile],
  );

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
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }

      if (nextSession) {
        setLoading(true);
      }
      void loadUserProfile(nextSession);
    });

    let appUrlHandle: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.getLaunchUrl()
        .then((launch) => {
          if (active && launch?.url) {
            void processAuthUrl(launch.url);
          }
        })
        .catch(() => undefined);

      void CapacitorApp.addListener('appUrlOpen', ({ url }) => {
        if (active && url) {
          void processAuthUrl(url);
        }
      })
        .then((handle) => {
          if (active) {
            appUrlHandle = handle;
          } else {
            void handle.remove();
          }
        })
        .catch(() => undefined);
    } else if (typeof window !== 'undefined' && window.location.pathname !== '/auth/callback') {
      const parsedWeb = parseAuthCallbackUrl(window.location.href);
      if (parsedWeb.code || parsedWeb.tokenHash || (parsedWeb.accessToken && parsedWeb.refreshToken)) {
        const href = window.location.href;
        void Promise.resolve().then(() => {
          if (active) {
            void processAuthUrl(href);
          }
        });
      }
    }

    return () => {
      active = false;
      subscription.unsubscribe();
      if (appUrlHandle) {
        void appUrlHandle.remove();
      }
    };
  }, [loadUserProfile, processAuthUrl]);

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
    setAuthNotice(null);
    setIsPasswordRecovery(false);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);
  const clearPasswordRecovery = useCallback(() => setIsPasswordRecovery(false), []);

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
      isPasswordRecovery,
      loading,
      authError,
      authNotice,
      clearAuthError,
      clearAuthNotice,
      clearPasswordRecovery,
      processAuthUrl,
      refreshProfile,
      signOut,
    };
  }, [
    authError,
    authNotice,
    clearAuthError,
    clearAuthNotice,
    clearPasswordRecovery,
    companyName,
    isPasswordRecovery,
    loading,
    processAuthUrl,
    profile,
    refreshProfile,
    session,
    signOut,
    user,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
