import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/database.js';

export function getHealthStatus() {
  return {
    status: 'ok',
    service: 'community-forum-server',
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

export function getReadinessStatus() {
  const database = getDatabaseStatus();
  return {
    status: database.isConnected ? 'ready' : 'not_ready',
    service: 'community-forum-server',
    environment: env.nodeEnv,
    database,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
