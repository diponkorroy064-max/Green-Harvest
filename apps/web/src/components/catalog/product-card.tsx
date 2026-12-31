'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import type { AppDispatch } from '@/store';
import { addToCart } from '@/store/cart-slice';

export interface ProductCardItem {
  id: string;
  title: string;
  titleBn: string;
  unitPrice: string;
  effectiveUnitPrice: string;
  discountPercent: number | null;
  unit: string;
  stockQuantity: string;
  grade: string;
  harvestDate: string;
  category: {
    name: string;
    nameBn: string;
  };
  farmer: {
    farmName: string | null;
    district: string | null;
    name?: string;
  };
  cities: Array<{
    id: string;
    name: string;
    nameBn: string;
  }>;
  images: Array<{
    id: string;
    url: string;
    isPrimary: boolean;
  }>;
}

export interface ProductCardProps {
  product: ProductCardItem;
}

export function ProductCard({ product }: ProductCardProps) {
  const tCatalog = useTranslations('Catalog');
  const tHome = useTranslations('Home.sections');
  const locale = useLocale();
  const isBn = locale === 'bn';

  const dispatch = useDispatch<AppDispatch>();
  const [added, setAdded] = useState(false);

  const primaryImage = product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;
  const displayTitle = isBn ? product.titleBn : product.title;
  const displayCat = isBn ? product.category.nameBn : product.category.name;
  const maxStock = Number(product.stockQuantity);
  const hasDiscount = product.discountPercent !== null;

  const handleAddToCart = () => {
    if (!Number.isFinite(maxStock) || maxStock <= 0) {
      return;
    }

    dispatch(
      addToCart({
        productId: product.id,
        title: product.title,
        titleBn: product.titleBn,
        unitPrice: product.effectiveUnitPrice,
        unit: product.unit,
        quantity: Math.min(1, maxStock),
        maxStock,
        imageUrl: primaryImage?.url ?? null,
        cityIds: product.cities.map((c) => c.id),
      }),
    );

    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <Card className="flex flex-col overflow-hidden">
      <Link
        href={`/products/${product.id}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-brand-50"
      >
        {primaryImage ? (
          <img
            src={primaryImage.url}
            alt={displayTitle}
            width={800}
            height={600}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-200 hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-brand-700/40">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="h-12 w-12"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11 20A7 7 0 0 1 4 13C4 7 11 4 20 4c0 9-3 16-9 16Zm0 0V11"
              />
            </svg>
          </div>
        )}

        {product.discountPercent !== null ? (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white shadow-xs">
            {tHome('discountBadge', { percent: product.discountPercent })}
          </span>
        ) : null}
      </Link>

      <CardHeader className="flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="brand">{displayCat}</Badge>
          <Badge variant="neutral">{tCatalog('gradeLabel', { grade: product.grade })}</Badge>
        </div>
        <CardTitle className="mt-1.5 line-clamp-1 text-base">
          <Link href={`/products/${product.id}`} className="hover:text-brand-800 hover:underline">
            {displayTitle}
          </Link>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <p className="text-lg font-bold text-brand-800">
            {tCatalog('pricePerUnit', {
              price: product.effectiveUnitPrice,
              unit: product.unit,
            })}
          </p>
          {hasDiscount ? (
            <span className="text-xs text-ink-muted line-through">৳{product.unitPrice}</span>
          ) : null}
        </div>
        <p className="truncate text-xs text-ink-muted">
          {product.farmer.farmName ?? product.farmer.name ?? ''}
          {product.farmer.district ? ` · ${product.farmer.district}` : ''}
        </p>
      </CardContent>

      <CardFooter>
        <Button
          type="button"
          size="sm"
          variant={added ? 'outline' : 'primary'}
          className="w-full"
          disabled={maxStock <= 0}
          onClick={handleAddToCart}
        >
          {added ? tHome('addedToCart') : tHome('addToCart')}
        </Button>
      </CardFooter>
    </Card>
  );
}
