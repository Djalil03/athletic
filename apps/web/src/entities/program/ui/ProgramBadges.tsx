import { useTranslation } from 'react-i18next';
import type { ProgramSummaryDto } from '@/shared/api';
import { Badge } from '@/shared/ui';

/** Goal, level, «3 дня · ~60 мин»: the badges of a catalogue programme. */
export function ProgramBadges({ program: p }: { program: ProgramSummaryDto }) {
  const { t } = useTranslation();
  // «3 дня», or «3 / 6 дней» for a programme with two ways.
  const last = p.daysPerWeek.at(-1);
  const days =
    last === undefined
      ? null
      : `${p.daysPerWeek.join(' / ')} ${t('programs.daysWord', { count: last })}`;
  const length = [days, p.sessionMinutes ? t('programs.minutes', { n: p.sessionMinutes }) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="flex flex-wrap gap-2">
      {p.tier === 'author' && <Badge tone="accent">{t('programs.tierOne.author')}</Badge>}
      {!p.published && <Badge>{t('programs.draftBadge')}</Badge>}
      {p.goal && <Badge>{t(`programs.goal.${p.goal}`)}</Badge>}
      {p.level && <Badge>{t(`programs.level.${p.level}`)}</Badge>}
      {length && <Badge>{length}</Badge>}
    </div>
  );
}
