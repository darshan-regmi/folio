import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import * as firebaseAuth from 'firebase/auth';

import {
  FIREBASE_SETUP_MESSAGE,
  firebaseConfig,
  isFirebaseConfigured,
} from './config';

/**
 * Metro resolves `firebase/auth` to the React Native build, which exports the
 * AsyncStorage persistence helper. The published web types do not include it,
 * so the export is read defensively instead of being declared as always there.
 */
type ReactNativePersistenceFactory = (storage: {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}) => Persistence;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured) {
    throw new Error(FIREBASE_SETUP_MESSAGE);
  }
  if (!app) {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return app;
}

/**
 * Native auth with AsyncStorage persistence: the session survives app restarts
 * and works in Expo Go, because no native Firebase module is involved.
 */
export function getFirebaseAuth(): Auth {
  if (!auth) {
    const factory = (
      firebaseAuth as unknown as { getReactNativePersistence?: ReactNativePersistenceFactory }
    ).getReactNativePersistence;

    if (!factory) {
      throw new Error(
        'This build of firebase/auth does not provide React Native persistence. Reinstall firebase.',
      );
    }

    const app = getFirebaseApp();

    try {
      auth = initializeAuth(app, { persistence: factory(AsyncStorage) });
    } catch (error) {
      // Fast Refresh can evaluate this module twice. Reuse the existing
      // instance instead of crashing the app with already-initialized.
      if (
        typeof error === 'object' &&
        error !== null &&
        (error as { code?: unknown }).code === 'auth/already-initialized'
      ) {
        auth = getAuth(app);
      } else {
        throw error;
      }
    }
  }
  return auth;
}
