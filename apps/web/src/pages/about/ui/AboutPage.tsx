import { useTranslation } from 'react-i18next';
import { Card } from '@/shared/ui';

const OPEN_FOOD_FACTS = 'https://world.openfoodfacts.org';
const ODBL = 'https://opendatacommons.org/licenses/odbl/1-0/';

/** «О приложении» (task 041): what Athletic is and whose data it shows — Open Food Facts asks for it. */
export function AboutPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="display m-0">{t('about.title')}</h1>
        <p className="body m-0 text-ink-muted">{t('about.text')}</p>
      </div>
      <Card tone="flat" className="flex flex-col gap-2">
        <h2 className="heading m-0">{t('about.data')}</h2>
        <p className="body m-0">
          {t('about.foods')}{' '}
          <a
            href={OPEN_FOOD_FACTS}
            target="_blank"
            rel="noreferrer"
            className="text-ink underline underline-offset-2"
          >
            Open Food Facts
          </a>
          , {t('about.license')}{' '}
          <a
            href={ODBL}
            target="_blank"
            rel="noreferrer"
            className="text-ink underline underline-offset-2"
          >
            ODbL
          </a>
        </p>
      </Card>
    </div>
  );
}
