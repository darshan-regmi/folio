import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

import { FIREBASE_SETUP_MESSAGE, firebaseConfig, isFirebaseConfigured } from './config';

/**
 * Web auth. The browser SDK persists the session in IndexedDB by default, so
 * signing in survives a refresh without extra configuration.
 */
let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (!isFirebaseConfigured) {
    throw new Error(FIREBASE_SETUP_MESSAGE);
  }
  if (!auth) {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
  }
  return auth;
}
