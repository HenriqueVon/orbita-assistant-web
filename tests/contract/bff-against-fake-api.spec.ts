// The Functions against the fake API, with no mocks: the real handlers call the real server of mock-api/ over HTTP. It
// proves that the BFF and the contract of docs/API-CONTRACT.md agree, which the tests with a mocked fetch cannot show. If
// you change the contract, change docs/API-CONTRACT.md, mock-api/app.mjs and the Functions together, and this test tells
// you when one of them was left behind.
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { onRequestPost as login } from '../../functions/api/auth/login';
import { onRequest as proxy } from '../../functions/api/[[path]]';
import { onRequestPost as logout } from '../../functions/api/auth/logout';
import { onRequestPost as logoutAll } from '../../functions/api/auth/logout-all';
import { onRequestPost as refresh } from '../../functions/api/auth/refresh';
import { createMockApi, DEMO_MEMBER, DEMO_USER } from '../../mock-api/app.mjs';
import type { Env } from '../../server/upstream';

const ORIGIN = 'https://app.test';
const API_KEY = 'contract-test-api-key';

let server: Server;
let env: Env;

beforeAll(async () => {
  server = createMockApi({ apiKey: API_KEY, accessTtlSeconds: 900, allowedRedirectHosts: ['app.test'] });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  env = {
    API_URL : `http://127.0.0.1:${port}/v1/api`,
    API_KEY,
  };
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// What a browser would keep: the cookies of the Set-Cookie headers, by name. A cookie with Max-Age=0 is removed.
class Browser {
  readonly cookies = new Map<string, string>();

  store(response: Response) {
    for (const header of response.headers.getSetCookie()) {
      const [pair, ...attributes] = header.split('; ');
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);

      if (attributes.includes('Max-Age=0')) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  request(path: string, method: string, body?: unknown): Request {
    const headers = new Headers({ Origin: ORIGIN, 'X-Requested-With': 'orbita-assistant-web' });
    if (body !== undefined) headers.set('Content-Type', 'application/json');
    if (this.cookies.size > 0) headers.set('Cookie', [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '));

    return new Request(`${ORIGIN}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  }

  async call(handler: (context: never) => Response | Promise<Response>, path: string, method: string, body?: unknown, params: Record<string, string | string[]> = {}) {
    const response = await handler({ request: this.request(path, method, body), env, params } as never);
    this.store(response);

    return response;
  }

  api(path: string[], method = 'GET', body?: unknown) {
    return this.call(proxy as never, `/api/${path.join('/')}`, method, body, { path });
  }
}

// What the session looks like to the browser: the access token and the refresh token never appear in a body.
async function expectNoTokenInBody(response: Response) {
  const text = await response.clone().text();
  expect(text).not.toContain('at_');
  expect(text).not.toContain('refreshToken');
}


// A browser with a session, by whichever login the project has.
async function signedIn() {
  const browser = new Browser();
  await browser.call(login as never, '/api/auth/login', 'POST', { email: DEMO_USER.email, password: DEMO_USER.password });

  return browser;
}

describe('the session against the fake API', () => {
  it('should sign in, read the user and sign out', async () => {
    const browser = await signedIn();
    expect([...browser.cookies.keys()].sort()).toEqual(['__Host-app_at', '__Host-app_rt']);

    const me = await browser.api(['auth', 'me']);
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual({
      id     : DEMO_USER.id,
      name   : DEMO_USER.name,
      email  : DEMO_USER.email,
      role   : 'TENANT_ADMIN',
      tenant : { id: 'tenant-demo', name: 'Demo Tenant' },
      teams  : [{ id: 'team-engineering', name: 'Engineering' }, { id: 'team-support', name: 'Support' }],
    });

    const out = await browser.call(logout as never, '/api/auth/logout', 'POST');
    expect(out.status).toBe(204);
    expect(browser.cookies.size).toBe(0);
  });

  it('should rotate the refresh token, and end the whole session when a replaced one is used again', async () => {
    const browser = await signedIn();
    const oldRefreshCookie = browser.cookies.get('__Host-app_rt');

    const renewed = await browser.call(refresh as never, '/api/auth/refresh', 'POST');
    expect(renewed.status).toBe(200);
    await expectNoTokenInBody(renewed);
    expect(browser.cookies.get('__Host-app_rt')).not.toBe(oldRefreshCookie);
    expect((await browser.api(['auth', 'me'])).status).toBe(200);

    // Another browser, or an attacker, presents the replaced token.
    const replay = new Browser();
    replay.cookies.set('__Host-app_rt', oldRefreshCookie as string);
    const reused = await replay.call(refresh as never, '/api/auth/refresh', 'POST');
    expect(reused.status).toBe(401);
    expect(await reused.json()).toMatchObject({ code: 'AUTH_SESSION_REVOKED' });
    expect(replay.cookies.size).toBe(0);

    // The session of the honest browser ended with it.
    const next = await browser.call(refresh as never, '/api/auth/refresh', 'POST');
    expect(next.status).toBe(401);
  });

  it('should end every session of the user with logout-all', async () => {
    const first = await signedIn();
    const second = await signedIn();

    const response = await first.call(logoutAll as never, '/api/auth/logout-all', 'POST');
    expect(response.status).toBe(204);
    expect(first.cookies.size).toBe(0);

    expect((await second.api(['auth', 'me'])).status).toBe(401);
  });

  it('should answer AUTH_TOKEN_EXPIRED when the browser has no access cookie, so the app refreshes', async () => {
    const browser = new Browser();

    const response = await browser.api(['auth', 'me']);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: 'Token expired', code: 'AUTH_TOKEN_EXPIRED' });
  });
});

describe('the password login against the fake API', () => {
  it('should keep the tokens out of the body of the answer', async () => {
    const browser = new Browser();

    const response = await browser.call(login as never, '/api/auth/login', 'POST', { email: DEMO_USER.email, password: DEMO_USER.password });

    expect(response.status).toBe(200);
    await expectNoTokenInBody(response);
  });

  it('should refuse a wrong password and set no cookie', async () => {
    const browser = new Browser();

    const response = await browser.call(login as never, '/api/auth/login', 'POST', { email: DEMO_USER.email, password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'AUTH_INVALID_CREDENTIALS' });
    expect(browser.cookies.size).toBe(0);
  });

  it('should ask the user to wait after too many wrong passwords, with Retry-After', async () => {
    const browser = new Browser();
    const body = { email: 'someone-else@example.com', password: 'wrong-password' };

    for (let attempt = 0; attempt < 5; attempt += 1) await browser.call(login as never, '/api/auth/login', 'POST', body);
    const blocked = await browser.call(login as never, '/api/auth/login', 'POST', body);

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('30');
  });
});



describe('the API key', () => {
  it('should be required by the fake API, so a Function without the key cannot work', async () => {
    const response = await fetch(`${env.API_URL}/auth/me`, { headers: { Authorization: 'Bearer anything' } });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('should also refuse a wrong key with 401 UNAUTHORIZED, never 403: that one means a signed-in user without access', async () => {
    const response = await fetch(`${env.API_URL}/auth/me`, { headers: { 'x-api-key': 'not-the-key', Authorization: 'Bearer anything' } });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

// A browser signed in as another account of the fake API.
async function signedInAs(account: { email: string; password: string }) {
  const browser = new Browser();
  await browser.call(login as never, '/api/auth/login', 'POST', { email: account.email, password: account.password });

  return browser;
}

const ask = (browser: Browser, body: unknown) => browser.api(['ai', 'requests'], 'POST', body);

describe('the requests to the AI against the fake API', () => {
  it('should send a short request to the economic model and a long one to the advanced model, with the reason and the cost', async () => {
    const browser = await signedIn();

    const short = await ask(browser, { teamId: 'team-support', taskType: 'summarize', input: 'a'.repeat(50) });
    const long = await ask(browser, { teamId: 'team-support', taskType: 'summarize', input: 'a'.repeat(2500) });

    expect(short.status).toBe(200);
    expect(await short.json()).toMatchObject({ model: 'orbita-lite', complexity: 1, costCents: 3, reason: 'complexidade 1 < 3: modelo econômico' });
    expect(long.status).toBe(200);
    expect(await long.json()).toMatchObject({ model: 'orbita-pro', complexity: 3, costCents: 25, reason: 'complexidade 3 >= 3: modelo avançado' });
  });

  it('should count the CPFs and e-mails masked before the model, never return them, and keep the cost of the text as sent', async () => {
    const browser = await signedIn();
    // Synthetic values only
    const input = 'Cliente pessoa.exemplo@example.com, CPF 000.000.000-00, pediu a segunda via do boleto.';

    const res = await ask(browser, { teamId: 'team-support', taskType: 'summarize', input });
    const body = await res.json() as { output: string };

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ masked: { cpf: 1, email: 1 }, costCents: 3 });
    expect(body.output).toContain('com 58 caracteres');
    expect(JSON.stringify(body)).not.toContain('000.000.000-00');
    expect(JSON.stringify(body)).not.toContain('pessoa.exemplo@example.com');
  });

  it('should warn at 80% of the budget, then block with BUDGET_EXCEEDED and keep what was already spent', async () => {
    const browser = await signedIn();
    // A code review of 1,000 characters costs 15 cents; the engineering team has 60.
    const review = { teamId: 'team-engineering', taskType: 'review-code', input: 'x'.repeat(1000) };

    const answers = [];
    for (let i = 0; i < 4; i++) answers.push(await (await ask(browser, review)).json() as { budget: { warning: boolean } });
    const blocked = await ask(browser, review);

    expect(answers.map((answer) => answer.budget.warning)).toEqual([false, false, false, true]);
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({ code: 'BUDGET_EXCEEDED' });
    expect(blocked.headers.get('Retry-After')).toMatch(/^\d+$/);

    const budgets = await (await browser.api(['ai', 'budgets'])).json() as { items: { teamId: string; usedCents: number; remainingCents: number; warning: boolean }[] };
    expect(budgets.items.find((item) => item.teamId === 'team-engineering')).toMatchObject({ usedCents: 60, remainingCents: 0, warning: true });
  });

  it('should answer a team that is not the user\'s like one that does not exist, and show the attempt only to an administrator', async () => {
    const member = await signedInAs(DEMO_MEMBER);

    const denied = await ask(member, { teamId: 'team-engineering', taskType: 'classify', input: 'hello' });
    expect(denied.status).toBe(404);
    expect(await denied.json()).toMatchObject({ code: 'NOT_FOUND' });

    const trail = await (await (await signedIn()).api(['audit-logs'])).json() as { items: { status: string; teamId: string | null; userId: string }[] };
    expect(trail.items.find((entry) => entry.status === 'TEAM_ACCESS_DENIED')).toMatchObject({ teamId: null, userId: DEMO_MEMBER.id });
  });

  it('should list only the teams of the user in the budgets', async () => {
    const member = await signedInAs(DEMO_MEMBER);

    const response = await member.api(['ai', 'budgets']);

    expect(response.status).toBe(200);
    expect((await response.json() as { items: { teamId: string }[] }).items.map((item) => item.teamId)).toEqual(['team-support']);
  });

  it('should refuse the wrong method and an invalid body', async () => {
    const browser = await signedIn();

    expect((await browser.api(['ai', 'requests'], 'GET')).status).toBe(405);
    expect((await ask(browser, { teamId: 'team-support', taskType: 'unknown', input: 'x' })).status).toBe(400);
    expect((await ask(browser, { teamId: 'team-support', taskType: 'classify', input: '' })).status).toBe(400);
  });
});

// The audit trail with a query string: the segments of the path stay apart from it, as the Functions receive them.
const trail = (browser: Browser, query = '') => browser.call(proxy as never, `/api/audit-logs${query}`, 'GET', undefined, { path: ['audit-logs'] });

describe('the audit trail against the fake API', () => {
  it('should let an administrator read it, newest first, filtered and a page at a time', async () => {
    const browser = await signedIn();

    const all = await (await browser.api(['audit-logs'])).json() as { items: { status: string; createdAt: string }[]; nextCursor: string | null };
    const blocked = await (await trail(browser, '?status=BUDGET_EXCEEDED')).json() as { items: { status: string }[] };
    const first = await (await trail(browser, '?limit=1')).json() as { items: { id: string }[]; nextCursor: string | null };
    const second = await (await trail(browser, `?limit=1&cursor=${first.nextCursor}`)).json() as { items: { id: string }[] };

    expect(all.items.length).toBeGreaterThan(1);
    expect(all.items.map((entry) => entry.createdAt)).toEqual([...all.items.map((entry) => entry.createdAt)].sort().reverse());
    expect(blocked.items.length).toBeGreaterThan(0);
    expect(blocked.items.every((entry) => entry.status === 'BUDGET_EXCEEDED')).toBe(true);
    expect(first.nextCursor).not.toBeNull();
    expect(second.items[0].id).not.toBe(first.items[0].id);
  });

  it('should never hold the content of a request', async () => {
    const browser = await signedIn();
    await ask(browser, { teamId: 'team-support', taskType: 'classify', input: 'a-text-that-must-not-be-stored' });

    const text = await (await browser.api(['audit-logs'])).text();

    expect(text).not.toContain('a-text-that-must-not-be-stored');
  });

  it('should refuse a member with INSUFFICIENT_ROLE', async () => {
    const response = await (await signedInAs(DEMO_MEMBER)).api(['audit-logs']);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'INSUFFICIENT_ROLE' });
  });
});

// These tests count the cents of a team from zero, so each one gets a fake API of its own: the one above is shared and
// keeps the spending of the tests before.
describe('the budget and the input of a request against a new fake API', () => {
  const sharedServer = () => ({ server, env });
  let saved: ReturnType<typeof sharedServer>;

  beforeEach(async () => {
    saved = sharedServer();
    server = createMockApi({ apiKey: API_KEY, accessTtlSeconds: 900, allowedRedirectHosts: ['app.test'] });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    env = { API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/api`, API_KEY };
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    ({ server, env } = saved);
  });

  it('should refuse 20 cents with 11 left, keep the 49 used, and then accept 3 cents', async () => {
    const browser = await signedIn();
    const used = async () => ((await (await browser.api(['ai', 'budgets'])).json() as { items: { teamId: string; usedCents: number }[] })
      .items.find((item) => item.teamId === 'team-engineering'))?.usedCents;
    // The engineering team has 60 cents. Three code reviews of 1,000 characters are 45 and a classification of 1,500 is 4.
    for (let i = 0; i < 3; i++) await ask(browser, { teamId: 'team-engineering', taskType: 'review-code', input: 'x'.repeat(1000) });
    await ask(browser, { teamId: 'team-engineering', taskType: 'classify', input: 'x'.repeat(1500) });
    expect(await used()).toBe(49);

    // 1,001 characters of review-code: advanced model, 10 + 2 x 5 = 20 cents, and only 11 are left
    const refused = await ask(browser, { teamId: 'team-engineering', taskType: 'review-code', input: 'x'.repeat(1001) });

    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({ code: 'BUDGET_EXCEEDED' });
    expect(await used()).toBe(49);

    const accepted = await ask(browser, { teamId: 'team-engineering', taskType: 'classify', input: 'x' });

    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toMatchObject({ costCents: 3, budget: { usedCents: 52, remainingCents: 8, warning: true } });
  });

  it.each([
    ['spaces', '   '],
    ['tabs', '\t\t'],
    ['line breaks', '\n\n'],
    ['a mix', ' \t\n \r\n '],
  ])('should refuse an input made only of %s with 400, charging nothing', async (_label, input) => {
    const browser = await signedIn();

    const refused = await ask(browser, { teamId: 'team-support', taskType: 'summarize', input });

    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ issues: [{ path: 'input', code: 'custom' }] });
    const budgets = await (await browser.api(['ai', 'budgets'])).json() as { items: { teamId: string; usedCents: number }[] };
    expect(budgets.items.find((item) => item.teamId === 'team-support')?.usedCents).toBe(0);
  });

  it('should accept indented code as it was sent, charging by its original size', async () => {
    const browser = await signedIn();
    const code = `\n    ${'x'.repeat(1000)}\n`;

    const response = await ask(browser, { teamId: 'team-support', taskType: 'review-code', input: code });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ model: 'orbita-pro', costCents: 20 });
  });
});
