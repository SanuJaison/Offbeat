import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import routes from './routes.js';
import { ApiError, errorHandler } from './middleware/errors.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', env.trustProxyHops);
app.use(helmet());
app.use(cors({ origin(origin, callback) {
  if (!origin || env.origins.includes(origin) || (!env.production && env.origins.length === 0)) return callback(null, true);
  callback(new ApiError(403, 'This browser origin is not allowed.', 'origin_denied'));
} }));
app.use(rateLimit({ windowMs: 60 * 1000, limit: 180, standardHeaders: 'draft-8', legacyHeaders: false,
  skip: (req) => req.method === 'GET' && req.path === '/api/health',
  message: { success: false, code: 'rate_limited', message: 'Please slow down and try again shortly.' },
}));
app.use(express.json({ limit: '64kb' }));
app.use('/api', routes);
app.use((req, res) => res.status(404).json({ success: false, code: 'not_found', message: 'This endpoint does not exist.' }));
app.use(errorHandler);

export default app;
