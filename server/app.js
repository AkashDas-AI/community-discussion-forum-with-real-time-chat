import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './src/config/env.js';
import { corsOptions } from './src/config/cors.js';
import healthRoutes from './src/routes/health.routes.js';
import v1Routes from './src/routes/index.js';

const app = express();

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: env.jsonLimit }));
app.use(express.urlencoded({ extended: true, limit: env.jsonLimit }));

// Backward-compatible health check and versioned API entry point
app.use('/api/health', healthRoutes);
app.use(env.apiPrefix, v1Routes);

export default app;
