import type { Request, Response } from 'express';
import { getOpenApiDocument, renderSwaggerUiHtml } from './docs.service.js';

const DOCS_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://unpkg.com",
  "style-src 'self' 'unsafe-inline' https://unpkg.com",
  "img-src 'self' data: https://unpkg.com",
  "font-src 'self' data: https://unpkg.com",
  "connect-src 'self'",
].join('; ');

export function getOpenApiSpecController(_req: Request, res: Response): void {
  const document = getOpenApiDocument();
  res.status(200).json(document);
}

export function getSwaggerUiController(_req: Request, res: Response): void {
  res.setHeader('Content-Security-Policy', DOCS_CSP);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(renderSwaggerUiHtml('/api/docs/openapi.json'));
}
