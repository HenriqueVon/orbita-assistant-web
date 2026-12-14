import { describe, expect, it } from 'vitest';
import { ALLOWED_ROUTES } from '../../server/routes';

// The real table of routes of the project. The proxy itself is tested in proxy.spec.ts with routes of its own.
function methodsOf(path: string): string[] | undefined {
  return ALLOWED_ROUTES.find((route) => route.path.test(path))?.methods;
}

describe('the routes the proxy forwards', () => {
  it('should let the session check be read and nothing else', () => {
    expect(methodsOf('auth/me')).toEqual(['GET']);
  });

  it('should forward a request to the AI with POST, the budgets and the audit trail with GET, and nothing else', () => {
    expect(methodsOf('ai/requests')).toEqual(['POST']);
    expect(methodsOf('ai/budgets')).toEqual(['GET']);
    expect(methodsOf('audit-logs')).toEqual(['GET']);
  });

  it('should not forward a path under them, so a longer path cannot reach another route of the API', () => {
    for (const path of ['ai', 'ai/requests/1', 'ai/budgets/team', 'audit-logs/1', 'audit-logs/export']) {
      expect(methodsOf(path), path).toBeUndefined();
    }
  });

  it('should not forward the session routes, which have their own functions', () => {
    for (const path of ['auth/login', 'auth/refresh', 'auth/logout', 'auth/logout-all', 'auth/exchange', 'auth/exchange-code', 'auth/google/start']) {
      expect(methodsOf(path), path).toBeUndefined();
    }
  });

  it('should never accept PUT, which the API does not define, or a method the route does not need', () => {
    for (const route of ALLOWED_ROUTES) {
      expect(route.methods, String(route.path)).not.toContain('PUT');
      expect(route.methods.length, String(route.path)).toBeGreaterThan(0);
      for (const method of route.methods) expect(['GET', 'POST', 'PATCH', 'DELETE']).toContain(method);
    }
  });

  it('should anchor every path, so a longer path cannot match', () => {
    for (const route of ALLOWED_ROUTES) {
      expect(route.path.source.startsWith('^'), String(route.path)).toBe(true);
      expect(route.path.source.endsWith('$'), String(route.path)).toBe(true);
    }
  });

});
