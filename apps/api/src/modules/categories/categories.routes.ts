import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createCategoryController,
  deactivateCategoryController,
  listPublicCategoriesController,
  updateCategoryController,
} from './categories.controller.js';
import {
  categoryIdParamsSchema,
  createCategorySchema,
  updateCategorySchema,
} from './categories.schema.js';

export const categoriesRouter: ExpressRouter = Router();

categoriesRouter.get('/', listPublicCategoriesController);

categoriesRouter.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validate({ body: createCategorySchema }),
  createCategoryController,
);

categoriesRouter.patch(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: categoryIdParamsSchema, body: updateCategorySchema }),
  updateCategoryController,
);

categoriesRouter.patch(
  '/:id/deactivate',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: categoryIdParamsSchema }),
  deactivateCategoryController,
);
