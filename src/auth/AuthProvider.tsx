import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  login as loginRequest,
  logout as logoutRequest,
  logoutAll as logoutAllRequest,
  setSessionExpiredHandler,
} from '@/api/client';
import {
  readLastActivity,
} from '@/lib/storage';
import { AuthContext, type AuthState, type SessionNotice } from './auth-context';
import { idleStatus } from './idle';
import { IdleWatcher } from './IdleWatcher';
import { probeSession, type SessionProbe } from './probe';
import { openSessionChannel, type SessionChannel } from './session-channel';


export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Whether the session is checked when the app opens. Decided once, on the first render.
  const [checkOnStart] = useState(() => {
    return true;
  });
  const [state, setState] = useState<AuthState>(checkOnStart ? { status: 'loading' } : { status: 'anonymous', notice: null });
  const authenticated = useRef(false);
  // Every check of the session gets a number; the answer of an older one is ignored.
  const generation = useRef(0);
  const channel = useRef<SessionChannel | null>(null);

  const endSession = useCallback((notice: SessionNotice | null) => {
    authenticated.current = false;
    generation.current += 1;
    queryClient.clear();
    setState({ status: 'anonymous', notice });
  }, [queryClient]);

  // Throws when the Function could not be reached: the cookies are then still valid, so the session is kept and the
  // screen says so, instead of showing a login page that a reload would bypass.
  const logout = useCallback(async () => {
    await logoutRequest();
    channel.current?.postLogout('logout');
    endSession(null);
  }, [endSession]);

  // The user is away, so the screen is closed even when the logout could not be sent. The cookies stay until it is: the
  // next time the app opens, the idle time is still over and this runs again.
  const logoutIdle = useCallback(async () => {
    await logoutRequest().catch(() => undefined);
    channel.current?.postLogout('idle');
    endSession('idle');
  }, [endSession]);

  // Applies the answer of the API about the session. After a closed or sleeping tab, the idle time still counts, so
  // reopening the app does not bring a session back.
  const applyProbe = useCallback(async (result: SessionProbe, current: number, checkIdle: boolean) => {
    if (current !== generation.current) return;

    if (result.status === 'authenticated') {
      const lastActivity = readLastActivity();
      if (checkIdle && lastActivity !== null && idleStatus(lastActivity, Date.now()) === 'idle') {
        await logoutIdle();
        return;
      }

      authenticated.current = true;
      setState({ status: 'authenticated', user: result.user });
      return;
    }

    authenticated.current = false;
    if (result.status === 'anonymous') setState({ status: 'anonymous', notice: null });
    else if (result.status === 'forbidden') setState({ status: 'forbidden', code: result.code });
    else setState({ status: 'unavailable', error: result.error });
  }, [logoutIdle]);

  const loadSession = useCallback(async (checkIdle: boolean) => {
    const current = ++generation.current;
    await applyProbe(await probeSession(), current, checkIdle);
  }, [applyProbe]);

  useEffect(() => {
    // A session that ends while the app is open shows "session expired" on the login page; no session on the first load
    // just shows the login page.
    setSessionExpiredHandler(() => endSession(authenticated.current ? 'expired' : null));

    // Another tab logged out: the shared cookies are already cleared.
    const sessionChannel = openSessionChannel((reason) => {
      if (authenticated.current) endSession(reason === 'idle' ? 'idle' : null);
    });
    channel.current = sessionChannel;

    if (checkOnStart) {
      const current = ++generation.current;
      void probeSession().then((result) => applyProbe(result, current, true));
    }

    return () => {
      setSessionExpiredHandler(null);
      sessionChannel.close();
      channel.current = null;
    };
  }, [endSession, applyProbe, checkOnStart]);

  const login = useCallback(async (email: string, password: string) => {
    await loginRequest(email, password);

    queryClient.clear();
    await loadSession(false);
  }, [loadSession, queryClient]);


  const retry = useCallback(() => {
    setState({ status: 'loading' });
    void loadSession(false);
  }, [loadSession]);

  // Ends every session of the user, on every device. Other tabs of this browser share the cookies, so they leave like on
  // a logout. Other devices find out on their next call.
  const logoutAll = useCallback(async () => {
    await logoutAllRequest();
    channel.current?.postLogout('logout');
    endSession(null);
  }, [endSession]);

  const value = useMemo(
    () => ({
      state,
      login,
      retry,
      logout,
      logoutAll,
    }),
    [
      state,
      login,
      retry,
      logout,
      logoutAll,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {state.status === 'authenticated' && <IdleWatcher onIdle={logoutIdle} onLogout={logout} />}
    </AuthContext.Provider>
  );
}
