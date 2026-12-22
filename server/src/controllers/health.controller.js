import { getHealthStatus, getReadinessStatus } from '../services/health.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export function getHealth(_req, res) {
  const health = getHealthStatus();
  return sendSuccess(res, {
    statusCode: 200,
    data: health,
  });
}

export function getReadiness(_req, res) {
  const readiness = getReadinessStatus();
  if (!readiness.database.isConnected) {
    return res.status(503).json({
      success: false,
      data: readiness,
      error: {
        code: 'DATABASE_NOT_READY',
        message: 'Service is not ready because the database is disconnected.',
      },
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: readiness,
  });
}
