'use client';

import { useTranslations } from 'next-intl';
import { ErrorState } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';

export function HomeErrorBanner() {
  const t = useTranslations('Home.sections');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  return (
    <div className="mt-8">
      <ErrorState
        title={t('errorTitle')}
        description={t('errorDescription')}
        retryLabel={tCommon('retry')}
        onRetry={() => router.refresh()}
      />
    </div>
  );
}
