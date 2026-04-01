import { createServer } from 'node:http';
import app from './app.js';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { connectRedis, disconnectRedis } from './utils/redis.js';
import { prisma } from './utils/prisma.js';

const server = createServer(app);

async function start(): Promise<void> {
  try {
    await connectRedis();
    logger.info('Redis connected');

    await prisma.$connect();
    logger.info('Database connected');

    server.listen(config.PORT, () => {
      logger.info(`Server running on port ${config.PORT} [${config.NODE_ENV}]`);
    });
  } catch (err) {
    logger.error({ err }, 'Failed to start server');
    process.exit(1);
  }
}

async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}, shutting down gracefully...`);

  server.close(async () => {
    await disconnectRedis();
    await prisma.$disconnect();
    logger.info('Server shut down');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();
