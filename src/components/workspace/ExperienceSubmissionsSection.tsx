import { useState } from 'react';
import {
  AlertCircle,
  Edit3,
  FilePlus2,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { STARTING_FIELDS } from '../../config/fields';
import { formatFirestoreQueryErrorMessage } from '../../services/firebase/opportunities';
import {
  formatWatDateTime,
  getCategoryTitle,
} from '../../services/firebase/opportunityValidation';
import {
  canAuthorEditExperience,
  canAuthorResubmitExperience,
  canAuthorWithdrawExperience,
  EXPERIENCE_DESCRIPTION_MAX_LENGTH,
  EXPERIENCE_TITLE_MAX_LENGTH,
  formatExperienceReviewStatusLabel,
  validateExperienceSubmissionInput,
} from '../../services/firebase/participationValidation';
import { OpportunityCategoryValue } from '../../types/opportunity';
import {
  ExperienceSubmissionInput,
  ExperienceSubmissionRecord,
} from '../../types/participation';

interface ExperienceSubmissionsSectionProps {
  submissions: ExperienceSubmissionRecord[];
  onCreateSubmission: (input: ExperienceSubmissionInput) => Promise<void>;
  onUpdateSubmission: (
    experienceId: string,
    input: ExperienceSubmissionInput,
    options?: { resubmitForReview?: boolean }
  ) => Promise<void>;
  onDeleteSubmission: (experienceId: string) => Promise<void>;
}

const CATEGORY_OPTIONS: { value: OpportunityCategoryValue; label: string }[] = [
  ...STARTING_FIELDS.map((field) => ({ value: field.id, label: field.title })),
  { value: 'other', label: 'Other' },
];

export function ExperienceSubmissionsSection({
  submissions,
  onCreateSubmission,
  onUpdateSubmission,
  onDeleteSubmission,
}: ExperienceSubmissionsSectionProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] =
    useState<OpportunityCategoryValue>('software-digital');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] =
    useState<OpportunityCategoryValue>('software-digital');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: ExperienceSubmissionInput = { title, description, category };
    const errors = validateExperienceSubmissionInput(payload);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      setFormError(firstError);
      return;
    }

    setIsCreating(true);
    setFormError(null);
    try {
      await onCreateSubmission(payload);
      setTitle('');
      setDescription('');
      setCategory('software-digital');
      setShowCreateForm(false);
    } catch (error) {
      setFormError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not submit your experience right now.'
        )
      );
    } finally {
      setIsCreating(false);
    }
  };

  const startEdit = (item: ExperienceSubmissionRecord) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditDescription(item.description);
    setEditCategory(item.category);
    setEditError(null);
  };

  const handleSaveEdit = async (
    item: ExperienceSubmissionRecord,
    resubmitForReview: boolean
  ) => {
    const payload: ExperienceSubmissionInput = {
      title: editTitle,
      description: editDescription,
      category: editCategory,
    };
    const errors = validateExperienceSubmissionInput(payload);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      setEditError(firstError);
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);
    try {
      await onUpdateSubmission(item.id, payload, { resubmitForReview });
      setEditingId(null);
    } catch (error) {
      setEditError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update experience submission.'
        )
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (experienceId: string) => {
    setDeletingId(experienceId);
    setActionError(null);
    try {
      await onDeleteSubmission(experienceId);
    } catch (error) {
      setActionError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not withdraw experience submission.'
        )
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-labelledby="experience-submissions-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6"
    >
      <div className="flex flex-col gap-3 border-b border-[#E5DFD3] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FilePlus2
              className="h-4 w-4 text-[#162A4C]"
              aria-hidden="true"
            />
            <h2
              id="experience-submissions-heading"
              className="font-serif text-xl font-semibold text-[#181B22]"
            >
              Student Experience Submissions ({submissions.length})
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#545A68]">
            Submitted experiences remain private to you and administrators until
            approved by an admin. Approved entries appear in the public
            community experiences section.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setFormError(null);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          <span>
            {showCreateForm ? 'Close form' : 'Submit campus experience'}
          </span>
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={(event) => void handleCreate(event)}
          className="mt-5 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4 space-y-4"
        >
          <div className="flex items-start gap-2 rounded-md border border-[#E5DFD3] bg-white p-3 text-xs text-[#545A68]">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-[#162A4C]"
              aria-hidden="true"
            />
            <p>
              New submissions enter as <strong className="text-[#181B22]">pending</strong>{' '}
              and are hidden from public view until an administrator reviews and
              approves them.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exp-title"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Experience title *
              </label>
              <input
                id="exp-title"
                type="text"
                required
                maxLength={EXPERIENCE_TITLE_MAX_LENGTH}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Peer Embedded Systems Study Group"
                className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
              />
            </div>

            <div>
              <label
                htmlFor="exp-category"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Category *
              </label>
              <select
                id="exp-category"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as OpportunityCategoryValue)
                }
                className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="exp-description"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Description * (10–{EXPERIENCE_DESCRIPTION_MAX_LENGTH} characters)
            </label>
            <textarea
              id="exp-description"
              rows={4}
              required
              maxLength={EXPERIENCE_DESCRIPTION_MAX_LENGTH}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the campus experience, what students did, and why others might explore something similar..."
              className="mt-1.5 w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-[#B45309]">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={isCreating}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>
              {isCreating ? 'Submitting for review...' : 'Submit for review'}
            </span>
          </button>
        </form>
      )}

      {actionError && (
        <p role="alert" className="mt-4 text-xs font-medium text-[#B45309]">
          {actionError}
        </p>
      )}

      {submissions.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-[#545A68]">
          You have not submitted any community experiences yet. Share a student
          learning experience above to submit it for administrator review.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {submissions.map((item) => {
            const isEditing = editingId === item.id;
            const isDeleting = deletingId === item.id;
            const canEdit = canAuthorEditExperience(item.reviewStatus);
            const canResubmit = canAuthorResubmitExperience(item.reviewStatus);
            const canWithdraw = canAuthorWithdrawExperience(item.reviewStatus);

            return (
              <li
                key={item.id}
                className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                          Title
                        </label>
                        <input
                          type="text"
                          maxLength={EXPERIENCE_TITLE_MAX_LENGTH}
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                          className="mt-1 min-h-[40px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-sm text-[#181B22]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                          Category
                        </label>
                        <select
                          value={editCategory}
                          onChange={(event) =>
                            setEditCategory(
                              event.target.value as OpportunityCategoryValue
                            )
                          }
                          className="mt-1 min-h-[40px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-sm text-[#181B22]"
                        >
                          {CATEGORY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                        Description
                      </label>
                      <textarea
                        rows={4}
                        maxLength={EXPERIENCE_DESCRIPTION_MAX_LENGTH}
                        value={editDescription}
                        onChange={(event) =>
                          setEditDescription(event.target.value)
                        }
                        className="mt-1 w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-sm text-[#181B22]"
                      />
                    </div>

                    {editError && (
                      <p role="alert" className="text-xs font-medium text-[#B45309]">
                        {editError}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {canResubmit ? (
                        <>
                          <button
                            type="button"
                            disabled={isSavingEdit}
                            onClick={() => void handleSaveEdit(item, true)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#162A4C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isSavingEdit
                                ? 'Resubmitting...'
                                : 'Save & resubmit for review'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isSavingEdit}
                            onClick={() => void handleSaveEdit(item, false)}
                            className="inline-flex min-h-[38px] items-center rounded-md border border-[#E5DFD3] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60"
                          >
                            Save draft edits
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isSavingEdit}
                          onClick={() => void handleSaveEdit(item, false)}
                          className="inline-flex min-h-[38px] items-center rounded-md bg-[#162A4C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
                        >
                          {isSavingEdit ? 'Saving...' : 'Save changes'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex min-h-[38px] items-center rounded-md border border-[#E5DFD3] bg-white px-3.5 py-1.5 text-xs font-medium text-[#545A68] hover:bg-[#F3EFE6]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono text-[#B45309]">
                            {getCategoryTitle(item.category)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              item.reviewStatus === 'approved'
                                ? 'text-[#162A4C]'
                                : item.reviewStatus === 'changes_requested' ||
                                    item.reviewStatus === 'rejected'
                                  ? 'text-[#B45309]'
                                  : 'text-[#545A68]'
                            }`}
                          >
                            {formatExperienceReviewStatusLabel(
                              item.reviewStatus
                            )}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#545A68]">
                            Updated {formatWatDateTime(item.updatedAt, 'just now')}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-serif text-base font-semibold text-[#181B22]">
                          {item.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6]"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {canResubmit ? 'Edit & resubmit' : 'Edit'}
                            </span>
                          </button>
                        )}
                        {canWithdraw && (
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDelete(item.id)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#545A68] hover:bg-[#F3EFE6] hover:text-[#181B22] disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isDeleting ? 'Deleting...' : 'Withdraw'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#545A68]">
                      {item.description}
                    </p>

                    {item.reviewNote && (
                      <div className="mt-3 flex items-start gap-2 rounded-md border border-[#B45309]/30 bg-[#FEF3C7]/40 p-3 text-xs text-[#181B22]">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                          aria-hidden="true"
                        />
                        <div>
                          <span className="font-semibold">
                            Administrator review note:
                          </span>{' '}
                          {item.reviewNote}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
