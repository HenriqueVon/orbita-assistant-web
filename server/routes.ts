// The API routes the app may call through the proxy (functions/api/[[path]].ts), each with the methods it accepts. The
// session routes (login, refresh, logout) have their own functions and are not reachable from here, and neither is
// anything else: a new route is added on purpose, never as a wildcard, and never with a method the API does not define
// for it (the API has no PUT, and a read-only route is never forwarded a DELETE). The path is matched without the
// leading slash, after each segment is encoded.
export type AllowedRoute = { path: RegExp; methods: string[] };

export const ALLOWED_ROUTES: AllowedRoute[] = [
  // Who is signed in. It also tells the app whether the session works (src/auth/probe.ts).
  { path: /^auth\/me$/, methods: ['GET'] },
  // A request to the AI: the server picks the model, and the answer carries the model, the reason and the simulated cost.
  { path: /^ai\/requests$/, methods: ['POST'] },
  // The monthly budget of each team of the user.
  { path: /^ai\/budgets$/, methods: ['GET'] },
  // The audit trail of the tenant, read only by a TENANT_ADMIN (the API answers 403 to anyone else).
  { path: /^audit-logs$/, methods: ['GET'] },
];
