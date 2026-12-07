import { Router } from 'express';
import { AppError } from '../errors.js';

export function doctorController(service) {
  const router = Router();
  router.use((req, _res, next) => {
    if (req.user.role !== 'doctor') throw new AppError(403, 'This endpoint is for doctor accounts.');
    next();
  });
  router.get('/patients', async (req, res) => {
    res.json(await service.patients(req.user.id));
  });
  router.get('/patients/:id/reports', async (req, res) => {
    res.json(await service.report(req.user.id, req.params.id, req.query.date));
  });
  return router;
}
