import { Router, type Router as ExpressRouter } from 'express';
import { getOpenApiSpecController, getSwaggerUiController } from './docs.controller.js';

export const docsRouter: ExpressRouter = Router();

docsRouter.get('/', getSwaggerUiController);
docsRouter.get('/openapi.json', getOpenApiSpecController);
