import { generateKeyPair, SignJWT } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';

import { createIdTokenVerifier } from './verify';

const PROJECT_ID = 'folio-test';
const ISSUER = `https://securetoken.google.com/${PROJECT_ID}`;

let privateKey: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
let verifyIdToken: ReturnType<typeof createIdTokenVerifier>;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;

  verifyIdToken = createIdTokenVerifier({
    projectId: PROJECT_ID,
    keys: async () => pair.publicKey,
  });
});

function sign(overrides: {
  subject?: string;
  issuer?: string;
  audience?: string;
  expiresIn?: number;
  omitSubject?: boolean;
} = {}) {
  const payload = {
    email: 'reader@example.com',
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  };

  const jwt = new SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuedAt()
    .setIssuer(overrides.issuer ?? ISSUER)
    .setAudience(overrides.audience ?? PROJECT_ID);

  if (!overrides.omitSubject) jwt.setSubject(overrides.subject ?? 'firebase-uid');
  jwt.setExpirationTime(`${overrides.expiresIn ?? 600}s`);

  return jwt.sign(privateKey);
}

describe('createIdTokenVerifier', () => {
  it('returns the identity for a valid token', async () => {
    const identity = await verifyIdToken(await sign());
    expect(identity).toEqual({
      uid: 'firebase-uid',
      email: 'reader@example.com',
      emailVerified: true,
      provider: 'password',
    });
  });

  it('rejects a token from another project', async () => {
    await expect(verifyIdToken(await sign({ audience: 'other-project' }))).rejects.toThrow();
  });

  it('rejects a token with the wrong issuer', async () => {
    await expect(
      verifyIdToken(await sign({ issuer: 'https://securetoken.google.com/other' })),
    ).rejects.toThrow();
  });

  it('rejects an expired token', async () => {
    await expect(verifyIdToken(await sign({ expiresIn: -60 }))).rejects.toThrow();
  });

  it('rejects a token without a subject', async () => {
    await expect(verifyIdToken(await sign({ omitSubject: true }))).rejects.toThrow(
      /subject/i,
    );
  });

  it('rejects a token signed by a different key', async () => {
    const other = await generateKeyPair('RS256');
    const forged = await new SignJWT({})
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(ISSUER)
      .setAudience(PROJECT_ID)
      .setSubject('attacker')
      .setIssuedAt()
      .setExpirationTime('10m')
      .sign(other.privateKey);

    await expect(verifyIdToken(forged)).rejects.toThrow();
  });
});
