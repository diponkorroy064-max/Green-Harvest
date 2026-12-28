import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui';

export function SiteFooter() {
  const tFooter = useTranslations('Footer');
  const tHome = useTranslations('Home');

  return (
    <footer className="mt-auto border-t border-line bg-brand-950 text-brand-50">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white">{tFooter('aboutTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-100/80">{tFooter('aboutText')}</p>
        </div>

        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">{tFooter('citiesTitle')}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="brand">{tHome('cities.dhaka')}</Badge>
            <Badge variant="brand">{tHome('cities.rajshahi')}</Badge>
            <Badge variant="brand">{tHome('cities.chattogram')}</Badge>
          </div>
        </div>

        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">{tFooter('paymentTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-100/80">{tFooter('paymentText')}</p>
        </div>
      </div>

      <div className="border-t border-brand-900">
        <div className="mx-auto max-w-6xl px-4 py-4 text-center text-xs text-brand-200/75 sm:px-6">
          {tFooter('copyright')}
        </div>
      </div>
    </footer>
  );
}
