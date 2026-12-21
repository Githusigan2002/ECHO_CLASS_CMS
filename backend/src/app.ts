import cors from 'cors';
import express, { Request, Response } from 'express';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import authRoutes from './routes/authRoutes.js';
import resourceRoutes from './routes/resourceRoutes.js';
import peopleRoutes from './routes/peopleRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { handleApiError } from './controllers/resourceController.js';
import SystemConfig from './models/SystemConfig.js';
import securityRoutes from './routes/securityRoutes.js';
import academicRoutes from './routes/academicRoutes.js';
import privateFileRoutes from './routes/privateFileRoutes.js';
import courseworkRoutes from './routes/courseworkRoutes.js';
import communicationRoutes from './routes/communicationRoutes.js';
import pushRoutes from './routes/pushRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import caseRoutes from './routes/caseRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import { httpConfiguration } from './config/http.js';

export function createApp(databaseReady = () => mongoose.connection.readyState === 1) {
  const app = express();
  const http = httpConfiguration();
  app.disable('x-powered-by');
  if (http.trustLoopbackProxy) app.set('trust proxy', 'loopback');
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' });
    next();
  });
  app.use(
    cors({
      origin: http.origins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  // A complete 500-member roster with bounded remarks can exceed 100 KB.
  app.use('/api/academic/sessions/:id/roster', express.json({ limit: '1mb' }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'online',
      service: 'ECHO CLASS Authentication Service',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting-or-offline',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // Liveness stays available during reconnects; readiness rejects database outages.
  app.get('/api/ready', (_req: Request, res: Response) => {
    const ready = databaseReady();
    res.status(ready ? 200 : 503).json({ ready, database: ready ? 'connected' : 'unavailable' });
  });

  // Public, read-only status: no admin configuration, actor IDs or infrastructure details.
  app.get('/api/status', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store');
    if (!databaseReady()) {
      res.status(503).json({ success: false, api: 'available', database: 'unavailable', maintenance: null, message: 'Service status is temporarily unavailable.' });
      return;
    }
    try {
      const config = await SystemConfig.findOne({ key: 'global' }).select('isMaintenanceMode maintenanceMessage').lean();
      const maintenance = config?.isMaintenanceMode === true;
      res.json({ success: true, api: 'available', database: 'connected', maintenance, message: maintenance ? config.maintenanceMessage || 'The platform is currently under maintenance.' : 'The platform is available.' });
    } catch {
      res.status(503).json({ success: false, api: 'available', database: 'unavailable', maintenance: null, message: 'Service status is temporarily unavailable.' });
    }
  });

  const requireDatabase = (_req: Request, res: Response, next: express.NextFunction) => {
    if (databaseReady()) { next(); return; }
    res.status(503).json({ success: false, message: 'Database is temporarily unavailable. Please try again shortly.' });
  };

  app.use('/api/auth', requireDatabase, authRoutes);
  app.use('/api/files', requireDatabase, privateFileRoutes);
  app.use('/api/coursework', requireDatabase, courseworkRoutes);
  app.use('/api/communications/push/devices', requireDatabase, pushRoutes);
  app.use('/api/communications', requireDatabase, communicationRoutes);
  app.use('/api/feedback', requireDatabase, feedbackRoutes);
  app.use('/api/cases', requireDatabase, caseRoutes);
  // Platform administrators can reach maintenance recovery independently of academic routes.
  app.use('/api/admin', requireDatabase, adminRoutes);
  app.use('/api/data', requireDatabase, resourceRoutes);
  app.use('/api/people', requireDatabase, peopleRoutes);
  app.use('/api/security', requireDatabase, securityRoutes);
  app.use('/api/academic', requireDatabase, academicRoutes);
  app.use('/api/assistant', requireDatabase, assistantRoutes);

  app.use('/api', (_req, res) => { res.status(404).json({ success: false, message: 'API route not found.' }); });

  if (process.env.SERVE_WEB === 'true') {
    // Only the adjacent compiled web artifact is eligible. Never configure an
    // arbitrary static directory containing source, uploads, secrets or backups.
    const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
    if (!existsSync(path.join(webRoot, 'index.html'))) throw new Error('SERVE_WEB requires the adjacent web/dist release artifact.');
    app.use(express.static(webRoot, { index: false, dotfiles: 'deny', maxAge: '1y', immutable: true }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || path.extname(req.path)) { next(); return; }
      res.set('Cache-Control', 'no-store'); res.sendFile('index.html', { root: webRoot });
    });
  } else {
    app.get('/', (_req: Request, res: Response) => { res.send('ECHO CLASS Authentication API is active.'); });
  }

  app.use(handleApiError);

  return app;
}
