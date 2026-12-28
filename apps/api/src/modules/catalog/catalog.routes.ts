import { Router, type Router as ExpressRouter } from 'express';
import { validate } from '../../middleware/validate.js';
import { getCatalogItemController, listCatalogController } from './catalog.controller.js';
import { catalogIdParamsSchema, catalogListQuerySchema } from './catalog.schema.js';

export const catalogRouter: ExpressRouter = Router();

catalogRouter.get('/', validate({ query: catalogListQuerySchema }), listCatalogController);

catalogRouter.get('/:id', validate({ params: catalogIdParamsSchema }), getCatalogItemController);
