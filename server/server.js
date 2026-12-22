import http from 'node:http';
import { env } from './src/config/env.js';
import { connectDatabase, disconnectDatabase, sanitizeMongoError } from './src/config/database.js';
import { closeSocketServer, initSocketServer } from './src/sockets/index.js';
import app from './app.js';

const server = http.createServer(app);
let isShuttingDown = false;

server.on('error', (err) => {
  console.error(`HTTP server error on port ${env.port}:`, err.message);
  process.exit(1);
});

async function startServer() {
  try {
    await connectDatabase();
    initSocketServer(server);
    server.listen(env.port, () => {
      console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
    });
  } catch (err) {
    console.error('Server startup aborted:', sanitizeMongoError(err));
    process.exit(1);
  }
}

const shutdown = (signal) => {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`${signal} received. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  const closeDatabaseAndExit = async (exitCode = 0) => {
    try {
      await closeSocketServer();
      await disconnectDatabase();
    } catch (dbErr) {
      console.error('Error while shutting down services:', sanitizeMongoError(dbErr));
      exitCode = 1;
    } finally {
      clearTimeout(forceExitTimer);
      process.exit(exitCode);
    }
  };

  if (!server.listening) {
    closeDatabaseAndExit(0);
    return;
  }

  server.close((err) => {
    if (err) {
      console.error('Error while closing HTTP server:', err);
      closeDatabaseAndExit(1);
      return;
    }
    console.log('HTTP server closed cleanly.');
    closeDatabaseAndExit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer();
