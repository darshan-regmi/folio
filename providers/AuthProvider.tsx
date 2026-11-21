import { useQueryClient } from '@tanstack/react-query';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { setTokenProvider } from '@/lib/api/client';
import { FIREBASE_SETUP_MESSAGE, isFirebaseConfigured } from '@/lib/firebase/config';
import { getFirebaseAuth } from '@/lib/firebase/client';
import { toAuthMessage } from '@/lib/firebase/errors';

export type AuthStatus = 'loading' | 'unconfigured' | 'signedOut' | 'signedIn';

/** Auth failure whose message is already safe to show in the UI. */
export class AuthActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthActionError';
  }
}

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  /** Set when Firebase is not configured, so screens can explain the fix. */
  setupMessage: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normaliseEmail(email: string): string {
  return email.trim();
}

async function run(action: () => Promise<unknown>): Promise<void> {
  try {
    await action();
  } catch (error) {
    throw new AuthActionError(toAuthMessage(error));
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  // Resolving the instance once avoids repeated initialization and lets the
  // provider report "unconfigured" without setting state inside an effect.
  const auth = useMemo(() => {
    if (!isFirebaseConfigured) return null;
    try {
      return getFirebaseAuth();
    } catch {
      return null;
    }
  }, []);

  const [status, setStatus] = useState<AuthStatus>(auth ? 'loading' : 'unconfigured');
  const [user, setUser] = useState<User | null>(null);
  const lastUid = useRef<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setTokenProvider(async () => null);
      return;
    }

    lastUid.current = auth.currentUser?.uid ?? null;

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      // Drop cached library data whenever the identity changes so one reader
      // can never see another reader's books from the cache.
      if (lastUid.current && lastUid.current !== nextUser?.uid) {
        queryClient.clear();
      }
      lastUid.current = nextUser?.uid ?? null;

      setUser(nextUser);
      setStatus(nextUser ? 'signedIn' : 'signedOut');
    });

    setTokenProvider(async (forceRefresh) => {
      const current = auth.currentUser;
      if (!current) return null;
      return current.getIdToken(forceRefresh);
    });

    return () => {
      unsubscribe();
      setTokenProvider(async () => null);
    };
  }, [auth, queryClient]);

  const signIn = useCallback(
    (email: string, password: string) =>
      run(() =>
        signInWithEmailAndPassword(getFirebaseAuth(), normaliseEmail(email), password),
      ),
    [],
  );

  const signUp = useCallback(
    (email: string, password: string) =>
      run(() =>
        createUserWithEmailAndPassword(getFirebaseAuth(), normaliseEmail(email), password),
      ),
    [],
  );

  const sendPasswordReset = useCallback(
    (email: string) =>
      run(() => sendPasswordResetEmail(getFirebaseAuth(), normaliseEmail(email))),
    [],
  );

  const signOut = useCallback(async () => {
    await firebaseSignOut(getFirebaseAuth());
    queryClient.clear();
  }, [queryClient]);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    if (!isFirebaseConfigured) return null;
    const current = getFirebaseAuth().currentUser;
    return current ? current.getIdToken(forceRefresh) : null;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        setupMessage: isFirebaseConfigured ? null : FIREBASE_SETUP_MESSAGE,
        signIn,
        signUp,
        sendPasswordReset,
        signOut,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return value;
}
