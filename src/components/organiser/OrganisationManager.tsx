import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import { OrganisationVerificationIndicator } from '../opportunities/OpportunityMeta';
import { formatFirestoreQueryErrorMessage } from '../../services/firebase/opportunities';
import {
  createActiveOrganiserOrganisation,
  updateOrganisationDescription,
} from '../../services/firebase/organisations';
import {
  formatWatDateTime,
  ORG_DESCRIPTION_MAX_LENGTH,
  ORG_NAME_MAX_LENGTH,
  validateOrganisationDescriptionUpdate,
  validateOrganisationInput,
} from '../../services/firebase/opportunityValidation';
import { OrganisationRecord } from '../../types/opportunity';

interface OrganisationManagerProps {
  uid: string;
  organisations: OrganisationRecord[];
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  onOrganisationChanged: () => Promise<void> | void;
}

export function OrganisationManager({
  uid,
  organisations,
  isLoading,
  errorMessage,
  onRetry,
  onOrganisationChanged,
}: OrganisationManagerProps) {
  const existingOrg = organisations[0] ?? null;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    description?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (existingOrg) {
      setDescription(existingOrg.description);
      setFieldErrors({});
    }
  }, [existingOrg]);

  const handleCreateSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    const errors = validateOrganisationInput({ name, description });
    setFieldErrors(errors);
    if (errors.name || errors.description) {
      return;
    }

    setIsSubmitting(true);
    try {
      await createActiveOrganiserOrganisation(uid, { name, description });
      setName('');
      setDescription('');
      setSubmitSuccess(
        'Organisation profile created. You can now publish opportunities under this organisation.'
      );
      await onOrganisationChanged();
    } catch (error) {
      setSubmitError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not create organisation profile.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateDescription = async (event: FormEvent) => {
    event.preventDefault();
    if (!existingOrg) {
      return;
    }

    setSubmitError(null);
    setSubmitSuccess(null);

    const descError = validateOrganisationDescriptionUpdate(description);
    if (descError) {
      setFieldErrors({ description: descError });
      return;
    }
    setFieldErrors({});

    setIsSubmitting(true);
    try {
      await updateOrganisationDescription(existingOrg.id, description);
      setSubmitSuccess('Organisation description updated.');
      await onOrganisationChanged();
    } catch (error) {
      setSubmitError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update organisation description.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="organisation-profile-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="flex flex-col gap-3 border-b border-[#E5DFD3] pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[#162A4C]">
            <Building2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2
              id="organisation-profile-heading"
              className="font-serif text-2xl font-semibold text-[#181B22]"
            >
              Organisation profile
            </h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#545A68]">
            Each active organiser account manages one organisation profile for
            opportunity attribution.
          </p>
        </div>

        {existingOrg && (
          <div className="shrink-0">
            <OrganisationVerificationIndicator
              verificationStatus={existingOrg.verificationStatus}
            />
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="mt-6 space-y-3">
          <div className="h-5 w-60 rounded bg-[#F3EFE6]" />
          <div className="h-20 w-full rounded bg-[#F3EFE6]" />
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 rounded-md border border-[#B45309]/40 bg-[#FEF3C7]/40 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-sm text-[#181B22]">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : existingOrg ? (
        <div className="mt-6 space-y-6">
          <dl className="grid grid-cols-1 gap-4 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Organisation name
              </dt>
              <dd className="mt-1 font-semibold text-[#181B22]">
                {existingOrg.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Verification status
              </dt>
              <dd className="mt-1">
                <OrganisationVerificationIndicator
                  verificationStatus={existingOrg.verificationStatus}
                />
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Last updated
              </dt>
              <dd className="mt-1 text-[#181B22]">
                {formatWatDateTime(existingOrg.updatedAt)}
              </dd>
            </div>
          </dl>

          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#545A68]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#162A4C]" aria-hidden="true" />
            <p>
              Organisation name and verification status are read-only here so
              published opportunity attribution stays consistent. You can update
              your organisation description below at any time.
            </p>
          </div>

          <form onSubmit={(e) => void handleUpdateDescription(e)} className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="org-edit-description"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
                >
                  Organisation description
                </label>
                <span className="font-mono text-xs text-[#545A68]">
                  {description.trim().length}/{ORG_DESCRIPTION_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="org-edit-description"
                rows={4}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (fieldErrors.description) {
                    setFieldErrors({});
                  }
                }}
                maxLength={ORG_DESCRIPTION_MAX_LENGTH}
                className="mt-2 w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#181B22]"
              />
              {fieldErrors.description && (
                <p className="mt-1.5 text-xs text-[#B45309]">
                  {fieldErrors.description}
                </p>
              )}
            </div>

            {submitError && (
              <p role="alert" className="text-xs font-medium text-[#B45309]">
                {submitError}
              </p>
            )}

            {submitSuccess && (
              <p
                role="status"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#162A4C]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{submitSuccess}</span>
              </p>
            )}

            <div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
              >
                {isSubmitting ? 'Saving description...' : 'Save description'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <form onSubmit={(e) => void handleCreateSubmit(e)} className="mt-6 space-y-5">
          <div className="rounded-md border border-[#E5DFD3] bg-[#F3EFE6]/60 p-4 text-xs leading-relaxed text-[#545A68]">
            Create your organisation profile before publishing opportunities. New
            organisations start with <strong>Unverified organisation</strong>{' '}
            status, and the organisation name cannot be changed after creation.
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="org-create-name"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Organisation name
              </label>
              <span className="font-mono text-xs text-[#545A68]">
                {name.trim().length}/{ORG_NAME_MAX_LENGTH}
              </span>
            </div>
            <input
              id="org-create-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
              maxLength={ORG_NAME_MAX_LENGTH}
              placeholder="e.g. OAU Software Engineering Society"
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
            />
            {fieldErrors.name && (
              <p className="mt-1.5 text-xs text-[#B45309]">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="org-create-description"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Organisation description
              </label>
              <span className="font-mono text-xs text-[#545A68]">
                {description.trim().length}/{ORG_DESCRIPTION_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="org-create-description"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              maxLength={ORG_DESCRIPTION_MAX_LENGTH}
              placeholder="Describe your student club, research lab, faculty group, or campus initiative..."
              className="mt-2 w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#181B22]"
            />
            {fieldErrors.description && (
              <p className="mt-1.5 text-xs text-[#B45309]">
                {fieldErrors.description}
              </p>
            )}
          </div>

          {submitError && (
            <p role="alert" className="text-xs font-medium text-[#B45309]">
              {submitError}
            </p>
          )}

          {submitSuccess && (
            <p
              role="status"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#162A4C]"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{submitSuccess}</span>
            </p>
          )}

          <div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
            >
              {isSubmitting
                ? 'Creating organisation...'
                : 'Create organisation profile'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
