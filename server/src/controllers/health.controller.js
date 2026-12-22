import { getHealthStatus } from '../services/health.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export function getHealth(_req, res) {
  const health = getHealthStatus();
  return sendSuccess(res, {
    statusCode: 200,
    data: health,
  });
}
