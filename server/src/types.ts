import type { AuthIdentity } from './auth/verify';
import type { ProfileRow } from './db/schema';

export type AppEnv = {
  Variables: {
    requestId: string;
    auth: AuthIdentity;
    profile: ProfileRow;
  };
};
