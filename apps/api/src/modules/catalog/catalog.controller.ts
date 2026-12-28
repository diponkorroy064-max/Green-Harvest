import type { Request, Response } from 'express';
import type { CatalogIdParams, CatalogListQuery } from './catalog.schema.js';
import { getCatalogProductById, listCatalogProducts } from './catalog.service.js';

export async function listCatalogController(req: Request, res: Response): Promise<void> {
  const query = req.validated?.query as CatalogListQuery;
  const result = await listCatalogProducts(query);
  res.status(200).json(result);
}

export async function getCatalogItemController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as CatalogIdParams;
  const product = await getCatalogProductById(id);
  res.status(200).json({ product });
}
