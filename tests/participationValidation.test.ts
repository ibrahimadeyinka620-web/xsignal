import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canAuthorEditExperience,
  canAuthorResubmitExperience,
  canAuthorWithdrawExperience,
  EXPERIENCE_DESCRIPTION_MAX_LENGTH,
  EXPERIENCE_DESCRIPTION_MIN_LENGTH,
  EXPERIENCE_TITLE_MAX_LENGTH,
  EXPERIENCE_TITLE_MIN_LENGTH,
  formatExperienceReviewStatusLabel,
  isValidFirestoreDocId,
  normalizeParticipationNotes,
  normalizeRelatedRecordId,
  PARTICIPATION_NOTES_MAX_LENGTH,
  PARTICIPATION_TITLE_MAX_LENGTH,
  REFLECTION_CONTENT_MAX_LENGTH,
  REFLECTION_TITLE_MAX_LENGTH,
  validateExperienceSubmissionInput,
  validateParticipationInput,
  validateReflectionInput,
} from '../src/services/firebase/participationValidation.ts';

describe('Campus Signal Milestone 5 Participation, Reflections & Experience Validation', () => {
  it('validates Firestore document IDs used for participation targets and related records', () => {
    assert.equal(isValidFirestoreDocId('oppPublished'), true);
    assert.equal(isValidFirestoreDocId('exp_2026-01'), true);
    assert.equal(isValidFirestoreDocId(''), false);
    assert.equal(isValidFirestoreDocId('bad/id'), false);
    assert.equal(isValidFirestoreDocId('bad id'), false);
    assert.equal(isValidFirestoreDocId('x'.repeat(129)), false);
  });

  it('validates self-reported participation records aligned with firestore.rules limits', () => {
    assert.deepEqual(
      validateParticipationInput({
        targetType: 'opportunity',
        targetId: 'oppPublished',
        targetTitle: 'OAU Systems Design Workshop',
        notes: 'Completed group architecture exercise.',
      }),
      {}
    );

    assert.deepEqual(
      validateParticipationInput({
        targetType: 'experience',
        targetId: 'expApproved',
        targetTitle: 'A',
        notes: 'N'.repeat(PARTICIPATION_NOTES_MAX_LENGTH),
      }),
      {}
    );

    const invalid = validateParticipationInput({
      targetType: 'invalid' as 'opportunity',
      targetId: 'bad/id',
      targetTitle: '   ',
      notes: 'N'.repeat(PARTICIPATION_NOTES_MAX_LENGTH + 1),
    });
    assert.ok(invalid.targetType);
    assert.ok(invalid.targetId);
    assert.ok(invalid.targetTitle);
    assert.ok(invalid.notes);

    const oversizedTitle = validateParticipationInput({
      targetType: 'opportunity',
      targetId: 'opp1',
      targetTitle: 'T'.repeat(PARTICIPATION_TITLE_MAX_LENGTH + 1),
      notes: '',
    });
    assert.ok(oversizedTitle.targetTitle);

    assert.equal(normalizeParticipationNotes('   \n\t '), null);
    assert.equal(normalizeParticipationNotes('  Line 1 \n Line 2  '), 'Line 1 \n Line 2');
  });

  it('validates private student reflections and optional relatedRecordId', () => {
    assert.deepEqual(
      validateReflectionInput({
        title: 'Takeaways from Civic Debate',
        content: 'Learned how to structure policy rebuttals calmly under time limits.',
        relatedRecordId: 'rec1',
      }),
      {}
    );

    assert.deepEqual(
      validateReflectionInput({
        title: 'X'.repeat(REFLECTION_TITLE_MAX_LENGTH),
        content: 'C'.repeat(REFLECTION_CONTENT_MAX_LENGTH),
        relatedRecordId: '',
      }),
      {}
    );

    const invalid = validateReflectionInput({
      title: '   ',
      content: '   ',
      relatedRecordId: 'invalid/doc',
    });
    assert.ok(invalid.title);
    assert.ok(invalid.content);
    assert.ok(invalid.relatedRecordId);

    const oversized = validateReflectionInput({
      title: 'T'.repeat(REFLECTION_TITLE_MAX_LENGTH + 1),
      content: 'C'.repeat(REFLECTION_CONTENT_MAX_LENGTH + 1),
      relatedRecordId: '',
    });
    assert.ok(oversized.title);
    assert.ok(oversized.content);

    assert.equal(normalizeRelatedRecordId('   '), null);
    assert.equal(normalizeRelatedRecordId(' rec_123 '), 'rec_123');
  });

  it('validates student experience submissions and enforces moderation status helper rules', () => {
    assert.deepEqual(
      validateExperienceSubmissionInput({
        title: 'ABC',
        description: '0123456789',
        category: 'hardware-engineering',
      }),
      {}
    );

    assert.deepEqual(
      validateExperienceSubmissionInput({
        title: 'T'.repeat(EXPERIENCE_TITLE_MAX_LENGTH),
        description: 'D'.repeat(EXPERIENCE_DESCRIPTION_MAX_LENGTH),
        category: 'civic-policy',
      }),
      {}
    );

    const tooShort = validateExperienceSubmissionInput({
      title: 'A'.repeat(EXPERIENCE_TITLE_MIN_LENGTH - 1),
      description: 'B'.repeat(EXPERIENCE_DESCRIPTION_MIN_LENGTH - 1),
      category: 'all' as 'civic-policy',
    });
    assert.ok(tooShort.title);
    assert.ok(tooShort.description);
    assert.ok(tooShort.category);

    const tooLong = validateExperienceSubmissionInput({
      title: 'T'.repeat(EXPERIENCE_TITLE_MAX_LENGTH + 1),
      description: 'D'.repeat(EXPERIENCE_DESCRIPTION_MAX_LENGTH + 1),
      category: 'software-digital',
    });
    assert.ok(tooLong.title);
    assert.ok(tooLong.description);

    assert.equal(canAuthorEditExperience('pending'), true);
    assert.equal(canAuthorEditExperience('changes_requested'), true);
    assert.equal(canAuthorEditExperience('approved'), false);
    assert.equal(canAuthorEditExperience('rejected'), false);

    assert.equal(canAuthorResubmitExperience('changes_requested'), true);
    assert.equal(canAuthorResubmitExperience('pending'), false);
    assert.equal(canAuthorResubmitExperience('approved'), false);
    assert.equal(canAuthorResubmitExperience('rejected'), false);

    assert.equal(canAuthorWithdrawExperience('pending'), true);
    assert.equal(canAuthorWithdrawExperience('changes_requested'), true);
    assert.equal(canAuthorWithdrawExperience('rejected'), true);
    assert.equal(canAuthorWithdrawExperience('approved'), false);

    assert.equal(formatExperienceReviewStatusLabel('pending'), 'Pending admin review');
    assert.equal(formatExperienceReviewStatusLabel('approved'), 'Approved & public');
    assert.equal(formatExperienceReviewStatusLabel('changes_requested'), 'Changes requested');
    assert.equal(formatExperienceReviewStatusLabel('rejected'), 'Not approved');
  });
});
