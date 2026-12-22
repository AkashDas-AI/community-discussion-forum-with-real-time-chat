import http from 'node:http';
import { env } from './src/config/env.js';
import app from './app.js';

const server = http.createServer(app);

server.listen(env.port, () => {
  console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
});

const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down HTTP server...`);
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
