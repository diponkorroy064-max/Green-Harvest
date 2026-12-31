'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/catalog/product-card';
import type { HomeProduct } from '@/lib/home-api';

export interface DealCardProps {
  product: HomeProduct;
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  return days > 0 ? `${days}d ${hh}h ${mm}m ${ss}s` : `${hh}h ${mm}m ${ss}s`;
}

export function DealCard({ product }: DealCardProps) {
  const t = useTranslations('Home.sections');
  const [nowMs, setNowMs] = useState<number | null>(null);

  const endsAtMs = product.discountEndsAt ? new Date(product.discountEndsAt).getTime() : null;

  useEffect(() => {
    setNowMs(Date.now());
    if (endsAtMs === null) {
      return;
    }
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= endsAtMs) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [endsAtMs]);

  const remainingMs = nowMs !== null && endsAtMs !== null ? endsAtMs - nowMs : null;
  const isEnded = remainingMs !== null && remainingMs <= 0;

  const effectiveProduct: HomeProduct = isEnded
    ? {
        ...product,
        discountPercent: null,
        discountEndsAt: null,
        effectiveUnitPrice: product.unitPrice,
      }
    : product;

  return (
    <div className="flex flex-col gap-1.5">
      <ProductCard product={effectiveProduct} />
      {remainingMs !== null && remainingMs > 0 && effectiveProduct.discountPercent !== null ? (
        <div
          aria-live="off"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-center text-xs font-semibold text-amber-900 tabular-nums"
        >
          {t('dealEndsIn', { time: formatRemaining(remainingMs) })}
        </div>
      ) : null}
    </div>
  );
}
