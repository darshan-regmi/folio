interface FirebaseLikeError {
  code?: unknown;
  message?: unknown;
}

/**
 * Human copy for Firebase auth failures.
 *
 * Sign-in errors deliberately do not distinguish "no such account" from "wrong
 * password": that difference tells an attacker which emails are registered.
 */
const MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/missing-email': 'Enter your email address.',
  'auth/missing-password': 'Enter your password.',
  'auth/weak-password': 'Use at least 8 characters for your password.',
  'auth/password-does-not-meet-requirements':
    'Use a longer password with a mix of letters and numbers.',
  'auth/email-already-in-use': 'An account already exists for that email. Sign in instead.',
  'auth/invalid-credential': 'That email and password do not match an account.',
  'auth/wrong-password': 'That email and password do not match an account.',
  'auth/user-not-found': 'That email and password do not match an account.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment, then try again.',
  'auth/network-request-failed': 'Check your connection and try again.',
  'auth/operation-not-allowed': 'Email sign-in is not enabled for this project yet.',
  'auth/requires-recent-login': 'Sign in again to continue.',
  'auth/internal-error': 'Authentication is temporarily unavailable. Try again.',
};

export function toAuthMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const { code } = error as FirebaseLikeError;
    if (typeof code === 'string' && MESSAGES[code]) {
      return MESSAGES[code];
    }
  }
  return 'Something went wrong. Try again.';
}
