import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { env } from './config/env.js';
import { uploadsRoot } from './config/paths.js';
import { ApiError } from './utils/ApiError.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import routes from './routes/index.js';

const app = express();

app.disable('x-powered-by');

// Only trust proxy headers in production, where a reverse proxy always sits in front.
if (env.isProduction) app.set('trust proxy', 1);

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      // Native apps, curl and Postman send no Origin header.
      if (!origin) return callback(null, true);
      if (env.corsOrigins.length === 0 || env.corsOrigins.includes('*')) {
        return callback(null, true);
      }
      if (env.corsOrigins.includes(origin)) return callback(null, true);
      return callback(ApiError.forbidden('This origin is not allowed to call the API'));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (!env.isProduction) app.use(morgan('dev'));

// Local media fallback. Public assets, so they are explicitly readable cross-origin.
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(uploadsRoot, { maxAge: '7d', fallthrough: true }),
);

app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
