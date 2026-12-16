// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testUser } from '@/auth/test-user';
import { OfficePage } from './OfficePage';
import { renderSignedIn, stubApi } from './test-support';

const user = testUser({ teams: [{ id: 'team-1', name: 'Support' }, { id: 'team-2', name: 'Legal' }] });

const budgets = {
  items: [
    { teamId: 'team-2', teamName: 'Legal', limitCents: null, usedCents: 0, remainingCents: null, warning: false },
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
  output     : 'O evento começa às 14h.',
  masked     : { cpf: 0, email: 0 },
  budget     : { limitCents: 500, usedCents: 103, remainingCents: 397, warning: false },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OfficePage', () => {
  it('should offer the teams of the user, warn about real data and show the budget of the team', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets } });

    renderSignedIn(<OfficePage />, user);

    expect(await screen.findByText(/Use synthetic content only/)).toBeTruthy();
    expect((screen.getByLabelText('Team') as HTMLSelectElement).value).toBe('team-1');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toContain('Legal');
    expect(await screen.findByRole('progressbar', { name: 'Monthly budget' })).toBeTruthy();
    expect(screen.getByText(/of .*5\.00.* used/)).toBeTruthy();
  });

  it('should not send anything when the text is empty', async () => {
    const { calls } = stubApi({ 'GET /ai/budgets': { body: budgets } });
    renderSignedIn(<OfficePage />, user);

    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Write something to send.')).toBeTruthy();
    expect(calls.some((call) => call.key.startsWith('POST'))).toBe(false);
  });

  it('should send the team, the task and the text, and show the model, the reason and the simulated cost', async () => {
    const { calls } = stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': { body: result } });
    renderSignedIn(<OfficePage />, user);

    await userEvent.type(screen.getByLabelText('Text'), 'hello world');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Órbita Lite (economic)')).toBeTruthy();
    expect(screen.getByText('complexidade 1 < 3: modelo econômico')).toBeTruthy();
    expect(screen.getByText(/0\.03/)).toBeTruthy();
    expect(screen.getByText('Simulated')).toBeTruthy();
    expect(screen.getByText(/no real model was called/)).toBeTruthy();
    expect(calls.find((call) => call.key === 'POST /ai/requests')?.body).toEqual({ teamId: 'team-1', taskType: 'summarize', input: 'hello world' });
    expect(screen.getByText('Personal data masked before the model')).toBeTruthy();
    expect(screen.getByText('None found')).toBeTruthy();
  });

  it('should say how many CPFs and e-mails the Gateway masked before the model', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': { body: { ...result, masked: { cpf: 1, email: 2 } } } });
    renderSignedIn(<OfficePage />, user);

    await userEvent.type(screen.getByLabelText('Text'), 'hello world');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('CPF: 1 · e-mail: 2')).toBeTruthy();
  });

  it('should send the team and the task that were chosen', async () => {
    const { calls } = stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': { body: result } });
    renderSignedIn(<OfficePage />, user);

    await userEvent.selectOptions(screen.getByLabelText('Team'), 'team-2');
    await userEvent.selectOptions(screen.getByLabelText('What do you want to do?'), 'classify');
    await userEvent.type(screen.getByLabelText('Text'), 'a text');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(calls.some((call) => call.key === 'POST /ai/requests')).toBe(true));
    expect(calls.find((call) => call.key === 'POST /ai/requests')?.body).toEqual({ teamId: 'team-2', taskType: 'classify', input: 'a text' });
  });

  it('should fill the text with a short or a long synthetic example', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets } });
    renderSignedIn(<OfficePage />, user);
    const text = screen.getByLabelText('Text') as HTMLTextAreaElement;

    await userEvent.click(screen.getByRole('button', { name: 'Short example' }));
    expect(text.value.length).toBeGreaterThan(50);
    expect(text.value.length).toBeLessThan(1000);

    await userEvent.click(screen.getByRole('button', { name: 'Long example' }));
    expect(text.value.length).toBeGreaterThan(2000);
    expect(text.value.length).toBeLessThanOrEqual(3000);
  });

  it('should say the remaining balance is not enough for the request, not that the budget is over or that there were too many attempts, and keep the screen usable', async () => {
    stubApi({
      'GET /ai/budgets' : { body: budgets },
      'POST /ai/requests': { status: 429, headers: { 'Retry-After': '86400' }, body: { code: 'BUDGET_EXCEEDED', message: 'The remaining budget of the team is not enough for this request' } },
    });
    renderSignedIn(<OfficePage />, user);

    await userEvent.type(screen.getByLabelText('Text'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('The team\u2019s remaining budget is too low for this request. Nothing was charged.');
    expect(alert.textContent).not.toMatch(/used up|Too many/);
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText('Simulated')).toBeNull();
  });

  it.each([
    [403, 'BUDGET_NOT_CONFIGURED', /has no budget, so it cannot make requests/],
    [504, 'MODEL_TIMEOUT', /did not answer in time/],
    [404, 'NOT_FOUND', /Not found/],
  ])('should explain a %i %s answer', async (status, code, message) => {
    stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': { status, body: { code, message: 'x' } } });
    renderSignedIn(<OfficePage />, user);

    await userEvent.type(screen.getByLabelText('Text'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect((await screen.findByRole('alert')).textContent).toMatch(message);
  });

  it('should warn from 80% of the budget', async () => {
    stubApi({ 'GET /ai/budgets': { body: { items: [{ teamId: 'team-1', teamName: 'Support', limitCents: 500, usedCents: 420, remainingCents: 80, warning: true }] } } });
    renderSignedIn(<OfficePage />, user);

    expect(await screen.findByText(/used 80% or more of its monthly budget/)).toBeTruthy();
  });

  it('should say a team without a budget is blocked', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets } });
    renderSignedIn(<OfficePage />, user);

    await userEvent.selectOptions(screen.getByLabelText('Team'), 'team-2');

    expect(await screen.findByText('This team has no budget. Its requests are blocked.')).toBeTruthy();
  });

  it('should show the state of a user with no team, and make no request', () => {
    const { calls } = stubApi({});
    renderSignedIn(<OfficePage />, testUser({ teams: [] }));

    expect(screen.getByText('You are not in any team')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    expect(calls.some((call) => call.key.startsWith('POST'))).toBe(false);
  });
});
