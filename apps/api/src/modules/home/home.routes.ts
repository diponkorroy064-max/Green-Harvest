import { Router, type Router as ExpressRouter } from 'express';
import { validate } from '../../middleware/validate.js';
import { getHomeController } from './home.controller.js';
import { homeQuerySchema } from './home.schema.js';

export const homeRouter: ExpressRouter = Router();

homeRouter.get('/', validate({ query: homeQuerySchema }), getHomeController);
