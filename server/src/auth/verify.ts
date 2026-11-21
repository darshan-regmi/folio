import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

import { getEnv } from '../env';

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export interface AuthIdentity {
  /** Firebase UID. Never trusted from the client — always derived from a verified token. */
  uid: string;
  email: string | null;
  emailVerified: boolean;
  provider: string;
}

export class TokenVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokenVerificationError';
  }
}

export interface IdTokenVerifierOptions {
  projectId: string;
  /** Injectable key resolver so verification can be tested without network access. */
  keys?: JWTVerifyGetKey;
  clockToleranceSeconds?: number;
}

export function createIdTokenVerifier(options: IdTokenVerifierOptions) {
  const keys = options.keys ?? createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));
  const issuer = `https://securetoken.google.com/${options.projectId}`;

  return async function verifyIdToken(token: string): Promise<AuthIdentity> {
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      audience: options.projectId,
      algorithms: ['RS256'],
      clockTolerance: options.clockToleranceSeconds ?? 5,
    });

    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new TokenVerificationError('Token is missing a subject.');
    }

    const firebase = payload.firebase;
    const provider =
      firebase && typeof firebase === 'object' && 'sign_in_provider' in firebase
        ? String((firebase as Record<string, unknown>).sign_in_provider)
        : 'unknown';

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : null,
      emailVerified: payload.email_verified === true,
      provider,
    };
  };
}

let verifier: ReturnType<typeof createIdTokenVerifier> | null = null;
let testVerifier: ReturnType<typeof createIdTokenVerifier> | null = null;

/** Test-only seam so request-level tests can inject a locally signed key. */
export function setIdTokenVerifierForTests(next: ReturnType<typeof createIdTokenVerifier> | null) {
  testVerifier = next;
}

export function getIdTokenVerifier() {
  if (testVerifier) return testVerifier;
  if (!verifier) {
    verifier = createIdTokenVerifier({ projectId: getEnv().FIREBASE_PROJECT_ID });
  }
  return verifier;
}
