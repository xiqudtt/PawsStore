import { buildApp } from './app.js';
import { env } from './config/env.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main(): Promise<void> {
  const app = await buildApp(env);
  let shuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, 'Получен сигнал завершения — закрываем сервер');

    const forceExit = setTimeout(() => {
      app.log.error('Не удалось корректно завершиться за 10 секунд — принудительный выход');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    try {
      await app.close();
      clearTimeout(forceExit);
      process.exit(0);
    } catch (error) {
      app.log.error({ err: error }, 'Ошибка при завершении работы');
      process.exit(1);
    }
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    const address = await app.listen({ port: env.PORT, host: env.HOST });
    app.log.info({ address, nodeEnv: env.NODE_ENV }, 'PawsStore API запущен');
    app.log.info(`Swagger UI: ${address.replace('0.0.0.0', 'localhost')}/docs`);
  } catch (error) {
    app.log.error({ err: error }, 'Не удалось запустить сервер');
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
