import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { AuthContext, type AuthContextValue, type User } from '@/auth/auth-context';
import { render } from '@/i18n/test-render';
import type { ReactElement } from 'react';

type Answer = { status?: number; body?: unknown; headers?: Record<string, string> };

// A fake `fetch` for the screens of the product: each call is answered by the handler of its "METHOD /path" (the query
// string is kept), and every call is recorded so a test can say what was sent.
export function stubApi(handlers: Record<string, Answer | ((body: unknown) => Answer)>) {
  const calls: { key: string; body: unknown }[] = [];

  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace(/^\/api/, '')}`;
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ key, body });

    const handler = handlers[key] ?? handlers[key.split('?')[0]];
    const answer = typeof handler === 'function' ? handler(body) : handler ?? { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };

    return new Response(JSON.stringify(answer.body ?? {}), {
      status  : answer.status ?? 200,
      headers : { 'Content-Type': 'application/json', ...answer.headers },
    });
  });

  vi.stubGlobal('fetch', fetchMock);

  return { calls, fetchMock };
}

// A screen inside a signed-in session, with a fresh query cache so one test never reads the answers of another.
export function renderSignedIn(ui: ReactElement, user: User) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  const value: AuthContextValue = {
    state     : { status: 'authenticated', user },
    login     : vi.fn(),
    retry     : vi.fn(),
    logout    : vi.fn(),
    logoutAll : vi.fn(),
  };

  return render(
    <AuthContext.Provider value={value}>
      <QueryClientProvider client={client}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );
}
