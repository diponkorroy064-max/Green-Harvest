import { useLocale, useTranslations } from 'next-intl';
import { Badge, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import type { HomeReview } from '@/lib/home-api';
import { SectionHeader } from './section-header';

export interface HomeReviewsSectionProps {
  reviews: HomeReview[];
}

export function HomeReviewsSection({ reviews }: HomeReviewsSectionProps) {
  const t = useTranslations('Home.sections');
  const locale = useLocale();
  const isBn = locale === 'bn';

  if (reviews.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 sm:mt-12">
      <SectionHeader title={t('reviewsTitle')} subtitle={t('reviewsSubtitle')} />

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {reviews.map((review) => (
          <Card key={review.id} className="flex flex-col">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <CardTitle className="truncate text-sm">{review.reviewerFirstName}</CardTitle>
                {review.isDemo ? <Badge variant="neutral">{t('demoBadge')}</Badge> : null}
              </div>
              <Badge variant="warning">{'★'.repeat(review.rating)}</Badge>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-2 text-sm">
              {review.comment ? (
                <p className="line-clamp-3 text-ink-muted">{review.comment}</p>
              ) : null}
              <Link
                href={`/products/${review.productId}`}
                className="truncate text-xs font-medium text-brand-800 hover:underline"
              >
                {isBn ? review.productTitleBn : review.productTitle}
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
