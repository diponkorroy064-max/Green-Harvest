import type { Request, Response } from 'express';
import { AppError } from '../../lib/app-error.js';
import type {
  CreateProductInput,
  ListOwnProductsQuery,
  ProductIdParams,
  ProductImageParams,
  RejectProductInput,
  SetProductDiscountInput,
  ToggleProductFeaturedInput,
  UpdateProductInput,
} from './products.schema.js';
import {
  approveProduct,
  archiveFarmerProduct,
  createFarmerProduct,
  deleteProductImage,
  getFarmerProductById,
  listApprovedProducts,
  listFarmerProducts,
  listPendingProducts,
  rejectProduct,
  setFarmerProductDiscount,
  toggleProductFeatured,
  updateFarmerProduct,
  uploadProductImage,
} from './products.service.js';

export async function createFarmerProductController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const input = req.validated?.body as CreateProductInput;
  const product = await createFarmerProduct(req.auth.userId, input);
  res.status(201).json({ product });
}

export async function listFarmerProductsController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const query = (req.validated?.query as ListOwnProductsQuery | undefined) ?? {};
  const products = await listFarmerProducts(req.auth.userId, query);
  res.status(200).json({ products });
}

export async function getFarmerProductController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id } = req.validated?.params as ProductIdParams;
  const product = await getFarmerProductById(req.auth.userId, id);
  res.status(200).json({ product });
}

export async function updateFarmerProductController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id } = req.validated?.params as ProductIdParams;
  const input = req.validated?.body as UpdateProductInput;
  const product = await updateFarmerProduct(req.auth.userId, id, input);
  res.status(200).json({ product });
}

export async function setFarmerProductDiscountController(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id } = req.validated?.params as ProductIdParams;
  const input = req.validated?.body as SetProductDiscountInput;
  const product = await setFarmerProductDiscount(req.auth.userId, id, input);
  res.status(200).json({ product });
}

export async function archiveFarmerProductController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id } = req.validated?.params as ProductIdParams;
  const product = await archiveFarmerProduct(req.auth.userId, id);
  res.status(200).json({ product });
}

export async function uploadProductImageController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  if (!req.file) {
    throw AppError.badRequest('Image file is required under field name "image"');
  }
  const { id } = req.validated?.params as ProductIdParams;
  const image = await uploadProductImage(req.auth.userId, id, req.file.buffer);
  res.status(201).json({ image });
}

export async function deleteProductImageController(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }
  const { id, imageId } = req.validated?.params as ProductImageParams;
  const result = await deleteProductImage(req.auth.userId, id, imageId);
  res.status(200).json(result);
}

export async function listPendingProductsController(_req: Request, res: Response): Promise<void> {
  const products = await listPendingProducts();
  res.status(200).json({ products });
}

export async function approveProductController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as ProductIdParams;
  const product = await approveProduct(id);
  res.status(200).json({ product });
}

export async function rejectProductController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as ProductIdParams;
  const input = req.validated?.body as RejectProductInput;
  const product = await rejectProduct(id, input);
  res.status(200).json({ product });
}

export async function listApprovedProductsController(_req: Request, res: Response): Promise<void> {
  const products = await listApprovedProducts();
  res.status(200).json({ products });
}

export async function toggleProductFeaturedController(req: Request, res: Response): Promise<void> {
  const { id } = req.validated?.params as ProductIdParams;
  const input = req.validated?.body as ToggleProductFeaturedInput;
  const product = await toggleProductFeatured(id, input);
  res.status(200).json({ product });
}
