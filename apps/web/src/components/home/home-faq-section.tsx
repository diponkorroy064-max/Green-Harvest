'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState, type KeyboardEvent } from 'react';
import { SectionHeader } from './section-header';

const FAQ_KEYS = [
  { id: 'ordering', q: 'q1' as const, a: 'a1' as const },
  { id: 'cities', q: 'q2' as const, a: 'a2' as const },
  { id: 'cod', q: 'q3' as const, a: 'a3' as const },
  { id: 'freshness', q: 'q4' as const, a: 'a4' as const },
  { id: 'cancellation', q: 'q5' as const, a: 'a5' as const },
  { id: 'reviews', q: 'q6' as const, a: 'a6' as const },
  { id: 'farmer', q: 'q7' as const, a: 'a7' as const },
] as const;

export function HomeFaqSection() {
  const t = useTranslations('Home.faq');
  const tItems = useTranslations('Home.faq.items');

  const [openId, setOpenId] = useState<string | null>(FAQ_KEYS[0].id);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleToggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLButtonElement>) => {
    const count = FAQ_KEYS.length;
    let nextIndex: number | null = null;

    if (e.key === 'ArrowDown') {
      nextIndex = (index + 1) % count;
    } else if (e.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <section id="faq" className="mt-12 scroll-mt-20 sm:mt-14">
      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-card">
        {FAQ_KEYS.map((item, idx) => {
          const isOpen = openId === item.id;
          const buttonId = `faq-trigger-${item.id}`;
          const panelId = `faq-panel-${item.id}`;

          return (
            <div key={item.id}>
              <h3>
                <button
                  ref={(el) => {
                    buttonRefs.current[idx] = el;
                  }}
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => handleToggle(item.id)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left text-sm font-semibold text-ink transition-colors hover:bg-brand-50/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:px-6 sm:text-base"
                >
                  <span>{tItems(item.q)}</span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 text-lg font-bold text-brand-700 transition-transform duration-150 ${
                      isOpen ? 'rotate-45' : ''
                    }`}
                  >
                    +
                  </span>
                </button>
              </h3>
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                hidden={!isOpen}
                className="px-4 pb-4 text-sm leading-relaxed text-ink-muted sm:px-6 sm:pb-5"
              >
                {tItems(item.a)}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
