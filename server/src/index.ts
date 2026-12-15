import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { initSocketServer } from './socket/socketManager.js';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(
      `[AetherFuel] Server listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
    );
  });
}

bootstrap().catch((err) => {
  console.error('[AetherFuel] Failed to start server:', err);
  process.exit(1);
});
