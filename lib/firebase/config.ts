/**
 * Firebase configuration for the Expo client.
 *
 * These values are public by design (they identify the project, they do not
 * authorize anything). Authority lives in Firebase's security rules and in the
 * API's token verification. Only `EXPO_PUBLIC_*` variables are read here, so a
 * stray server secret can never be bundled into the app.
 */
export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
}

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || undefined,
};

const REQUIRED_KEYS = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;

export function missingFirebaseKeys(config: FirebaseClientConfig = firebaseConfig): string[] {
  return REQUIRED_KEYS.filter((key) => config[key].trim().length === 0).map(
    (key) => `EXPO_PUBLIC_FIREBASE_${key.replace(/[A-Z]/g, (char) => `_${char}`).toUpperCase()}`,
  );
}

export const isFirebaseConfigured = missingFirebaseKeys().length === 0;

export const FIREBASE_SETUP_MESSAGE =
  'Authentication is not configured. Add your Firebase web app credentials to .env and restart the dev server.';
