import { Router } from 'express';
import { cloudinaryConfigured, env } from '../config/env.js';
import { databaseName, databaseState } from '../config/db.js';
import authRoutes from './auth.routes.js';

const router = Router();

/**
 * Diagnostics for development and for deployment platforms.
 * Reports whether the API process and its dependencies are usable.
 */
router.get('/health', (req, res) => {
  const database = databaseState();

  res.json({
    success: true,
    data: {
      status: database === 'connected' ? 'ok' : 'degraded',
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      database: {
        state: database,
        name: databaseName(),
      },
      integrations: {
        cloudinary: cloudinaryConfigured,
      },
    },
  });
});

router.use('/auth', authRoutes);

// Phase 1 routers mount here as they are built:
// router.use('/users', userRoutes);

export default router;
