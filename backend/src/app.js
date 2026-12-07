import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { accountController } from './controllers/accounts.js';
import { readingController } from './controllers/readings.js';
import { accountRepository } from './repositories/accounts.js';
import { readingRepository } from './repositories/readings.js';
import { accountService } from './services/accounts.js';
import { readingService } from './services/readings.js';
import { todayIn } from './dates.js';
import { doctorController } from './controllers/doctors.js';
import { doctorRepository } from './repositories/doctors.js';
import { doctorService } from './services/doctors.js';
import { AppError } from './errors.js';

const frontend = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));

export function createApp(db, {
  timeZone = process.env.APP_TIME_ZONE || 'UTC',
  secure = process.env.COOKIE_SECURE === 'true',
  cache,
  today = () => todayIn(timeZone),
} = {}) {
  const app = express();
  app.use(helmet({ strictTransportSecurity: secure, contentSecurityPolicy: {
    directives: { upgradeInsecureRequests: secure ? [] : null },
  } }));
  const api = express.Router();
  app.use('/api', api);
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['POST', 'PUT'].includes(req.method) && !req.is('application/json')) {
      return next(new AppError(415, 'Send a JSON request body.'));
    }
    next();
  });
  api.use(express.json({ limit: '16kb' }), cookieParser());
  const accounts = accountController(accountService(accountRepository(db)), today, secure);
  api.use('/auth', accounts.router);
  const readings = readingService(readingRepository(db), today, cache);
  api.use(accounts.authenticate);
  api.use('/doctor', doctorController(doctorService(doctorRepository(db), readings)));
  api.use(readingController(readings));
  api.use((_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

  if (existsSync(frontend)) app.use(express.static(frontend));

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof AppError) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON request.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
    console.error('Unexpected API error', error.code ?? error.name);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });
  return app;
}
