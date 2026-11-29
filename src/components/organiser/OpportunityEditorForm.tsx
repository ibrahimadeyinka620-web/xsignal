import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { STARTING_FIELDS } from '../../config/fields';
import {
  createOrganiserOpportunity,
  formatFirestoreQueryErrorMessage,
  updateOrganiserOpportunity,
} from '../../services/firebase/opportunities';
import {
  extractSafeHttpsDomain,
  isCanonicalOpportunityType,
  OPP_COST_MAX_LENGTH,
  OPP_DESCRIPTION_MAX_LENGTH,
  OPP_ELIGIBILITY_MAX_LENGTH,
  OPP_LOCATION_MAX_LENGTH,
  OPP_TITLE_MAX_LENGTH,
  OPP_URL_MAX_LENGTH,
  OpportunityValidationErrors,
  toWatDatetimeInputValue,
  validateOpportunityInput,
} from '../../services/firebase/opportunityValidation';
import {
  CANONICAL_OPPORTUNITY_TYPES,
  OpportunityCategoryValue,
  OpportunityFormInput,
  OpportunityFormatValue,
  OpportunityRecord,
  OpportunityRecordStatus,
  OrganisationRecord,
  PublicationStatus,
} from '../../types/opportunity';

interface OpportunityEditorFormProps {
  uid: string;
  organisation: OrganisationRecord;
  editingOpportunity: OpportunityRecord | null;
  onCancelEdit: () => void;
  onSaved: (message: string) => Promise<void> | void;
}

function createInitialFormState(
  organisationId: string,
  editing: OpportunityRecord | null
): OpportunityFormInput {
  if (editing) {
    return {
      title: editing.title,
      description: editing.description,
      organiserId: editing.organiserId,
      category: editing.category,
      type: editing.type,
      format: editing.format,
      eligibility: editing.eligibility,
      location: editing.location,
      deadline: toWatDatetimeInputValue(editing.deadline),
      eventDate: toWatDatetimeInputValue(editing.eventDate),
      cost: editing.cost ?? '',
      registrationUrl: editing.registrationUrl,
      status: editing.status,
      publicationStatus: editing.publicationStatus,
    };
  }

  return {
    title: '',
    description: '',
    organiserId: organisationId,
    category: STARTING_FIELDS[0].id,
    type: CANONICAL_OPPORTUNITY_TYPES[0],
    format: 'in-person',
    eligibility: '',
    location: '',
    deadline: '',
    eventDate: '',
    cost: '',
    registrationUrl: '',
    status: 'open',
    publicationStatus: 'draft',
  };
}

export function OpportunityEditorForm({
  uid,
  organisation,
  editingOpportunity,
  onCancelEdit,
  onSaved,
}: OpportunityEditorFormProps) {
  const [form, setForm] = useState<OpportunityFormInput>(() =>
    createInitialFormState(organisation.id, editingOpportunity)
  );
  const [errors, setErrors] = useState<OpportunityValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setForm(createInitialFormState(organisation.id, editingOpportunity));
    setErrors({});
    setSubmitError(null);
  }, [organisation.id, editingOpportunity]);

  const updateField = <K extends keyof OpportunityFormInput>(
    key: K,
    value: OpportunityFormInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const nextPayload: OpportunityFormInput = {
      ...form,
      organiserId: editingOpportunity?.organiserId ?? organisation.id,
    };
    const validationErrors = validateOpportunityInput(nextPayload);
    setErrors(validationErrors);

    if (Object.values(validationErrors).some(Boolean)) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingOpportunity) {
        await updateOrganiserOpportunity(editingOpportunity.id, nextPayload);
        await onSaved(`Updated "${nextPayload.title.trim()}".`);
      } else {
        await createOrganiserOpportunity(uid, organisation, nextPayload);
        setForm(createInitialFormState(organisation.id, null));
        await onSaved(
          nextPayload.publicationStatus === 'published'
            ? `Published "${nextPayload.title.trim()}" to the public directory.`
            : `Saved "${nextPayload.title.trim()}" as ${nextPayload.publicationStatus}.`
        );
      }
    } catch (error) {
      setSubmitError(
        formatFirestoreQueryErrorMessage(
          error,
          'Unable to save this opportunity.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const safeDomainPreview = extractSafeHttpsDomain(form.registrationUrl);
  const hasLegacyType =
    editingOpportunity && !isCanonicalOpportunityType(editingOpportunity.type);

  return (
    <section
      aria-labelledby="opportunity-editor-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="flex flex-col gap-3 border-b border-[#E5DFD3] pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            {editingOpportunity ? 'Edit Listing' : 'New Listing'}
          </p>
          <h2
            id="opportunity-editor-heading"
            className="mt-1 font-serif text-2xl font-semibold text-[#181B22]"
          >
            {editingOpportunity
              ? `Edit: ${editingOpportunity.title}`
              : 'Publish an opportunity'}
          </h2>
          <p className="mt-2 text-xs text-[#545A68]">
            Attribution: <strong>Created by {organisation.name}</strong> (
            {organisation.verificationStatus === 'verified'
              ? 'Verified organisation'
              : 'Unverified organisation'}
            ). Verification status is read-only.
          </p>
        </div>

        {editingOpportunity && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-4 py-2 text-xs font-semibold text-[#181B22] hover:bg-[#F3EFE6] sm:self-auto"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Cancel edit</span>
          </button>
        )}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="opp-title"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Opportunity title
            </label>
            <span className="font-mono text-xs text-[#545A68]">
              {form.title.trim().length}/{OPP_TITLE_MAX_LENGTH}
            </span>
          </div>
          <input
            id="opp-title"
            type="text"
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
            maxLength={OPP_TITLE_MAX_LENGTH}
            placeholder="e.g. OAU Civic Tech Hackathon 2026"
            className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
          />
          {errors.title && (
            <p className="mt-1.5 text-xs text-[#B45309]">{errors.title}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="opp-category"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Starting category
            </label>
            <select
              id="opp-category"
              value={form.category}
              onChange={(e) =>
                updateField('category', e.target.value as OpportunityCategoryValue)
              }
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              {STARTING_FIELDS.map((field) => (
                <option key={field.id} value={field.id}>
                  {field.title}
                </option>
              ))}
              {editingOpportunity?.category === 'other' && (
                <option value="other">Other</option>
              )}
            </select>
            {errors.category && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.category}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="opp-type"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Opportunity type
            </label>
            <select
              id="opp-type"
              value={form.type}
              onChange={(e) => updateField('type', e.target.value)}
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              {hasLegacyType && editingOpportunity && (
                <option value={editingOpportunity.type}>
                  {editingOpportunity.type}
                </option>
              )}
              {CANONICAL_OPPORTUNITY_TYPES.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption}
                </option>
              ))}
            </select>
            {errors.type && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.type}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="opp-format"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Attendance format
            </label>
            <select
              id="opp-format"
              value={form.format}
              onChange={(e) =>
                updateField('format', e.target.value as OpportunityFormatValue)
              }
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              <option value="in-person">In-person</option>
              <option value="hybrid">Hybrid</option>
              <option value="online">Online</option>
            </select>
            {errors.format && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.format}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="opp-location"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Location
              </label>
              <span className="font-mono text-xs text-[#545A68]">
                {form.location.trim().length}/{OPP_LOCATION_MAX_LENGTH}
              </span>
            </div>
            <input
              id="opp-location"
              type="text"
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
              maxLength={OPP_LOCATION_MAX_LENGTH}
              placeholder="e.g. OAU White House / Online via Zoom"
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
            />
            {errors.location && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.location}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="opp-eligibility"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Eligibility
              </label>
              <span className="font-mono text-xs text-[#545A68]">
                {form.eligibility.trim().length}/{OPP_ELIGIBILITY_MAX_LENGTH}
              </span>
            </div>
            <input
              id="opp-eligibility"
              type="text"
              value={form.eligibility}
              onChange={(e) => updateField('eligibility', e.target.value)}
              maxLength={OPP_ELIGIBILITY_MAX_LENGTH}
              placeholder="e.g. All OAU undergraduate students"
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
            />
            {errors.eligibility && (
              <p className="mt-1.5 text-xs text-[#B45309]">
                {errors.eligibility}
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="opp-description"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Description
            </label>
            <span className="font-mono text-xs text-[#545A68]">
              {form.description.trim().length}/{OPP_DESCRIPTION_MAX_LENGTH}
            </span>
          </div>
          <textarea
            id="opp-description"
            rows={5}
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            maxLength={OPP_DESCRIPTION_MAX_LENGTH}
            placeholder="Describe what students will learn or build, schedule highlights, and what to prepare..."
            className="mt-2 w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#181B22]"
          />
          {errors.description && (
            <p className="mt-1.5 text-xs text-[#B45309]">{errors.description}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="opp-deadline"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Application deadline (WAT · optional)
            </label>
            <input
              id="opp-deadline"
              type="datetime-local"
              value={form.deadline}
              onChange={(e) => updateField('deadline', e.target.value)}
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            />
            {errors.deadline && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.deadline}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="opp-event-date"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Event date (WAT · optional)
            </label>
            <input
              id="opp-event-date"
              type="datetime-local"
              value={form.eventDate}
              onChange={(e) => updateField('eventDate', e.target.value)}
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            />
            {errors.eventDate && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.eventDate}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="opp-cost"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Cost (optional)
              </label>
              <span className="font-mono text-xs text-[#545A68]">
                {form.cost.trim().length}/{OPP_COST_MAX_LENGTH}
              </span>
            </div>
            <input
              id="opp-cost"
              type="text"
              value={form.cost}
              onChange={(e) => updateField('cost', e.target.value)}
              maxLength={OPP_COST_MAX_LENGTH}
              placeholder="e.g. Free or NGN 2,000"
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
            />
            {errors.cost && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.cost}</p>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="opp-url"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Official external registration URL (HTTPS)
            </label>
            <span className="font-mono text-xs text-[#545A68]">
              {form.registrationUrl.trim().length}/{OPP_URL_MAX_LENGTH}
            </span>
          </div>
          <input
            id="opp-url"
            type="url"
            value={form.registrationUrl}
            onChange={(e) => updateField('registrationUrl', e.target.value)}
            maxLength={OPP_URL_MAX_LENGTH}
            placeholder="https://example.org/register"
            className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
          />
          {errors.registrationUrl ? (
            <p className="mt-1.5 text-xs text-[#B45309]">
              {errors.registrationUrl}
            </p>
          ) : safeDomainPreview ? (
            <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-xs text-[#162A4C]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Verified HTTPS destination: {safeDomainPreview}</span>
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="opp-status"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Opportunity status
            </label>
            <select
              id="opp-status"
              value={form.status}
              onChange={(e) =>
                updateField('status', e.target.value as OpportunityRecordStatus)
              }
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              <option value="open">Open</option>
              <option value="upcoming">Upcoming</option>
              <option value="closed">Closed</option>
              <option value="expired">Expired</option>
            </select>
            {errors.status && (
              <p className="mt-1.5 text-xs text-[#B45309]">{errors.status}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="opp-publication-status"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Publication visibility
            </label>
            <select
              id="opp-publication-status"
              value={form.publicationStatus}
              onChange={(e) =>
                updateField(
                  'publicationStatus',
                  e.target.value as PublicationStatus
                )
              }
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              <option value="draft">Draft (private to you)</option>
              <option value="published">Published (visible in directory)</option>
              <option value="archived">Archived (hidden from directory)</option>
            </select>
            {errors.publicationStatus && (
              <p className="mt-1.5 text-xs text-[#B45309]">
                {errors.publicationStatus}
              </p>
            )}
          </div>
        </div>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-[#B45309]/40 bg-[#FEF3C7]/40 p-3.5 text-xs text-[#181B22]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
          >
            {isSubmitting
              ? editingOpportunity
                ? 'Saving changes...'
                : 'Saving listing...'
              : editingOpportunity
                ? 'Save changes'
                : form.publicationStatus === 'published'
                  ? 'Publish opportunity'
                  : 'Save opportunity'}
          </button>

          {editingOpportunity && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] transition-colors duration-150"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
