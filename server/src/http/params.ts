import { z } from 'zod';

import { badRequest } from '../errors';

export function uuidParam(value: string | undefined, name = 'id'): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) {
    throw badRequest(`Invalid ${name}.`);
  }
  return parsed.data;
}
