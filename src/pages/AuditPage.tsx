import { useState } from 'react';
import { AUDIT_STATUSES, useAuditLogs, type AuditEntry, type AuditStatus } from '@/api/audit';
import { useUser } from '@/auth/auth-context';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SelectField } from '@/components/fields';
import { PageHeader } from '@/components/PageHeader';
import { EmptyBlock, ErrorBlock, SkeletonRows } from '@/components/states';
import { useT } from '@/i18n/i18n-context';
import type { MessageKey } from '@/i18n/messages';
import { useFormat } from '@/i18n/use-format';

const TASK_LABELS: Record<string, MessageKey> = {
  'classify'    : 'audit.task.classify',
  'summarize'   : 'audit.task.summarize',
  'draft'       : 'audit.task.draft',
  'review-code' : 'audit.task.review-code',
};

// The audit trail of the tenant: one line per request, the blocked ones included. Only a TENANT_ADMIN reads it; the API
// refuses everyone else, and the screen does not even ask.
export function AuditPage() {
  const t = useT();
  const user = useUser();

  if (user.role !== 'TENANT_ADMIN') {
    return (
      <>
        <PageHeader title={t('audit.title')} />
        <Card><EmptyBlock title={t('audit.noAccessTitle')} description={t('audit.noAccess')} /></Card>
      </>
    );
  }

  return <AuditTrail />;
}

function AuditTrail() {
  const t = useT();
  const user = useUser();
  const [teamId, setTeamId] = useState('');
  const [status, setStatus] = useState<AuditStatus | ''>('');
  const logs = useAuditLogs({ teamId: teamId || undefined, status: status || undefined });
  const entries = logs.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <PageHeader title={t('audit.title')} description={t('audit.description')} />

      <Card className="mb-6 grid gap-4 p-4 md:grid-cols-2">
        <SelectField label={t('audit.filter.team')} value={teamId} onChange={(event) => setTeamId(event.target.value)}>
          <option value="">{t('audit.filter.all')}</option>
          {user.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
        </SelectField>
        <SelectField label={t('audit.filter.status')} value={status} onChange={(event) => setStatus(event.target.value as AuditStatus | '')}>
          <option value="">{t('audit.filter.all')}</option>
          {AUDIT_STATUSES.map((value) => <option key={value} value={value}>{t(`audit.status.${value}`)}</option>)}
        </SelectField>
      </Card>

      <Card>
        {logs.isLoading ? (
          <SkeletonRows />
        ) : logs.isError ? (
          <ErrorBlock error={logs.error} onRetry={() => void logs.refetch()} />
        ) : entries.length === 0 ? (
          <EmptyBlock title={t('audit.empty')} description={t('audit.emptyHint')} />
        ) : (
          <AuditTable entries={entries} />
        )}

        {logs.hasNextPage && (
          <div className="flex justify-center border-t border-outline-variant/40 p-4">
            <Button variant="secondary" disabled={logs.isFetchingNextPage} onClick={() => void logs.fetchNextPage()}>
              {logs.isFetchingNextPage ? t('audit.loadingMore') : t('audit.loadMore')}
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}

function AuditTable({ entries }: { entries: AuditEntry[] }) {
  const t = useT();
  const format = useFormat();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[48rem] text-left text-body-md">
        <thead>
          <tr className="border-b border-outline-variant/40 text-label-md text-on-surface-variant">
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.when')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.team')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.user')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.task')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.model')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.complexity')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.cost')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('audit.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="border-b border-outline-variant/20 text-on-surface">
              <td className="whitespace-nowrap px-4 py-3">{format.dateTime(entry.createdAt)}</td>
              <td className="px-4 py-3">{entry.teamName ?? <span className="text-on-surface-variant">{t('audit.noTeam')}</span>}</td>
              <td className="px-4 py-3">{entry.userName}</td>
              <td className="px-4 py-3">{TASK_LABELS[entry.taskType] ? t(TASK_LABELS[entry.taskType]) : entry.taskType}</td>
              <td className="px-4 py-3">{entry.model ?? '—'}</td>
              <td className="px-4 py-3">{entry.complexity ?? '—'}</td>
              <td className="whitespace-nowrap px-4 py-3">{format.cents(entry.costCents)}</td>
              <td className="px-4 py-3"><StatusBadge status={entry.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBadge({ status }: { status: AuditStatus }) {
  const t = useT();
  const tone = status === 'SUCCESS'
    ? 'bg-secondary-container text-on-secondary-container'
    : status === 'PENDING'
      ? 'bg-surface-container text-on-surface-variant'
      : 'bg-error-container text-on-error-container';

  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-label-sm ${tone}`}>{t(`audit.status.${status}`)}</span>;
}
