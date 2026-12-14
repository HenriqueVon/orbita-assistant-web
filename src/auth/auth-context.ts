import { createContext, useContext } from 'react';

// Why the last session ended, shown on the login page. A plain logout shows nothing.
export type SessionNotice = 'expired' | 'idle' | 'login_failed';

// Who is signed in, from GET /auth/me.
export type UserRole = 'MEMBER' | 'TENANT_ADMIN';

export type UserTeam = { id: string; name: string };

export type User = {
  id     : string;
  name   : string;
  email  : string;
  // A TENANT_ADMIN reads the audit trail of the tenant; a MEMBER does not.
  role   : UserRole;
  tenant : { id: string; name: string };
  // The teams the user belongs to: the only ones a request can be made for.
  teams  : UserTeam[];
};

export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous'; notice: SessionNotice | null }
  | { status: 'authenticated'; user: User }
  | { status: 'forbidden'; code?: string }
  | { status: 'unavailable'; error: unknown };

export type AuthContextValue = {
  state         : AuthState;
  // Signs in with an email and a password. Throws an ApiError when the API refuses; the session then does not start.
  login         : (email: string, password: string) => Promise<void>;
  // Checks the session again, after a temporary failure.
  retry         : () => void;
  // Ends the session. Throws when the request did not reach the Functions (offline): the session is then kept.
  logout        : () => Promise<void>;
  // Ends every session of the user, on every device. Throws when it could not; the session in this browser is then
  // kept.
  logoutAll     : () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return value;
}

// The user of a signed-in session. Only for screens inside RequireAuth.
export function useUser(): User {
  const { state } = useAuth();
  if (state.status !== 'authenticated') {
    throw new Error('useUser must be used inside RequireAuth');
  }

  return state.user;
}
