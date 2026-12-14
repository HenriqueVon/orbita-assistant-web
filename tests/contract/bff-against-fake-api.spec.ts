// The Functions against the fake API, with no mocks: the real handlers call the real server of mock-api/ over HTTP. It
// proves that the BFF and the contract of docs/API-CONTRACT.md agree, which the tests with a mocked fetch cannot show. If
// you change the contract, change docs/API-CONTRACT.md, mock-api/app.mjs and the Functions together, and this test tells
// you when one of them was left behind.
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onRequestPost as login } from '../../functions/api/auth/login';
import { onRequest as proxy } from '../../functions/api/[[path]]';
import { onRequestPost as logout } from '../../functions/api/auth/logout';
import { onRequestPost as logoutAll } from '../../functions/api/auth/logout-all';
import { onRequestPost as refresh } from '../../functions/api/auth/refresh';
import { createMockApi, DEMO_USER } from '../../mock-api/app.mjs';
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
    expect(await me.json()).toEqual({ id: DEMO_USER.id, name: DEMO_USER.name, email: DEMO_USER.email });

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
});
