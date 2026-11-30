import { Router } from 'express';
import { cloudinaryConfigured, env } from '../config/env.js';
import { databaseName, databaseState } from '../config/db.js';
import authRoutes from './auth.routes.js';
import placesRoutes from './places.routes.js';
import usersRoutes from './users.routes.js';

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
router.use('/users', usersRoutes);
router.use('/places', placesRoutes);

// Phase 3+ routers mount here as they are built.

export default router;
