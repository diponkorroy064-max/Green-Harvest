import type { HTMLAttributes } from 'react';

export type BadgeVariant = 'brand' | 'neutral' | 'success' | 'warning' | 'danger';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  brand: 'bg-brand-100 text-brand-900 ring-brand-200',
  neutral: 'bg-stone-100 text-stone-800 ring-stone-200',
  success: 'bg-emerald-100 text-emerald-900 ring-emerald-200',
  warning: 'bg-amber-100 text-amber-900 ring-amber-200',
  danger: 'bg-red-100 text-red-900 ring-red-200',
};

export function Badge({ variant = 'brand', className = '', ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    />
  );
}
