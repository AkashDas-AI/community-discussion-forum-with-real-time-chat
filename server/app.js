import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './src/config/env.js';
import { corsOptions } from './src/config/cors.js';
import { apiRateLimiter } from './src/middleware/rateLimit.middleware.js';
import { notFoundHandler } from './src/middleware/notFound.middleware.js';
import { errorHandler } from './src/middleware/error.middleware.js';
import healthRoutes from './src/routes/health.routes.js';
import v1Routes from './src/routes/index.js';

const app = express();

// Explicit proxy trust setting (false by default; configure per deployment topology)
app.set('trust proxy', env.trustProxy);

app.use(helmet());
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: env.jsonLimit }));
app.use(express.urlencoded({ extended: true, limit: env.jsonLimit }));

// Apply general API rate limit to versioned API prefix
app.use(env.apiPrefix, apiRateLimiter);

// Backward-compatible health check and versioned API entry point
app.use('/api/health', healthRoutes);
app.use(env.apiPrefix, v1Routes);

// Centralized 404 and error-handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
