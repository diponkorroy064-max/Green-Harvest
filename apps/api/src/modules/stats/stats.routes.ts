import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { getAdminStatsSummaryController } from './stats.controller.js';

export const statsRouter: ExpressRouter = Router();

statsRouter.get('/summary', requireAuth, requireRole('ADMIN'), getAdminStatsSummaryController);
