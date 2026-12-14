// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testUser } from '@/auth/test-user';
import { AuditPage } from './AuditPage';
import { renderSignedIn, stubApi } from './test-support';

const admin = testUser({ role: 'TENANT_ADMIN', teams: [{ id: 'team-1', name: 'Support' }, { id: 'team-2', name: 'Engineering' }] });

function entry(overrides: Record<string, unknown> = {}) {
  return {
    id          : 'audit-1',
    teamId      : 'team-1',
    teamName    : 'Support',
    userId      : 'user-1',
    userName    : 'Example Person',
    status      : 'SUCCESS',
    taskType    : 'summarize',
    model       : 'orbita-lite',
    complexity  : 1,
    inputLength : 50,
    costCents   : 3,
    createdAt   : '2026-12-14T15:00:00.000Z',
    completedAt : '2026-12-14T15:00:01.000Z',
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AuditPage', () => {
  it('should refuse a member on the screen and not even ask the API', () => {
    const { calls } = stubApi({});
    renderSignedIn(<AuditPage />, testUser({ role: 'MEMBER' }));

    expect(screen.getByText('Only a tenant administrator can read the audit trail.')).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it('should list the requests of the tenant with the model, the cost and the status, the blocked ones included', async () => {
    stubApi({
      'GET /audit-logs': {
        body: {
          items: [
            entry({ id: 'audit-3', status: 'BUDGET_EXCEEDED', model: 'orbita-pro', complexity: 3, costCents: 0, taskType: 'review-code' }),
            entry({ id: 'audit-2', status: 'TEAM_ACCESS_DENIED', teamId: null, teamName: null, model: null, complexity: null, costCents: 0 }),
            entry(),
          ],
          nextCursor: null,
        },
      },
    });
    renderSignedIn(<AuditPage />, admin);

    const rows = await screen.findAllByRole('row');

    expect(rows).toHaveLength(4);
    expect(within(rows[1]).getByText('Blocked: budget')).toBeTruthy();
    expect(within(rows[1]).getByText('Review code')).toBeTruthy();
    expect(within(rows[2]).getByText('Access denied')).toBeTruthy();
    expect(within(rows[2]).getByText('Not a team of the user')).toBeTruthy();
    expect(within(rows[3]).getByText('Done')).toBeTruthy();
    expect(within(rows[3]).getByText('orbita-lite')).toBeTruthy();
    expect(within(rows[3]).getByText(/0\.03/)).toBeTruthy();
  });

  it('should load the next page with the cursor of the last one', async () => {
    const { calls } = stubApi({
      'GET /audit-logs': { body: { items: [entry()], nextCursor: 'cursor-1' } },
      'GET /audit-logs?limit=25&cursor=cursor-1': { body: { items: [entry({ id: 'audit-0', userName: 'Older Person' })], nextCursor: null } },
    });
    renderSignedIn(<AuditPage />, admin);

    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByText('Older Person')).toBeTruthy();
    expect(calls.some((call) => call.key === 'GET /audit-logs?limit=25&cursor=cursor-1')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('should ask for the status and the team that were chosen', async () => {
    const { calls } = stubApi({ 'GET /audit-logs': { body: { items: [], nextCursor: null } } });
    renderSignedIn(<AuditPage />, admin);
    await screen.findByText('No request yet');

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'BUDGET_EXCEEDED');
    await userEvent.selectOptions(screen.getByLabelText('Team'), 'team-2');

    await screen.findByText('No request yet');
    expect(calls.some((call) => call.key.includes('status=BUDGET_EXCEEDED') && call.key.includes('teamId=team-2'))).toBe(true);
  });

  it('should show the empty state and the error state', async () => {
    stubApi({ 'GET /audit-logs': { status: 403, body: { code: 'INSUFFICIENT_ROLE', message: 'x' } } });
    renderSignedIn(<AuditPage />, admin);

    expect((await screen.findByRole('alert')).textContent).toMatch(/Only an administrator of the tenant can see this/);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
