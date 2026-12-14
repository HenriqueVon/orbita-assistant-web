import type { User } from './auth-context';

// A signed-in user for the tests of the screens: a member of one team of a tenant. A test that needs another role or
// other teams passes what changes.
export function testUser(overrides: Partial<User> = {}): User {
  return {
    id     : 'user-1',
    name   : 'Example Person',
    email  : 'person@example.com',
    role   : 'MEMBER',
    tenant : { id: 'tenant-1', name: 'Example Tenant' },
    teams  : [{ id: 'team-1', name: 'Support' }],
    ...overrides,
  };
}
