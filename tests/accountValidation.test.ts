import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  mapFirebaseAuthError,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_FACULTY_LENGTH,
  MAX_INTEREST_LENGTH,
  MAX_INTERESTS,
  normalizeDisplayName,
  normalizeOptionalString,
  sanitizeInterestsList,
  validateDisplayName,
  validateEmail,
  validateInterestTagInput,
  validateOptionalAcademicField,
  validatePassword,
} from '../src/services/firebase/accountValidation.ts';

describe('Campus Signal Milestone 3 Account Validation', () => {
  it('validates and normalizes display names within 1..80 chars', () => {
    assert.equal(normalizeDisplayName('  Adeola   Ogunleye  '), 'Adeola Ogunleye');
    assert.equal(validateDisplayName('   '), 'Display name is required.');
    assert.equal(validateDisplayName('Ada'), null);
    assert.match(
      validateDisplayName('a'.repeat(MAX_DISPLAY_NAME_LENGTH + 1)) ?? '',
      /80 characters or fewer/
    );
  });

  it('validates ordinary email addresses without restricting domain', () => {
    assert.equal(validateEmail('student@gmail.com'), null);
    assert.equal(validateEmail('adeola@student.oauife.edu.ng'), null);
    assert.equal(validateEmail('not-an-email'), 'Enter a valid email address.');
    assert.equal(validateEmail(''), 'Enter a valid email address.');
  });

  it('validates passwords with minimum 6 character requirement', () => {
    assert.equal(validatePassword('12345'), 'Password must be at least 6 characters.');
    assert.equal(validatePassword('123456'), null);
  });

  it('sanitizes interests, keeps custom tags, deduplicates case-insensitively, and caps at 20', () => {
    const raw = [
      '  Software & Digital Systems  ',
      'software & digital systems',
      '',
      '   ',
      'Embedded robotics',
      'a'.repeat(MAX_INTEREST_LENGTH + 1),
      ...Array.from({ length: 25 }, (_, i) => `Custom Topic ${i + 1}`),
    ];

    const sanitized = sanitizeInterestsList(raw);
    assert.equal(sanitized.length, MAX_INTERESTS);
    assert.equal(sanitized[0], 'Software & Digital Systems');
    assert.equal(sanitized[1], 'Embedded robotics');
    assert.ok(sanitized.every((item) => item.length >= 1 && item.length <= MAX_INTEREST_LENGTH));
  });

  it('validates custom interest tag inputs for length, duplicates, and capacity', () => {
    assert.equal(
      validateInterestTagInput('   ', []),
      'Enter an interest topic before adding.'
    );
    assert.match(
      validateInterestTagInput('x'.repeat(MAX_INTEREST_LENGTH + 1), []) ?? '',
      /60 characters or fewer/
    );
    assert.equal(
      validateInterestTagInput('civic tech', ['Civic Tech']),
      'That interest is already in your list.'
    );

    const fullList = Array.from({ length: MAX_INTERESTS }, (_, i) => `Topic ${i + 1}`);
    assert.equal(
      validateInterestTagInput('Extra Topic', fullList),
      'You can select up to 20 interests.'
    );
    assert.equal(validateInterestTagInput('Renewable energy', ['Campus Ventures']), null);
  });

  it('normalizes optional academic fields to null when blank and enforces max length', () => {
    assert.equal(normalizeOptionalString('   '), null);
    assert.equal(normalizeOptionalString('  Technology  '), 'Technology');
    assert.equal(validateOptionalAcademicField('', MAX_FACULTY_LENGTH, 'Faculty'), null);
    assert.match(
      validateOptionalAcademicField('f'.repeat(MAX_FACULTY_LENGTH + 1), MAX_FACULTY_LENGTH, 'Faculty') ?? '',
      /120 characters or fewer/
    );
  });

  it('maps Firebase Authentication errors to clean student-facing messages', () => {
    assert.match(
      mapFirebaseAuthError({ code: 'auth/email-already-in-use' }),
      /already exists/
    );
    assert.match(
      mapFirebaseAuthError({ code: 'auth/invalid-credential' }),
      /did not match/
    );
    assert.match(
      mapFirebaseAuthError({ code: 'auth/too-many-requests' }),
      /Too many attempts/
    );
  });
});
