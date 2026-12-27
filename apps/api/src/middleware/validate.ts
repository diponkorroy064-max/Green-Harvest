import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { type ZodType } from 'zod';
import { AppError } from '../lib/app-error.js';
import type { ValidatedRequestData } from '../types/express.js';

export interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

interface ValidationIssue {
  location: 'body' | 'params' | 'query';
  path: string;
  message: string;
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: ValidationIssue[] = [];
    const parsed: ValidatedRequestData = {};

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (result.success) {
        parsed.body = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: 'body',
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (result.success) {
        parsed.params = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: 'params',
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (schemas.query) {
      // Express 5 makes req.query a read-only getter; store parsed query on req.validated instead.
      const result = schemas.query.safeParse(req.query);
      if (result.success) {
        parsed.query = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: 'query',
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (issues.length > 0) {
      next(AppError.validation('Request validation failed', issues));
      return;
    }

    req.validated = parsed;
    next();
  };
}
