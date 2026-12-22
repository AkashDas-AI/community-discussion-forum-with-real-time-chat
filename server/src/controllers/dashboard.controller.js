import { getDashboardSummary } from '../services/dashboard.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getDashboard(req, res, next) {
  try {
    const summary = await getDashboardSummary(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      data: summary,
    });
  } catch (err) {
    return next(err);
  }
}
