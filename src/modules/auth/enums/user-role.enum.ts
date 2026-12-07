export enum UserRole {
  TEAM = 'tim',
  ADMIN = 'admin',
  MENTOR = 'mentor',
}

export function normalizeUserRole(
  value: string | null | undefined,
): UserRole | null {
  switch (value?.trim().toLowerCase()) {
    case UserRole.TEAM:
    case 'team':
      return UserRole.TEAM;
    case UserRole.ADMIN:
      return UserRole.ADMIN;
    case UserRole.MENTOR:
      return UserRole.MENTOR;
    default:
      return null;
  }
}
