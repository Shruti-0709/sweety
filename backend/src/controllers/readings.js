import { Router } from 'express';

export function readingController(service) {
  const router = Router();

  router.get('/readings', async (req, res) => {
    res.json(await service.list(req.user.id, req.query.date));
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
