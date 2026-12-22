import { env } from '../config/env.js';

export function getHealthStatus() {
  return {
    status: 'ok',
    service: 'community-forum-server',
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
