import type { Server } from 'node:http';

type DemoAccount = {
  id       : string;
  name     : string;
  email    : string;
  password : string;
  role     : 'MEMBER' | 'TENANT_ADMIN';
  tenant   : { id: string; name: string };
  teams    : { id: string; name: string }[];
};

// The administrator of the demo tenant, and a member that cannot read the audit trail.
export const DEMO_USER: DemoAccount;
export const DEMO_MEMBER: DemoAccount;

export type MockApiOptions = {
  // The x-api-key the fake API requires.
  apiKey: string;
  // The lifetime of an access token, in seconds. Default 900.
  accessTtlSeconds?: number;
  // How long the answer of a refresh takes, in milliseconds, after the token was replaced. Default 0.
  refreshDelayMs?: number;
  // The hosts a redirect_uri may have. Default: localhost and 127.0.0.1.
  allowedRedirectHosts?: string[];
};

export function createMockApi(options: MockApiOptions): Server;
