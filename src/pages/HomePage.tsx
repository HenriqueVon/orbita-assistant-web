import { Link } from 'react-router';
import { useUser } from '@/auth/auth-context';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { useT } from '@/i18n/i18n-context';

// The home page: who is signed in, for which tenant and with which role, and the ways into the products.
export function HomePage() {
  const t = useT();
  const user = useUser();

  return (
    <>
      <PageHeader title={t('home.title')} description={t('home.description')} />

      <Card className="mb-6 space-y-1 p-6">
        <p className="text-body-lg text-on-surface">{t('home.greeting', { name: user.name })}</p>
        <p className="text-body-md text-on-surface-variant">
          {t('home.tenant', { tenant: user.tenant.name })} · {t(`home.role.${user.role}`)}
        </p>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Link to="/office" className="rounded-lg bg-primary-container px-4 py-2.5 text-label-md font-medium text-on-primary hover:bg-primary">{t('home.openOffice')}</Link>
        <Link to="/dev" className="rounded-lg bg-primary-container px-4 py-2.5 text-label-md font-medium text-on-primary hover:bg-primary">{t('home.openDev')}</Link>
        {user.role === 'TENANT_ADMIN' && (
          <Link to="/audit" className="rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-label-md font-medium text-on-surface hover:bg-surface-container-low">{t('home.openAudit')}</Link>
        )}
      </div>
    </>
  );
}
