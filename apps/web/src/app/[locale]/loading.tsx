import { useTranslations } from 'next-intl';
import { LoadingState } from '@/components/ui';

export default function LocaleLoading() {
  const tCommon = useTranslations('Common');

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <LoadingState label={tCommon('loading')} />
    </main>
  );
}
