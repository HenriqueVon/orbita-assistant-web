import { describe, expect, it } from 'vitest';
import { navItemsFor, sectionOf } from './nav-items';

describe('navItemsFor', () => {
  it('should show the audit trail only to a tenant administrator', () => {
    expect(navItemsFor('TENANT_ADMIN').map((item) => item.to)).toEqual(['/', '/office', '/dev', '/audit']);
    expect(navItemsFor('MEMBER').map((item) => item.to)).toEqual(['/', '/office', '/dev']);
  });
});

describe('sectionOf', () => {
  it('should find the section of an address, and the home page only on its exact address', () => {
    expect(sectionOf('/office')?.to).toBe('/office');
    expect(sectionOf('/audit/anything')?.to).toBe('/audit');
    expect(sectionOf('/')?.to).toBe('/');
    expect(sectionOf('/nowhere')).toBeUndefined();
  });
});
