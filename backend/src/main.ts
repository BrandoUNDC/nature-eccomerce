import { createApp } from './app';
import { env } from './config/env';
import { ensureDatabaseAndSchema } from './database/pool';

async function bootstrap(): Promise<void> {
  await ensureDatabaseAndSchema();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
