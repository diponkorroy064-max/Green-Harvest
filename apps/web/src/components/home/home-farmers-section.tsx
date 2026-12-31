import { useTranslations } from 'next-intl';
import { Badge, Card, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import type { HomeFarmer } from '@/lib/home-api';
import { SectionHeader } from './section-header';

export interface HomeFarmersSectionProps {
  farmers: HomeFarmer[];
}

export function HomeFarmersSection({ farmers }: HomeFarmersSectionProps) {
  const t = useTranslations('Home.sections');

  if (farmers.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 sm:mt-12">
      <SectionHeader title={t('farmersTitle')} subtitle={t('farmersSubtitle')} />

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {farmers.map((farmer) => (
          <Card key={`${farmer.farmName}-${farmer.district}`}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{farmer.farmName}</CardTitle>
                {farmer.isDemo ? <Badge variant="neutral">{t('demoBadge')}</Badge> : null}
              </div>
              <CardDescription>{farmer.district}</CardDescription>
              <div className="mt-2">
                <Badge variant="brand">
                  {t('farmerProductCount', { count: farmer.productCount })}
                </Badge>
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>
    </section>
  );
}
