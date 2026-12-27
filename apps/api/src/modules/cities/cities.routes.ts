import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createCityController,
  deactivateCityController,
  listPublicCitiesController,
  updateCityController,
} from './cities.controller.js';
import { cityIdParamsSchema, createCitySchema, updateCitySchema } from './cities.schema.js';

export const citiesRouter: ExpressRouter = Router();

citiesRouter.get('/', listPublicCitiesController);

citiesRouter.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validate({ body: createCitySchema }),
  createCityController,
);

citiesRouter.patch(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: cityIdParamsSchema, body: updateCitySchema }),
  updateCityController,
);

citiesRouter.patch(
  '/:id/deactivate',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: cityIdParamsSchema }),
  deactivateCityController,
);
