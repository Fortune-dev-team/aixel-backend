import { UserRole, normalizeUserRole } from './user-role.enum';

describe('normalizeUserRole', () => {
  it.each([
    ['ADMIN', UserRole.ADMIN],
    ['TEAM', UserRole.TEAM],
    ['tim', UserRole.TEAM],
    ['MENTOR', UserRole.MENTOR],
  ])('normalizes %s', (value, expected) => {
    expect(normalizeUserRole(value)).toBe(expected);
  });

  it('rejects unknown roles', () => {
    expect(normalizeUserRole('unknown')).toBeNull();
  });
});
