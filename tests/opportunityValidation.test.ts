import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractSafeHttpsDomain,
  filterOpportunities,
  getEffectiveOpportunityStatus,
  OPP_COST_MAX_LENGTH,
  OPP_DESCRIPTION_MAX_LENGTH,
  OPP_DESCRIPTION_MIN_LENGTH,
  OPP_ELIGIBILITY_MAX_LENGTH,
  OPP_LOCATION_MAX_LENGTH,
  OPP_TITLE_MAX_LENGTH,
  OPP_TITLE_MIN_LENGTH,
  OPP_TYPE_MAX_LENGTH,
  OPP_URL_MAX_LENGTH,
  ORG_DESCRIPTION_MAX_LENGTH,
  ORG_NAME_MAX_LENGTH,
  parseWatDatetimeInputValue,
  toWatDatetimeInputValue,
  validateOpportunityInput,
  validateOrganisationDescriptionUpdate,
  validateOrganisationInput,
  validateRegistrationUrl,
} from '../src/services/firebase/opportunityValidation.ts';
import { OpportunityFilterState } from '../src/types/navigation.ts';
import { OpportunityFormInput } from '../src/types/opportunity.ts';

function buildValidFormInput(
  overrides: Partial<OpportunityFormInput> = {}
): OpportunityFormInput {
  return {
    title: 'OAU Open Systems Workshop',
    description:
      'A practical workshop introducing distributed systems and Git collaboration.',
    organiserId: 'orgUserA',
    category: 'software-digital',
    type: 'Workshops',
    format: 'in-person',
    eligibility: 'All OAU undergraduate students',
    location: 'OAU Faculty of Technology, Amphitheatre',
    deadline: '2026-12-10T17:00',
    eventDate: '2026-12-15T10:00',
    cost: 'Free',
    registrationUrl: 'https://forms.example.org/oau-systems-workshop',
    status: 'open',
    publicationStatus: 'published',
    ...overrides,
  };
}

describe('Campus Signal Milestone 4 Organisation & Opportunity Validation', () => {
  it('validates organisation names (2..120) and descriptions (1..2000)', () => {
    assert.deepEqual(
      validateOrganisationInput({
        name: 'OAU Robotics Club',
        description: 'Student hardware engineering community on campus.',
      }),
      {}
    );

    const tooShort = validateOrganisationInput({ name: 'A', description: '   ' });
    assert.ok(tooShort.name);
    assert.ok(tooShort.description);

    const boundaryValid = validateOrganisationInput({
      name: 'AB',
      description: 'X'.repeat(ORG_DESCRIPTION_MAX_LENGTH),
    });
    assert.deepEqual(boundaryValid, {});

    const tooLong = validateOrganisationInput({
      name: 'N'.repeat(ORG_NAME_MAX_LENGTH + 1),
      description: 'D'.repeat(ORG_DESCRIPTION_MAX_LENGTH + 1),
    });
    assert.ok(tooLong.name);
    assert.ok(tooLong.description);

    assert.equal(validateOrganisationDescriptionUpdate('Updated description.'), null);
    assert.ok(validateOrganisationDescriptionUpdate('   '));
    assert.ok(
      validateOrganisationDescriptionUpdate('D'.repeat(ORG_DESCRIPTION_MAX_LENGTH + 1))
    );
  });

  it('validates opportunity field bounds matching firestore.rules limits', () => {
    assert.deepEqual(validateOpportunityInput(buildValidFormInput()), {});

    // Exact lower and upper boundaries pass
    const minValid = buildValidFormInput({
      title: 'A'.repeat(OPP_TITLE_MIN_LENGTH),
      description: 'D'.repeat(OPP_DESCRIPTION_MIN_LENGTH),
      type: 'TW',
      eligibility: 'All',
      location: 'OAU',
      deadline: '',
      eventDate: '',
      cost: '',
    });
    assert.deepEqual(validateOpportunityInput(minValid), {});

    const maxValid = buildValidFormInput({
      title: 'T'.repeat(OPP_TITLE_MAX_LENGTH),
      description: 'D'.repeat(OPP_DESCRIPTION_MAX_LENGTH),
      type: 'Y'.repeat(OPP_TYPE_MAX_LENGTH),
      eligibility: 'E'.repeat(OPP_ELIGIBILITY_MAX_LENGTH),
      location: 'L'.repeat(OPP_LOCATION_MAX_LENGTH),
      cost: 'C'.repeat(OPP_COST_MAX_LENGTH),
      registrationUrl: `https://example.org/${'a'.repeat(OPP_URL_MAX_LENGTH - 20)}`,
    });
    assert.deepEqual(validateOpportunityInput(maxValid), {});

    // Exceeding boundaries fails
    const oversized = validateOpportunityInput(
      buildValidFormInput({
        title: 'T'.repeat(OPP_TITLE_MAX_LENGTH + 1),
        description: 'D'.repeat(OPP_DESCRIPTION_MAX_LENGTH + 1),
        type: 'Y'.repeat(OPP_TYPE_MAX_LENGTH + 1),
        eligibility: 'E'.repeat(OPP_ELIGIBILITY_MAX_LENGTH + 1),
        location: 'L'.repeat(OPP_LOCATION_MAX_LENGTH + 1),
        cost: 'C'.repeat(OPP_COST_MAX_LENGTH + 1),
        registrationUrl: `https://example.org/${'a'.repeat(OPP_URL_MAX_LENGTH)}`,
      })
    );
    assert.ok(oversized.title);
    assert.ok(oversized.description);
    assert.ok(oversized.type);
    assert.ok(oversized.eligibility);
    assert.ok(oversized.location);
    assert.ok(oversized.cost);
    assert.ok(oversized.registrationUrl);
  });

  it('enforces HTTPS-only registration URLs using URL parsing and rejects unsafe schemes', () => {
    assert.equal(validateRegistrationUrl('https://oauife.edu.ng/apply'), null);
    assert.equal(
      extractSafeHttpsDomain('https://events.oauife.edu.ng/register?id=4'),
      'events.oauife.edu.ng'
    );

    assert.ok(validateRegistrationUrl('http://example.org/register'));
    assert.ok(validateRegistrationUrl('javascript:alert(1)'));
    assert.ok(validateRegistrationUrl('data:text/html,<script>alert(1)</script>'));
    assert.ok(validateRegistrationUrl('ftp://example.org/file'));
    assert.ok(validateRegistrationUrl('https://user:pass@example.org/login'));
    assert.ok(validateRegistrationUrl('https://not-a-domain'));
    assert.ok(validateRegistrationUrl('not a url'));

    assert.equal(extractSafeHttpsDomain('http://example.org/register'), null);
    assert.equal(extractSafeHttpsDomain('javascript:alert(1)'), null);
  });

  it('round-trips WAT datetime inputs cleanly and rejects invalid calendar dates', () => {
    const parsed = parseWatDatetimeInputValue('2026-11-24T14:30');
    assert.ok(parsed instanceof Date);
    assert.equal(toWatDatetimeInputValue(parsed), '2026-11-24T14:30');
    assert.equal(parseWatDatetimeInputValue('2026-02-30T10:00'), null);
    assert.equal(parseWatDatetimeInputValue('invalid-date'), null);
  });

  it('calculates effective opportunity status from stored status and deadline without mutating stored data', () => {
    const nowMs = Date.UTC(2026, 10, 24, 12, 0, 0);
    const future = new Date(nowMs + 86_400_000);
    const past = new Date(nowMs - 86_400_000);

    assert.equal(getEffectiveOpportunityStatus('open', future, nowMs), 'open');
    assert.equal(getEffectiveOpportunityStatus('open', past, nowMs), 'expired');
    assert.equal(getEffectiveOpportunityStatus('upcoming', future, nowMs), 'upcoming');
    assert.equal(getEffectiveOpportunityStatus('upcoming', past, nowMs), 'expired');
    assert.equal(getEffectiveOpportunityStatus('closed', future, nowMs), 'closed');
    assert.equal(getEffectiveOpportunityStatus('closed', past, nowMs), 'closed');
    assert.equal(getEffectiveOpportunityStatus('expired', future, nowMs), 'expired');
    assert.equal(getEffectiveOpportunityStatus('expired', past, nowMs), 'expired');
    assert.equal(getEffectiveOpportunityStatus('open', null, nowMs), 'open');
    assert.equal(getEffectiveOpportunityStatus('upcoming', undefined, nowMs), 'upcoming');
    assert.equal(getEffectiveOpportunityStatus('closed', null, nowMs), 'closed');
  });

  it('filters opportunities across keyword, category, type, format, location, and status', () => {
    const nowMs = Date.UTC(2026, 10, 24, 12, 0, 0);
    const future = new Date(nowMs + 86_400_000 * 5);
    const past = new Date(nowMs - 86_400_000 * 2);

    const sampleRecords = [
      {
        title: 'AI & Systems Hackathon',
        description: 'Build campus utilities in 48 hours.',
        organiserName: 'OAU Tech Society',
        eligibility: 'All Engineering and Science students',
        category: 'software-digital' as const,
        type: 'Hackathons',
        format: 'in-person' as const,
        location: 'Faculty of Technology, OAU',
        status: 'open' as const,
        deadline: future,
      },
      {
        title: 'Civic Policy Colloquium',
        description: 'Open dialogue on local governance.',
        organiserName: 'OAU Civic Forum',
        eligibility: 'Open to all faculties',
        category: 'civic-policy' as const,
        type: 'Conferences',
        format: 'hybrid' as const,
        location: 'Oduduwa Hall, OAU',
        status: 'open' as const,
        deadline: past, // Effectively expired
      },
      {
        title: 'Campus Basketball Trials',
        description: 'Recreational trials for campus teams.',
        organiserName: 'OAU Sports Club',
        eligibility: 'All OAU students',
        category: 'sports-physical' as const,
        type: 'Student communities',
        format: 'in-person' as const,
        location: 'OAU Sports Complex',
        status: 'upcoming' as const,
        deadline: future,
      },
      {
        title: 'Hardware PCB Lab',
        description: 'Closed hands-on board assembly.',
        organiserName: 'Hardware Guild',
        eligibility: 'Part 2 to 5 students',
        category: 'hardware-engineering' as const,
        type: 'Workshops',
        format: 'online' as const,
        location: 'Online',
        status: 'closed' as const,
        deadline: future,
      },
    ];

    const defaultActive: OpportunityFilterState = {
      query: '',
      category: 'all',
      type: 'all',
      format: 'all',
      location: '',
      status: 'active',
    };

    const activeResults = filterOpportunities(sampleRecords, defaultActive, nowMs);
    assert.deepEqual(
      activeResults.map((r) => r.title),
      ['AI & Systems Hackathon', 'Campus Basketball Trials']
    );

    const expiredResults = filterOpportunities(
      sampleRecords,
      { ...defaultActive, status: 'expired' },
      nowMs
    );
    assert.deepEqual(
      expiredResults.map((r) => r.title),
      ['Civic Policy Colloquium']
    );

    const keywordAndLocation = filterOpportunities(
      sampleRecords,
      {
        ...defaultActive,
        status: 'all',
        query: 'oduduwa governance',
      },
      nowMs
    );
    // "oduduwa" is in location (not keyword haystack), "governance" is in description
    assert.deepEqual(keywordAndLocation.map((r) => r.title), []);

    const keywordDescription = filterOpportunities(
      sampleRecords,
      {
        ...defaultActive,
        status: 'all',
        query: 'governance',
        location: 'oduduwa',
      },
      nowMs
    );
    assert.deepEqual(
      keywordDescription.map((r) => r.title),
      ['Civic Policy Colloquium']
    );

    const eligibilitySearch = filterOpportunities(
      sampleRecords,
      {
        ...defaultActive,
        status: 'all',
        query: 'part 2 to 5',
        format: 'online',
      },
      nowMs
    );
    assert.deepEqual(
      eligibilitySearch.map((r) => r.title),
      ['Hardware PCB Lab']
    );
  });
});
