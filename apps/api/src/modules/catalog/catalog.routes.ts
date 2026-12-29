import { Router, type Router as ExpressRouter } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  getCatalogItemController,
  listCatalogController,
  refreshCatalogItemsController,
} from './catalog.controller.js';
import {
  catalogIdParamsSchema,
  catalogListQuerySchema,
  catalogRefreshBodySchema,
} from './catalog.schema.js';

export const catalogRouter: ExpressRouter = Router();

catalogRouter.get('/', validate({ query: catalogListQuerySchema }), listCatalogController);

catalogRouter.post(
  '/refresh',
  validate({ body: catalogRefreshBodySchema }),
  refreshCatalogItemsController,
);

catalogRouter.get('/:id', validate({ params: catalogIdParamsSchema }), getCatalogItemController);
