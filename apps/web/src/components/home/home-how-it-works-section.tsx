import { useTranslations } from 'next-intl';
import { Badge, Card, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { SectionHeader } from './section-header';

const STEPS = [
  { number: 1, titleKey: 'step1Title' as const, descKey: 'step1Desc' as const },
  { number: 2, titleKey: 'step2Title' as const, descKey: 'step2Desc' as const },
  { number: 3, titleKey: 'step3Title' as const, descKey: 'step3Desc' as const },
  { number: 4, titleKey: 'step4Title' as const, descKey: 'step4Desc' as const },
] as const;

export function HomeHowItWorksSection() {
  const t = useTranslations('Home.howItWorks');

  return (
    <section className="mt-12 sm:mt-14">
      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      <ol className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step) => (
          <li key={step.number} className="min-w-0">
            <Card className="h-full">
              <CardHeader>
                <div>
                  <Badge variant="brand">{t('stepBadge', { number: step.number })}</Badge>
                </div>
                <CardTitle className="mt-2 text-base">{t(step.titleKey)}</CardTitle>
                <CardDescription>{t(step.descKey)}</CardDescription>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}
