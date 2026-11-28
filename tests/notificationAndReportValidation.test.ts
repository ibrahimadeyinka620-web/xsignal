import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildDeterministicReportId,
  formatNotificationTypeLabel,
  sanitizeNotificationLinkPath,
  validateAdminAuditSummary,
  validateAdminExperienceDecision,
  validateNotificationPayload,
  validateOrganiserRoleGrantInput,
  validateReportInput,
  validateReportResolutionInput,
} from '../src/services/firebase/notificationAndReportValidation.ts';

describe('Campus Signal Notification, Report & Admin Moderation Validation', () => {
  it('validates internal notification deep links and rejects external/protocol-relative URLs', () => {
    assert.equal(
      sanitizeNotificationLinkPath('/opportunities/abc_123'),
      '/opportunities/abc_123'
    );
    assert.equal(sanitizeNotificationLinkPath('/workspace'), '/workspace');
    assert.equal(
      sanitizeNotificationLinkPath('/workspace#notifications'),
      '/workspace#notifications'
    );
    assert.equal(sanitizeNotificationLinkPath('/'), '/');

    assert.equal(
      sanitizeNotificationLinkPath('https://malicious.example/redirect'),
      null
    );
    assert.equal(sanitizeNotificationLinkPath('//malicious.example'), null);
    assert.equal(
      sanitizeNotificationLinkPath('/opportunities/abc\nHost:evil'),
      null
    );
    assert.equal(sanitizeNotificationLinkPath('/arbitrary/path'), null);
  });

  it('validates complete notification payloads', () => {
    const validErrors = validateNotificationPayload({
      type: 'interest_match',
      title: 'New AI Workshop',
      body: 'Open to all OAU students interested in Software & Digital Systems.',
      linkPath: '/opportunities/opp_123',
      targetType: 'opportunity',
      targetId: 'opp_123',
    });
    assert.deepEqual(validErrors, []);

    const invalidErrors = validateNotificationPayload({
      type: 'interest_match',
      title: '',
      body: 'Valid body',
      linkPath: 'https://bad.example',
      targetType: 'opportunity',
      targetId: 'invalid/id',
    });
    assert.equal(invalidErrors.length, 3);
  });

  it('validates content report inputs and builds deterministic per-target IDs', () => {
    const errors = validateReportInput({
      targetType: 'opportunity',
      targetId: 'opp_abc_1',
      reason: 'External registration link points to an expired unverified site.',
    });
    assert.deepEqual(errors, {});

    const badErrors = validateReportInput({
      targetType: 'opportunity',
      targetId: 'bad/id',
      reason: 'Hi',
    });
    assert.ok(badErrors.targetId);
    assert.ok(badErrors.reason);

    const idA = buildDeterministicReportId('user_1', 'opportunity', 'opp_1');
    const idB = buildDeterministicReportId('user_1', 'opportunity', 'opp_1');
    const idC = buildDeterministicReportId('user_2', 'opportunity', 'opp_1');
    assert.equal(idA, idB);
    assert.notEqual(idA, idC);
    assert.match(idA, /^[a-zA-Z0-9_-]{1,128}$/);
  });

  it('requires moderation notes on rejected/changes_requested experience decisions and resolved reports', () => {
    assert.equal(
      validateAdminExperienceDecision({
        decision: 'approved',
        reviewNote: '',
      }),
      null
    );
    assert.ok(
      validateAdminExperienceDecision({
        decision: 'changes_requested',
        reviewNote: 'No',
      })
    );
    assert.equal(
      validateAdminExperienceDecision({
        decision: 'rejected',
        reviewNote: 'Contains unverified third-party claims outside campus activity.',
      }),
      null
    );

    assert.ok(
      validateReportResolutionInput({
        status: 'resolved',
        resolutionNote: '',
      })
    );
    assert.equal(
      validateReportResolutionInput({
        status: 'resolved',
        resolutionNote: 'Opportunity archived after reviewing broken registration URL.',
      }),
      null
    );
  });

  it('validates organiser role grant UIDs and clamps audit summaries', () => {
    assert.equal(
      validateOrganiserRoleGrantInput({ uid: 'valid_uid_123', status: 'active' }),
      null
    );
    assert.ok(
      validateOrganiserRoleGrantInput({ uid: 'bad/uid', status: 'active' })
    );
    assert.equal(
      validateAdminAuditSummary('  Verified   organisation   OAU Robotics  '),
      'Verified organisation OAU Robotics'
    );
    assert.equal(
      validateAdminAuditSummary('x'),
      'Administrative action recorded'
    );
    assert.equal(formatNotificationTypeLabel('deadline'), 'Upcoming Deadline');
  });
});
