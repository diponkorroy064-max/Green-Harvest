import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { requireApprovedFarmer } from '../../middleware/require-approved-farmer.js';
import { uploadSingleImage } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import {
  approveProductController,
  archiveFarmerProductController,
  createFarmerProductController,
  deleteProductImageController,
  getFarmerProductController,
  listApprovedProductsController,
  listFarmerProductsController,
  listPendingProductsController,
  rejectProductController,
  setFarmerProductDiscountController,
  toggleProductFeaturedController,
  updateFarmerProductController,
  uploadProductImageController,
} from './products.controller.js';
import {
  createProductSchema,
  listOwnProductsQuerySchema,
  productIdParamsSchema,
  productImageParamsSchema,
  rejectProductSchema,
  setProductDiscountSchema,
  toggleProductFeaturedSchema,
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
  '/mine/:id/discount',
  requireAuth,
  requireApprovedFarmer,
  validate({ params: productIdParamsSchema, body: setProductDiscountSchema }),
  setFarmerProductDiscountController,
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

productsRouter.get('/pending', requireAuth, requireRole('ADMIN'), listPendingProductsController);

productsRouter.get('/approved', requireAuth, requireRole('ADMIN'), listApprovedProductsController);

productsRouter.patch(
  '/:id/approve',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: productIdParamsSchema }),
  approveProductController,
);

productsRouter.patch(
  '/:id/reject',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: productIdParamsSchema, body: rejectProductSchema }),
  rejectProductController,
);

productsRouter.patch(
  '/:id/featured',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: productIdParamsSchema, body: toggleProductFeaturedSchema }),
  toggleProductFeaturedController,
);
