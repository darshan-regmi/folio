import { describe, expect, it } from 'vitest';

import { toAuthMessage } from './errors';

describe('toAuthMessage', () => {
  it('maps known Firebase codes to reader-friendly copy', () => {
    expect(toAuthMessage({ code: 'auth/invalid-email' })).toMatch(/valid email/i);
    expect(toAuthMessage({ code: 'auth/email-already-in-use' })).toMatch(/already exists/i);
    expect(toAuthMessage({ code: 'auth/too-many-requests' })).toMatch(/too many attempts/i);
  });

  it('does not reveal whether an account exists', () => {
    const invalid = toAuthMessage({ code: 'auth/invalid-credential' });
    const missing = toAuthMessage({ code: 'auth/user-not-found' });
    const wrong = toAuthMessage({ code: 'auth/wrong-password' });

    expect(invalid).toBe(missing);
    expect(missing).toBe(wrong);
    expect(invalid).not.toMatch(/not found|no account/i);
  });

  it('falls back without leaking error internals', () => {
    expect(toAuthMessage(new Error('boom'))).toBe('Something went wrong. Try again.');
    expect(toAuthMessage({ code: 'auth/some-new-code' })).toBe(
      'Something went wrong. Try again.',
    );
    expect(toAuthMessage(null)).toBe('Something went wrong. Try again.');
  });
});
