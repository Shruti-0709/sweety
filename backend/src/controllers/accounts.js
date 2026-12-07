import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { sessionAge } from '../services/accounts.js';

export function accountController(service, today, secure) {
  const router = Router();
  const cookie = { httpOnly: true, sameSite: 'strict', secure, path: '/api' };
  const name = 'sweety_session';
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many account requests. Try again in a few minutes.' },
  });

  async function authenticate(req, res, next) {
    req.user = await service.authenticate(req.cookies[name]);
    next();
  }

  router.post('/register', limit, async (req, res) => {
    const user = await service.register(req.body);
    res.status(201).json({ user });
  });

  router.post('/login', limit, async (req, res) => {
    const { user, token } = await service.login(req.body, req.cookies[name]);
    res.cookie(name, token, { ...cookie, maxAge: sessionAge });
    res.json({ user, today: today() });
  });

  router.get('/session', authenticate, (req, res) => {
    res.json({ user: req.user, today: today() });
  });

  router.post('/logout', async (req, res) => {
    await service.logout(req.cookies[name]);
    res.clearCookie(name, cookie).sendStatus(204);
  });

  return { router, authenticate };
}
