import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/ui';
import { Link } from '@/i18n/navigation';

export default function LocaleNotFoundPage() {
  const t = useTranslations('NotFound');

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-16 sm:px-6">
      <EmptyState
        title={t('title')}
        description={t('description')}
        action={
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800"
          >
            {t('backHome')}
          </Link>
        }
      />
    </main>
  );
}
