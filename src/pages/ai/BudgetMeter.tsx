import { TriangleAlert } from 'lucide-react';
import type { TeamBudget } from '@/api/ai';
import { Card } from '@/components/Card';
import { useT } from '@/i18n/i18n-context';
import { useFormat } from '@/i18n/use-format';

// The monthly budget of the team of the request: what was used, what is left, and a warning from 80%. The amounts are
// simulated, and the card says so.
export function BudgetMeter({ budget, loading }: { budget: TeamBudget | undefined; loading: boolean }) {
  const t = useT();
  const format = useFormat();

  if (loading) {
    return <p role="status" className="text-body-md text-on-surface-variant">{t('ai.budget.loading')}</p>;
  }

  if (!budget) return null;

  if (budget.limitCents === null || budget.remainingCents === null) {
    return (
      <Card className="flex items-start gap-3 border-error/40 p-4">
        <TriangleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-error" />
        <p role="status" className="text-body-md text-on-surface">{t('ai.budget.none')}</p>
      </Card>
    );
  }

  const percent = Math.min(100, Math.round((budget.usedCents * 100) / budget.limitCents));

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-label-md text-on-surface">{t('ai.budget.title')}</h2>
        <span className="text-label-sm text-on-surface-variant">{t('ai.budget.simulated')}</span>
      </div>

      <div
        role="progressbar"
        aria-label={t('ai.budget.title')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 w-full overflow-hidden rounded-full bg-surface-container"
      >
        <div className={`h-full rounded-full ${budget.warning ? 'bg-error' : 'bg-primary'}`} style={{ width: `${percent}%` }} />
      </div>

      <p className="flex flex-wrap justify-between gap-x-4 text-body-md text-on-surface-variant">
        <span>{t('ai.budget.used', { used: format.cents(budget.usedCents), limit: format.cents(budget.limitCents) })}</span>
        <span>{t('ai.budget.remaining', { remaining: format.cents(budget.remainingCents) })}</span>
      </p>

      {budget.warning && (
        <p role="status" className="flex items-start gap-2 text-body-md text-error">
          <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
          {t('ai.budget.warning')}
        </p>
      )}
    </Card>
  );
}
