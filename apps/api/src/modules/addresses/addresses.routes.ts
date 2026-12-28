import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createAddressController,
  deleteAddressController,
  getAddressController,
  listAddressesController,
  updateAddressController,
} from './addresses.controller.js';
import {
  addressIdParamsSchema,
  createAddressSchema,
  updateAddressSchema,
} from './addresses.schema.js';

export const addressesRouter: ExpressRouter = Router();

addressesRouter.use(requireAuth, requireRole('CONSUMER'));

addressesRouter.get('/', listAddressesController);

addressesRouter.get('/:id', validate({ params: addressIdParamsSchema }), getAddressController);

addressesRouter.post('/', validate({ body: createAddressSchema }), createAddressController);

addressesRouter.patch(
  '/:id',
  validate({ params: addressIdParamsSchema, body: updateAddressSchema }),
  updateAddressController,
);

addressesRouter.delete(
  '/:id',
  validate({ params: addressIdParamsSchema }),
  deleteAddressController,
);
