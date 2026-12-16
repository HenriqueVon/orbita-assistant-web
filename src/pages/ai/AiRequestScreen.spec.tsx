// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testUser } from '@/auth/test-user';
import { DevPage } from '../DevPage';
import { OfficePage } from '../OfficePage';
import { renderSignedIn, stubApi } from '../test-support';

const user = testUser({ teams: [{ id: 'team-1', name: 'Support' }, { id: 'team-2', name: 'Engineering' }] });

const budgets = {
  items: [
    { teamId: 'team-2', teamName: 'Engineering', limitCents: 60, usedCents: 0, remainingCents: 60, warning: false },
    { teamId: 'team-1', teamName: 'Support', limitCents: 500, usedCents: 100, remainingCents: 400, warning: false },
  ],
};

const result = {
  teamId     : 'team-1',
  taskType   : 'summarize',
  model      : 'orbita-lite',
  complexity : 1,
  reason     : 'complexidade 1 < 3: modelo econômico',
  costCents  : 3,
  output     : '[orbita-lite] Resposta simulada.',
  masked     : { cpf: 0, email: 0 },
  budget     : { limitCents: 500, usedCents: 103, remainingCents: 397, warning: false },
};

const refusal = { status: 429, headers: { 'Retry-After': '86400' }, body: { code: 'BUDGET_EXCEEDED', message: 'x' } };

// Office and Dev share the screen, so the same behavior is proven on both. Only Office offers a choice of task.
const screens: [string, ReactElement, string][] = [
  ['Office', <OfficePage key="office" />, 'Text'],
  ['Dev', <DevPage key="dev" />, 'Code'],
];

const resultTitle = () => screen.queryByRole('heading', { name: 'Result' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(screens)('the context of a request on the %s screen', (_name, page, inputLabel) => {
  async function sendSuccessfully() {
    const api = stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': { body: result } });
    renderSignedIn(page, user);

    await userEvent.type(screen.getByLabelText(inputLabel), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('heading', { name: 'Result' })).toBeTruthy();

    return api;
  }

  it('should keep the result while nothing changes', async () => {
    await sendSuccessfully();

    expect(resultTitle()).toBeTruthy();
    expect(screen.getByText('[orbita-lite] Resposta simulada.')).toBeTruthy();
  });

  it('should drop the result of a team when the user picks another team, and show the budget of the new one', async () => {
    await sendSuccessfully();

    await userEvent.selectOptions(screen.getByLabelText('Team'), 'Engineering');

    expect(resultTitle()).toBeNull();
    expect(screen.queryByText('[orbita-lite] Resposta simulada.')).toBeNull();
    expect(await screen.findByText(/of .*0\.60.* used/)).toBeTruthy();
  });

  it('should drop the error of a refused request when the user picks another team', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': refusal });
    renderSignedIn(page, user);
    await userEvent.type(screen.getByLabelText(inputLabel), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('alert')).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText('Team'), 'Engineering');

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('should drop the result when the text changes', async () => {
    await sendSuccessfully();

    await userEvent.type(screen.getByLabelText(inputLabel), '!');

    expect(resultTitle()).toBeNull();
  });

  it('should drop the result when the user picks an example', async () => {
    await sendSuccessfully();

    await userEvent.click(screen.getByRole('button', { name: 'Long example' }));

    expect(resultTitle()).toBeNull();
  });

  it('should not show an answer that arrives after the team changed, and still read the budgets again', async () => {
    const { calls, fetchMock } = stubApi({ 'GET /ai/budgets': { body: budgets } });
    const answerOthers = fetchMock.getMockImplementation()!;
    let late!: () => void;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return answerOthers(url, init);

      return new Promise<Response>((resolve) => {
        late = () => resolve(new Response(JSON.stringify(result), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      });
    });
    renderSignedIn(page, user);
    await userEvent.type(screen.getByLabelText(inputLabel), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('button', { name: 'Sending…' })).toBeTruthy();
    const budgetReads = () => calls.filter((call) => call.key === 'GET /ai/budgets').length;
    const before = budgetReads();

    await userEvent.selectOptions(screen.getByLabelText('Team'), 'Engineering');
    late();

    await waitFor(() => expect(budgetReads()).toBeGreaterThan(before));
    expect(resultTitle()).toBeNull();
    expect(screen.queryByText('[orbita-lite] Resposta simulada.')).toBeNull();
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('should not show a late error as the error of the new text', async () => {
    const { calls, fetchMock } = stubApi({ 'GET /ai/budgets': { body: budgets } });
    const answerOthers = fetchMock.getMockImplementation()!;
    let late!: () => void;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return answerOthers(url, init);

      return new Promise<Response>((resolve) => {
        late = () => resolve(new Response(JSON.stringify(refusal.body), { status: 429, headers: { 'Content-Type': 'application/json', ...refusal.headers } }));
      });
    });
    renderSignedIn(page, user);
    await userEvent.type(screen.getByLabelText(inputLabel), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('button', { name: 'Sending…' })).toBeTruthy();
    const budgetReads = () => calls.filter((call) => call.key === 'GET /ai/budgets').length;
    const before = budgetReads();

    await userEvent.type(screen.getByLabelText(inputLabel), ' again');
    late();

    await waitFor(() => expect(budgetReads()).toBeGreaterThan(before));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the task on the Office screen', () => {
  it('should drop the result when the user picks another task', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': { body: result } });
    renderSignedIn(<OfficePage />, user);
    await userEvent.type(screen.getByLabelText('Text'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('heading', { name: 'Result' })).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText('What do you want to do?'), 'draft');

    expect(resultTitle()).toBeNull();
  });

  it('should drop the error when the user picks another task', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': refusal });
    renderSignedIn(<OfficePage />, user);
    await userEvent.type(screen.getByLabelText('Text'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('alert')).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText('What do you want to do?'), 'classify');

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
