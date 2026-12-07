import { Router } from 'express';
import { AppError } from '../errors.js';

export function readingController(service) {
  const router = Router();
  router.use((req, _res, next) => {
    if (req.user.role !== 'patient') throw new AppError(403, 'This endpoint is for patient accounts.');
    next();
  });

  router.get('/readings', async (req, res) => {
    const { date, page, limit } = req.query;
    const result = page === undefined && limit === undefined
      ? await service.list(req.user.id, date)
      : await service.paginate(req.user.id, req.query);
    res.json(result);
  });

  router.post('/readings', async (req, res) => {
    res.status(201).json(await service.create(req.user.id, req.body));
  });

  router.put('/readings/:id', async (req, res) => {
    res.json(await service.update(req.user.id, req.params.id, req.body));
  });

  router.delete('/readings/:id', async (req, res) => {
    await service.remove(req.user.id, req.params.id);
    res.sendStatus(204);
  });

  router.get('/reports', async (req, res) => {
    res.json(await service.reports(req.user.id, req.query.date));
  });

  return router;
}
