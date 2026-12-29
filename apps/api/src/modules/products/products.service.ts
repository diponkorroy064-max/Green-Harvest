import { Prisma, ProductStatus } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { deleteCloudinaryAsset, uploadWebpBufferToCloudinary } from '../../lib/cloudinary.js';
import { processProductImageToWebp } from '../../lib/image-processor.js';
import { prisma } from '../../lib/prisma.js';
import { invalidateCatalogCache } from '../catalog/catalog.service.js';

export const MAX_PRODUCT_IMAGES = 4;

export interface ProductImageDto {
  id: string;
  productId: string;
  url: string;
  publicId: string;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: Date;
}
import type {
  CreateProductInput,
  ListOwnProductsQuery,
  RejectProductInput,
  SetProductDiscountInput,
  ToggleProductFeaturedInput,
  UpdateProductInput,
} from './products.schema.js';

export interface ProductDto {
  id: string;
  farmerId: string;
  categoryId: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  unitPrice: string;
  unit: string;
  stockQuantity: string;
  grade: string;
  harvestDate: string;
  shelfLifeDays: number;
  discountPercent: number | null;
  discountEndsAt: string | null;
  isFeatured: boolean;
  status: ProductStatus;
  rejectionReason: string | null;
  category: {
    id: string;
    name: string;
    nameBn: string;
    slug: string;
  };
  cities: Array<{
    id: string;
    name: string;
    nameBn: string;
  }>;
  images: Array<{
    id: string;
    url: string;
    sortOrder: number;
    isPrimary: boolean;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const PRODUCT_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      nameBn: true,
      slug: true,
    },
  },
  cities: {
    select: {
      city: {
        select: {
          id: true,
          name: true,
          nameBn: true,
        },
      },
    },
  },
  images: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      url: true,
      sortOrder: true,
      isPrimary: true,
    },
  },
} as const;

type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof PRODUCT_INCLUDE;
}>;

function toProductDto(product: ProductWithRelations): ProductDto {
  return {
    id: product.id,
    farmerId: product.farmerId,
    categoryId: product.categoryId,
    title: product.title,
    titleBn: product.titleBn,
    description: product.description,
    descriptionBn: product.descriptionBn,
    unitPrice: product.unitPrice.toFixed(2),
    unit: product.unit,
    stockQuantity: product.stockQuantity.toFixed(3),
    grade: product.grade,
    harvestDate: product.harvestDate.toISOString().slice(0, 10),
    shelfLifeDays: product.shelfLifeDays,
    discountPercent: product.discountPercent,
    discountEndsAt: product.discountEndsAt ? product.discountEndsAt.toISOString() : null,
    isFeatured: product.isFeatured,
    status: product.status,
    rejectionReason: product.rejectionReason,
    category: product.category,
    cities: product.cities.map((pc) => pc.city),
    images: product.images,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

async function assertActiveCategory(categoryId: string): Promise<void> {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, isActive: true },
    select: { id: true },
  });
  if (!category) {
    throw AppError.badRequest('Selected category does not exist or is inactive');
  }
}

async function assertActiveCities(cityIds: readonly string[]): Promise<void> {
  const cities = await prisma.city.findMany({
    where: { id: { in: [...cityIds] }, isActive: true },
    select: { id: true },
  });
  if (cities.length !== cityIds.length) {
    throw AppError.badRequest('One or more selected sale cities are invalid or inactive');
  }
}

export async function createFarmerProduct(
  farmerId: string,
  input: CreateProductInput,
): Promise<ProductDto> {
  await assertActiveCategory(input.categoryId);
  await assertActiveCities(input.cityIds);

  const created = await prisma.product.create({
    data: {
      farmerId,
      categoryId: input.categoryId,
      title: input.title,
      titleBn: input.titleBn,
      description: input.description,
      descriptionBn: input.descriptionBn,
      unitPrice: input.unitPrice.toFixed(2),
      unit: input.unit,
      stockQuantity: input.stockQuantity.toFixed(3),
      grade: input.grade,
      harvestDate: input.harvestDate,
      shelfLifeDays: input.shelfLifeDays,
      status: ProductStatus.PENDING,
      cities: {
        create: input.cityIds.map((cityId) => ({ cityId })),
      },
    },
    include: PRODUCT_INCLUDE,
  });

  await invalidateCatalogCache();
  return toProductDto(created);
}

export async function listFarmerProducts(
  farmerId: string,
  query: ListOwnProductsQuery,
): Promise<ProductDto[]> {
  const products = await prisma.product.findMany({
    where: {
      farmerId,
      ...(query.status !== undefined ? { status: query.status } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: PRODUCT_INCLUDE,
  });

  return products.map(toProductDto);
}

export async function getFarmerProductById(
  farmerId: string,
  productId: string,
): Promise<ProductDto> {
  const product = await prisma.product.findFirst({
    where: { id: productId, farmerId },
    include: PRODUCT_INCLUDE,
  });

  if (!product) {
    throw AppError.notFound('Product not found');
  }

  return toProductDto(product);
}

export async function updateFarmerProduct(
  farmerId: string,
  productId: string,
  input: UpdateProductInput,
): Promise<ProductDto> {
  const existing = await prisma.product.findFirst({
    where: { id: productId, farmerId },
    select: {
      id: true,
      title: true,
      titleBn: true,
      unitPrice: true,
      status: true,
    },
  });

  if (!existing) {
    throw AppError.notFound('Product not found');
  }

  if (existing.status === ProductStatus.ARCHIVED) {
    throw AppError.badRequest('Archived products cannot be edited');
  }

  if (input.categoryId !== undefined) {
    await assertActiveCategory(input.categoryId);
  }
  if (input.cityIds !== undefined) {
    await assertActiveCities(input.cityIds);
  }

  const priceChanged =
    input.unitPrice !== undefined && input.unitPrice.toFixed(2) !== existing.unitPrice.toFixed(2);
  const titleChanged =
    (input.title !== undefined && input.title !== existing.title) ||
    (input.titleBn !== undefined && input.titleBn !== existing.titleBn);
  const requiresReapproval = priceChanged || titleChanged;

  const updated = await prisma.$transaction(async (tx) => {
    if (input.cityIds !== undefined) {
      await tx.productCity.deleteMany({ where: { productId } });
      await tx.productCity.createMany({
        data: input.cityIds.map((cityId) => ({ productId, cityId })),
      });
    }

    return tx.product.update({
      where: { id: productId },
      data: {
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.titleBn !== undefined ? { titleBn: input.titleBn } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.descriptionBn !== undefined ? { descriptionBn: input.descriptionBn } : {}),
        ...(input.unitPrice !== undefined ? { unitPrice: input.unitPrice.toFixed(2) } : {}),
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(input.stockQuantity !== undefined
          ? { stockQuantity: input.stockQuantity.toFixed(3) }
          : {}),
        ...(input.grade !== undefined ? { grade: input.grade } : {}),
        ...(input.harvestDate !== undefined ? { harvestDate: input.harvestDate } : {}),
        ...(input.shelfLifeDays !== undefined ? { shelfLifeDays: input.shelfLifeDays } : {}),
        ...(requiresReapproval ? { status: ProductStatus.PENDING, rejectionReason: null } : {}),
      },
      include: PRODUCT_INCLUDE,
    });
  });

  await invalidateCatalogCache();
  return toProductDto(updated);
}

export async function setFarmerProductDiscount(
  farmerId: string,
  productId: string,
  input: SetProductDiscountInput,
): Promise<ProductDto> {
  const existing = await prisma.product.findFirst({
    where: { id: productId, farmerId },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw AppError.notFound('Product not found');
  }

  if (existing.status === ProductStatus.ARCHIVED) {
    throw AppError.badRequest('Cannot set a discount on an archived product');
  }

  const updated = await prisma.product.update({
    where: { id: productId },
    data:
      input.discountPercent === null
        ? { discountPercent: null, discountEndsAt: null }
        : {
            discountPercent: input.discountPercent,
            discountEndsAt: input.discountEndsAt ?? null,
          },
    include: PRODUCT_INCLUDE,
  });

  await invalidateCatalogCache();
  return toProductDto(updated);
}

export async function archiveFarmerProduct(
  farmerId: string,
  productId: string,
): Promise<ProductDto> {
  const existing = await prisma.product.findFirst({
    where: { id: productId, farmerId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound('Product not found');
  }

  const archived = await prisma.product.update({
    where: { id: productId },
    data: { status: ProductStatus.ARCHIVED },
    include: PRODUCT_INCLUDE,
  });

  await invalidateCatalogCache();
  return toProductDto(archived);
}

export async function uploadProductImage(
  farmerId: string,
  productId: string,
  fileBuffer: Buffer,
): Promise<ProductImageDto> {
  const product = await prisma.product.findFirst({
    where: { id: productId, farmerId },
    select: {
      id: true,
      status: true,
      images: {
        orderBy: { sortOrder: 'asc' },
        select: { id: true, sortOrder: true },
      },
    },
  });

  if (!product) {
    throw AppError.notFound('Product not found');
  }

  if (product.status === ProductStatus.ARCHIVED) {
    throw AppError.badRequest('Cannot upload images to an archived product');
  }

  if (product.images.length >= MAX_PRODUCT_IMAGES) {
    throw AppError.badRequest(`A product can have at most ${MAX_PRODUCT_IMAGES} images`);
  }

  const webpBuffer = await processProductImageToWebp(fileBuffer);
  const uploaded = await uploadWebpBufferToCloudinary(webpBuffer);

  const maxSortOrder = product.images.reduce((max, img) => Math.max(max, img.sortOrder), -1);

  try {
    const createdImage = await prisma.productImage.create({
      data: {
        productId: product.id,
        url: uploaded.url,
        publicId: uploaded.publicId,
        sortOrder: maxSortOrder + 1,
        isPrimary: product.images.length === 0,
      },
      select: {
        id: true,
        productId: true,
        url: true,
        publicId: true,
        sortOrder: true,
        isPrimary: true,
        createdAt: true,
      },
    });
    await invalidateCatalogCache();
    return createdImage;
  } catch (err: unknown) {
    await deleteCloudinaryAsset(uploaded.publicId).catch(() => undefined);
    throw err;
  }
}

export async function deleteProductImage(
  farmerId: string,
  productId: string,
  imageId: string,
): Promise<{ deletedImageId: string }> {
  const image = await prisma.productImage.findFirst({
    where: {
      id: imageId,
      productId,
      product: { farmerId },
    },
    select: {
      id: true,
      publicId: true,
      isPrimary: true,
    },
  });

  if (!image) {
    throw AppError.notFound('Product image not found');
  }

  await deleteCloudinaryAsset(image.publicId);

  await prisma.$transaction(async (tx) => {
    await tx.productImage.delete({ where: { id: image.id } });

    if (image.isPrimary) {
      const nextImage = await tx.productImage.findFirst({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
        select: { id: true },
      });

      if (nextImage) {
        await tx.productImage.update({
          where: { id: nextImage.id },
          data: { isPrimary: true },
        });
      }
    }
  });

  await invalidateCatalogCache();
  return { deletedImageId: image.id };
}

export interface PendingProductDto extends ProductDto {
  farmer: {
    id: string;
    name: string;
    email: string;
    farmName: string | null;
    district: string | null;
  };
}

export async function listPendingProducts(): Promise<PendingProductDto[]> {
  const products = await prisma.product.findMany({
    where: { status: ProductStatus.PENDING },
    orderBy: { createdAt: 'asc' },
    include: {
      ...PRODUCT_INCLUDE,
      farmer: {
        select: {
          id: true,
          name: true,
          email: true,
          farmerProfile: {
            select: {
              farmName: true,
              district: true,
            },
          },
        },
      },
    },
  });

  return products.map((product) => ({
    ...toProductDto(product),
    farmer: {
      id: product.farmer.id,
      name: product.farmer.name,
      email: product.farmer.email,
      farmName: product.farmer.farmerProfile?.farmName ?? null,
      district: product.farmer.farmerProfile?.district ?? null,
    },
  }));
}

export async function approveProduct(productId: string): Promise<ProductDto> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw AppError.notFound('Product not found');
  }

  if (existing.status !== ProductStatus.PENDING) {
    throw AppError.conflict(
      `Only PENDING products can be approved (current status: ${existing.status})`,
    );
  }

  const updated = await prisma.product.updateMany({
    where: { id: productId, status: ProductStatus.PENDING },
    data: {
      status: ProductStatus.APPROVED,
      rejectionReason: null,
    },
  });

  if (updated.count === 0) {
    throw AppError.conflict('Only PENDING products can be approved');
  }

  const product = await prisma.product.findUniqueOrThrow({
    where: { id: productId },
    include: PRODUCT_INCLUDE,
  });

  await invalidateCatalogCache();
  return toProductDto(product);
}

export async function rejectProduct(
  productId: string,
  input: RejectProductInput,
): Promise<ProductDto> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw AppError.notFound('Product not found');
  }

  if (existing.status !== ProductStatus.PENDING) {
    throw AppError.conflict(
      `Only PENDING products can be rejected (current status: ${existing.status})`,
    );
  }

  const updated = await prisma.product.updateMany({
    where: { id: productId, status: ProductStatus.PENDING },
    data: {
      status: ProductStatus.REJECTED,
      rejectionReason: input.reason,
    },
  });

  if (updated.count === 0) {
    throw AppError.conflict('Only PENDING products can be rejected');
  }

  const product = await prisma.product.findUniqueOrThrow({
    where: { id: productId },
    include: PRODUCT_INCLUDE,
  });

  await invalidateCatalogCache();
  return toProductDto(product);
}

export async function listApprovedProducts(): Promise<PendingProductDto[]> {
  const products = await prisma.product.findMany({
    where: { status: ProductStatus.APPROVED },
    orderBy: [{ isFeatured: 'desc' }, { updatedAt: 'desc' }],
    include: {
      ...PRODUCT_INCLUDE,
      farmer: {
        select: {
          id: true,
          name: true,
          email: true,
          farmerProfile: {
            select: {
              farmName: true,
              district: true,
            },
          },
        },
      },
    },
  });

  return products.map((product) => ({
    ...toProductDto(product),
    farmer: {
      id: product.farmer.id,
      name: product.farmer.name,
      email: product.farmer.email,
      farmName: product.farmer.farmerProfile?.farmName ?? null,
      district: product.farmer.farmerProfile?.district ?? null,
    },
  }));
}

export async function toggleProductFeatured(
  productId: string,
  input: ToggleProductFeaturedInput,
): Promise<ProductDto> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw AppError.notFound('Product not found');
  }

  if (existing.status !== ProductStatus.APPROVED) {
    throw AppError.conflict(
      `Only APPROVED products can be featured (current status: ${existing.status})`,
    );
  }

  const updated = await prisma.product.updateMany({
    where: { id: productId, status: ProductStatus.APPROVED },
    data: { isFeatured: input.isFeatured },
  });

  if (updated.count === 0) {
    throw AppError.conflict('Only APPROVED products can be featured');
  }

  const product = await prisma.product.findUniqueOrThrow({
    where: { id: productId },
    include: PRODUCT_INCLUDE,
  });

  await invalidateCatalogCache();
  return toProductDto(product);
}
