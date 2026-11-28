import { OrganiserStatus, RoleStatus } from '../../types/account';

export function createDefaultRoleStatus(
  verificationState: RoleStatus['verificationState'] = 'idle',
  errorMessage?: string
): RoleStatus {
  return {
    isAdmin: false,
    organiserStatus: 'none',
    verificationState,
    ...(errorMessage ? { errorMessage } : {}),
  };
}

export function normalizeOrganiserMarkerStatus(rawStatus: unknown): OrganiserStatus {
  if (rawStatus === 'active') {
    return 'active';
  }
  if (rawStatus === 'suspended') {
    return 'suspended';
  }
  return 'none';
}

export type RoleGateDecision =
  | 'loading'
  | 'error'
  | 'allow'
  | 'deny-admin'
  | 'deny-organiser-suspended'
  | 'deny-organiser-missing';

export function evaluateRoleGate(
  requiredRole: 'admin' | 'active-organiser',
  roleStatus: RoleStatus,
  isProfileLoading: boolean
): RoleGateDecision {
  if (
    isProfileLoading ||
    roleStatus.verificationState === 'loading' ||
    roleStatus.verificationState === 'idle'
  ) {
    return 'loading';
  }

  if (roleStatus.verificationState === 'error') {
    return 'error';
  }

  if (requiredRole === 'admin') {
    return roleStatus.isAdmin ? 'allow' : 'deny-admin';
  }

  if (roleStatus.organiserStatus === 'active') {
    return 'allow';
  }
  if (roleStatus.organiserStatus === 'suspended') {
    return 'deny-organiser-suspended';
  }
  return 'deny-organiser-missing';
}

export function formatAssignedAccessSummary(
  roleStatus: RoleStatus,
  isProfileLoading: boolean
): string {
  if (
    isProfileLoading ||
    roleStatus.verificationState === 'loading' ||
    roleStatus.verificationState === 'idle'
  ) {
    return 'Student (verifying Administrator & Organiser roles...)';
  }

  if (roleStatus.verificationState === 'error') {
    return 'Student (Administrator & Organiser role lookup failed offline)';
  }

  const labels: string[] = ['Student'];
  if (roleStatus.organiserStatus === 'active') {
    labels.push('Active Organiser');
  } else if (roleStatus.organiserStatus === 'suspended') {
    labels.push('Suspended Organiser');
  }
  if (roleStatus.isAdmin) {
    labels.push('Administrator');
  }
  return labels.join(' · ');
}

export function getSafeReturnPath(
  rawFrom: unknown,
  authRoute = '/auth',
  fallbackRoute = '/workspace'
): string {
  if (
    typeof rawFrom === 'string' &&
    rawFrom.startsWith('/') &&
    !rawFrom.startsWith('//') &&
    !rawFrom.startsWith(authRoute)
  ) {
    return rawFrom;
  }
  return fallbackRoute;
}
