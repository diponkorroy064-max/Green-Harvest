import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui';
import { Link } from '@/i18n/navigation';

const FOOTER_CATEGORIES = [
  { slug: 'vegetables', key: 'vegetables' as const },
  { slug: 'fruits', key: 'fruits' as const },
  { slug: 'rice-grains', key: 'riceGrains' as const },
  { slug: 'spices-herbs', key: 'spicesHerbs' as const },
  { slug: 'dairy-honey', key: 'dairyHoney' as const },
] as const;

export function SiteFooter() {
  const tFooter = useTranslations('Footer');
  const tHome = useTranslations('Home');

  return (
    <footer className="mt-auto border-t border-line bg-brand-950 text-brand-50">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white">{tFooter('aboutTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-100/80">{tFooter('aboutText')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant="brand">{tHome('cities.dhaka')}</Badge>
            <Badge variant="brand">{tHome('cities.rajshahi')}</Badge>
            <Badge variant="brand">{tHome('cities.chattogram')}</Badge>
          </div>
        </div>

        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">{tFooter('marketplaceTitle')}</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            <li>
              <Link
                href="/products"
                className="text-brand-100/85 transition-colors hover:text-white hover:underline"
              >
                {tFooter('allProductsLink')}
              </Link>
            </li>
            <li>
              <Link
                href="/products?onSale=true"
                className="text-brand-100/85 transition-colors hover:text-white hover:underline"
              >
                {tFooter('dealsLink')}
              </Link>
            </li>
            <li>
              <Link
                href="/#faq"
                className="text-brand-100/85 transition-colors hover:text-white hover:underline"
              >
                {tFooter('faqLink')}
              </Link>
            </li>
            <li>
              <Link
                href="/about"
                className="text-brand-100/85 transition-colors hover:text-white hover:underline"
              >
                {tFooter('aboutLink')}
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="text-brand-100/85 transition-colors hover:text-white hover:underline"
              >
                {tFooter('contactLink')}
              </Link>
            </li>
            <li>
              <Link
                href="/register?role=FARMER"
                className="text-brand-100/85 transition-colors hover:text-white hover:underline"
              >
                {tFooter('joinFarmerLink')}
              </Link>
            </li>
          </ul>
        </div>

        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">{tFooter('categoriesTitle')}</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {FOOTER_CATEGORIES.map((cat) => (
              <li key={cat.slug}>
                <Link
                  href={`/products?category=${cat.slug}`}
                  className="text-brand-100/85 transition-colors hover:text-white hover:underline"
                >
                  {tFooter(`categories.${cat.key}`)}
                </Link>
              </li>
            ))}
          </ul>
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
