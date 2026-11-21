import { serve } from '@hono/node-server';

import { createApp } from './app';
import { getEnv } from './env';

const { PORT } = getEnv();
const app = createApp();

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`folio api listening on http://localhost:${info.port}`);
});
