import { createContext, PropsWithChildren, useContext, useState } from 'react';

import { API_BASE_URL } from '@/constants/api';

export type AppUser = {
  pkId: number;
  userName: string;
  prmUserGroupId: number | null;
  mimetype: string | null;
  filename: string | null;
  imageLastUpdate: string | null;
  mobileNo: string | null;
  email: string | null;
  approval: string | null;
  hasImage: boolean;
};

type SignInResult = {
  success: boolean;
  message?: string;
};

type SessionContextValue = {
  sessionToken: string;
  user: AppUser | null;
  signIn: (username: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [sessionToken, setSessionToken] = useState('');
  const [user, setUser] = useState<AppUser | null>(null);

  async function signIn(username: string, password: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        return {
          success: false,
          message: data.message || 'Invalid username or password.',
        };
      }

      setSessionToken(data.sessionToken);
      setUser(data.user);

      return { success: true };
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      return {
        success: false,
        message: `Could not connect to the login server (${API_BASE_URL}). ${details}`,
      };
    }
  }

  async function signOut() {
    if (sessionToken) {
      await fetch(`${API_BASE_URL}/api/logout`, {
        method: 'POST',
        headers: {
          'x-session-token': sessionToken,
        },
      }).catch(() => undefined);
    }

    setSessionToken('');
    setUser(null);
  }

  const value = {
    sessionToken,
    user,
    signIn,
    signOut,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);

  if (!session) {
    throw new Error('useSession must be used inside SessionProvider');
  }

  return session;
}
