import type { Request, Response } from 'express';
import type {
  CategoryIdParams,
  CreateCategoryInput,
  UpdateCategoryInput,
} from './categories.schema.js';
import {
  createCategory,
  deactivateCategory,
  listPublicCategories,
  updateCategory,
} from './categories.service.js';

export async function listPublicCategoriesController(_req: Request, res: Response): Promise<void> {
  const categories = await listPublicCategories();
  res.status(200).json({ categories });
}

export async function createCategoryController(req: Request, res: Response): Promise<void> {
  const input = req.validated?.body as CreateCategoryInput;
  const category = await createCategory(input);
  res.status(201).json({ category });
}

export async function updateCategoryController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as CategoryIdParams;
  const input = req.validated?.body as UpdateCategoryInput;
  const category = await updateCategory(id, input);
  res.status(200).json({ category });
}

export async function deactivateCategoryController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as CategoryIdParams;
  const category = await deactivateCategory(id);
  res.status(200).json({ category });
}
