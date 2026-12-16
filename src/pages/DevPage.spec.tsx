// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testUser } from '@/auth/test-user';
import { LANGUAGE_KEY } from '@/lib/storage';
import { DevPage } from './DevPage';
import { renderSignedIn, stubApi } from './test-support';

const budgets = { items: [{ teamId: 'team-1', teamName: 'Support', limitCents: 500, usedCents: 0, remainingCents: 500, warning: false }] };

const result = {
  teamId     : 'team-1',
  taskType   : 'review-code',
  model      : 'orbita-pro',
  complexity : 3,
  reason     : 'complexidade 3 >= 3: modelo avançado',
  costCents  : 15,
  output     : 'Linha 4 · Confira o limite.\n\nTroque <= por <.',
  masked     : { cpf: 0, email: 0 },
  budget     : { limitCents: 500, usedCents: 15, remainingCents: 485, warning: false },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DevPage', () => {
  it('should offer only the code review, with no choice of task', () => {
    stubApi({ 'GET /ai/budgets': { body: budgets } });
    renderSignedIn(<DevPage />, testUser());

    expect(screen.getByRole('heading', { name: 'Órbita Dev' })).toBeTruthy();
    expect(screen.queryByLabelText('What do you want to do?')).toBeNull();
    expect(screen.getByLabelText('Code')).toBeTruthy();
  });

  it('should send the code for review and show the model and the reason, saying the suggestions are not applied', async () => {
    const { calls } = stubApi({ 'GET /ai/budgets': { body: budgets }, 'POST /ai/requests': { body: result } });
    renderSignedIn(<DevPage />, testUser());

    await userEvent.click(screen.getByRole('button', { name: 'Long example' }));
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Órbita Pro (advanced)')).toBeTruthy();
    expect(screen.getByText('complexidade 3 >= 3: modelo avançado')).toBeTruthy();
    expect(screen.getByText(/not applied automatically/)).toBeTruthy();
    const sent = calls.find((call) => call.key === 'POST /ai/requests')?.body as { taskType: string; input: string };
    expect(sent.taskType).toBe('review-code');
    expect(sent.input.length).toBeGreaterThan(1000);
    expect(sent.input.length).toBeLessThanOrEqual(2000);
    expect(screen.getByText(/Confira o limite/).textContent).toBe(result.output);
  });

  it('should say in Portuguese that the balance is not enough for the request, without saying the budget is over', async () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'pt-BR');
    stubApi({
      'GET /ai/budgets'  : { body: budgets },
      'POST /ai/requests': { status: 429, headers: { 'Retry-After': '86400' }, body: { code: 'BUDGET_EXCEEDED', message: 'The remaining budget of the team is not enough for this request' } },
    });
    renderSignedIn(<DevPage />, testUser());

    await userEvent.click(screen.getByRole('button', { name: 'Exemplo longo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('O saldo da equipe é insuficiente para este pedido. Nenhum valor foi cobrado.');
    expect(alert.textContent).not.toMatch(/acabou/);
  });

  it('should keep the short example under 1,000 characters, so it goes to the economic model', async () => {
    stubApi({ 'GET /ai/budgets': { body: budgets } });
    renderSignedIn(<DevPage />, testUser());

    await userEvent.click(screen.getByRole('button', { name: 'Short example' }));

    expect((screen.getByLabelText('Code') as HTMLTextAreaElement).value.length).toBeLessThan(1000);
  });
});
