import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createDefaultRoleStatus,
  evaluateRoleGate,
  formatAssignedAccessSummary,
  getSafeReturnPath,
  normalizeOrganiserMarkerStatus,
} from '../src/services/firebase/roleHelpers.ts';

describe('Campus Signal Milestone 3 Role & Route Access Helpers', () => {
  it('initializes fail-closed default role status across idle, loading, and error states', () => {
    const idle = createDefaultRoleStatus('idle');
    assert.deepEqual(idle, {
      isAdmin: false,
      organiserStatus: 'none',
      verificationState: 'idle',
    });

    const err = createDefaultRoleStatus('error', 'Firestore offline');
    assert.equal(err.isAdmin, false);
    assert.equal(err.organiserStatus, 'none');
    assert.equal(err.verificationState, 'error');
    assert.equal(err.errorMessage, 'Firestore offline');
  });

  it('normalizes organiser status strictly and treats unknown values as none (fail-closed)', () => {
    assert.equal(normalizeOrganiserMarkerStatus('active'), 'active');
    assert.equal(normalizeOrganiserMarkerStatus('suspended'), 'suspended');
    assert.equal(normalizeOrganiserMarkerStatus('pending'), 'none');
    assert.equal(normalizeOrganiserMarkerStatus(undefined), 'none');
    assert.equal(normalizeOrganiserMarkerStatus(null), 'none');
  });

  it('enforces loading and fail-closed error decisions before allowing privileged routes', () => {
    const verifiedAdmin = {
      isAdmin: true,
      organiserStatus: 'none' as const,
      verificationState: 'verified' as const,
    };

    assert.equal(evaluateRoleGate('admin', verifiedAdmin, true), 'loading');
    assert.equal(
      evaluateRoleGate('admin', createDefaultRoleStatus('loading'), false),
      'loading'
    );
    assert.equal(
      evaluateRoleGate('admin', createDefaultRoleStatus('idle'), false),
      'loading'
    );
    assert.equal(
      evaluateRoleGate(
        'admin',
        createDefaultRoleStatus('error', 'Network error'),
        false
      ),
      'error'
    );
    assert.equal(
      evaluateRoleGate(
        'active-organiser',
        createDefaultRoleStatus('error', 'Network error'),
        false
      ),
      'error'
    );
  });

  it('distinguishes ordinary students, active organisers, suspended organisers, and administrators', () => {
    const ordinaryStudent = {
      isAdmin: false,
      organiserStatus: 'none' as const,
      verificationState: 'verified' as const,
    };
    const activeOrganiser = {
      isAdmin: false,
      organiserStatus: 'active' as const,
      verificationState: 'verified' as const,
    };
    const suspendedOrganiser = {
      isAdmin: false,
      organiserStatus: 'suspended' as const,
      verificationState: 'verified' as const,
    };
    const adminOnly = {
      isAdmin: true,
      organiserStatus: 'none' as const,
      verificationState: 'verified' as const,
    };

    assert.equal(evaluateRoleGate('admin', ordinaryStudent, false), 'deny-admin');
    assert.equal(
      evaluateRoleGate('active-organiser', ordinaryStudent, false),
      'deny-organiser-missing'
    );

    assert.equal(evaluateRoleGate('active-organiser', activeOrganiser, false), 'allow');
    assert.equal(evaluateRoleGate('admin', activeOrganiser, false), 'deny-admin');

    assert.equal(
      evaluateRoleGate('active-organiser', suspendedOrganiser, false),
      'deny-organiser-suspended'
    );
    assert.equal(evaluateRoleGate('admin', suspendedOrganiser, false), 'deny-admin');

    assert.equal(evaluateRoleGate('admin', adminOnly, false), 'allow');
    assert.equal(
      evaluateRoleGate('active-organiser', adminOnly, false),
      'deny-organiser-missing'
    );
  });

  it('formats assigned access labels accurately across loading, offline error, and verified multi-role states', () => {
    assert.equal(
      formatAssignedAccessSummary(createDefaultRoleStatus('loading'), false),
      'Student (verifying Administrator & Organiser roles...)'
    );
    assert.equal(
      formatAssignedAccessSummary(
        createDefaultRoleStatus('error', 'client is offline'),
        false
      ),
      'Student (Administrator & Organiser role lookup failed offline)'
    );
    assert.equal(
      formatAssignedAccessSummary(
        {
          isAdmin: true,
          organiserStatus: 'active',
          verificationState: 'verified',
        },
        false
      ),
      'Student · Active Organiser · Administrator'
    );
  });

  it('sanitizes return paths after login to prevent open redirects or auth redirect loops', () => {
    assert.equal(getSafeReturnPath('/workspace'), '/workspace');
    assert.equal(getSafeReturnPath('/profile?tab=prefs'), '/profile?tab=prefs');
    assert.equal(getSafeReturnPath('/auth'), '/workspace');
    assert.equal(getSafeReturnPath('//evil.example.com'), '/workspace');
    assert.equal(getSafeReturnPath('https://evil.example.com'), '/workspace');
    assert.equal(getSafeReturnPath(undefined), '/workspace');
  });
});
