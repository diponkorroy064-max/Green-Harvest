import { useTranslations } from 'next-intl';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { SectionHeader } from './section-header';

const REASONS = [
  { id: 'approved', titleKey: 'card1Title' as const, descKey: 'card1Desc' as const },
  { id: 'freshness', titleKey: 'card2Title' as const, descKey: 'card2Desc' as const },
  { id: 'cod', titleKey: 'card3Title' as const, descKey: 'card3Desc' as const },
  { id: 'payouts', titleKey: 'card4Title' as const, descKey: 'card4Desc' as const },
] as const;

export function HomeWhySection() {
  const t = useTranslations('Home.whyGreenHarvest');

  return (
    <section className="mt-12 sm:mt-14">
      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {REASONS.map((reason) => (
          <Card key={reason.id} className="h-full">
            <CardHeader>
              <CardTitle className="text-base">{t(reason.titleKey)}</CardTitle>
              <CardDescription>{t(reason.descKey)}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </section>
  );
}
