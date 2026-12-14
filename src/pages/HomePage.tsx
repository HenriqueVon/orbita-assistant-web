import { useUser } from '@/auth/auth-context';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { useT } from '@/i18n/i18n-context';

// The home page. It greets the user and, as an example of reading data, says how many examples exist. Replace it with
// the overview of your app.
export function HomePage() {
  const t = useT();
  const user = useUser();

  return (
    <>
      <PageHeader title={t('home.title')} description={t('home.description')} />

      <Card className="space-y-3 p-6">
        <p className="text-body-lg text-on-surface">{t('home.greeting', { name: user.name })}</p>
      </Card>
    </>
  );
}
