import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireApprovedFarmer } from '../../middleware/require-approved-farmer.js';
import { uploadSingleImage } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import {
  archiveFarmerProductController,
  createFarmerProductController,
  deleteProductImageController,
  getFarmerProductController,
  listFarmerProductsController,
  updateFarmerProductController,
  uploadProductImageController,
} from './products.controller.js';
import {
  createProductSchema,
  listOwnProductsQuerySchema,
  productIdParamsSchema,
  productImageParamsSchema,
  updateProductSchema,
} from './products.schema.js';

export const productsRouter: ExpressRouter = Router();

productsRouter.post(
  '/mine',
  requireAuth,
  requireApprovedFarmer,
  validate({ body: createProductSchema }),
  createFarmerProductController,
);

productsRouter.get(
  '/mine',
  requireAuth,
  requireApprovedFarmer,
  validate({ query: listOwnProductsQuerySchema }),
  listFarmerProductsController,
);

productsRouter.get(
  '/mine/:id',
  requireAuth,
  requireApprovedFarmer,
  validate({ params: productIdParamsSchema }),
  getFarmerProductController,
);

productsRouter.patch(
  '/mine/:id',
  requireAuth,
  requireApprovedFarmer,
  validate({ params: productIdParamsSchema, body: updateProductSchema }),
  updateFarmerProductController,
);

productsRouter.patch(
  '/mine/:id/archive',
  requireAuth,
  requireApprovedFarmer,
  validate({ params: productIdParamsSchema }),
  archiveFarmerProductController,
);

productsRouter.post(
  '/mine/:id/images',
  requireAuth,
  requireApprovedFarmer,
  validate({ params: productIdParamsSchema }),
  uploadSingleImage,
  uploadProductImageController,
);

productsRouter.delete(
  '/mine/:id/images/:imageId',
  requireAuth,
  requireApprovedFarmer,
  validate({ params: productImageParamsSchema }),
  deleteProductImageController,
);
