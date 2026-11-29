import { useState } from 'react';
import { CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getOpportunityDetailPath, ROUTES } from '../../config/navigation';
import { formatFirestoreQueryErrorMessage } from '../../services/firebase/opportunities';
import { formatWatDateTime } from '../../services/firebase/opportunityValidation';
import {
  PARTICIPATION_NOTES_MAX_LENGTH,
  PARTICIPATION_TITLE_MAX_LENGTH,
  validateParticipationInput,
} from '../../services/firebase/participationValidation';
import {
  ParticipationFormInput,
  ParticipationRecord,
  ParticipationTargetType,
} from '../../types/participation';

interface ParticipationHistorySectionProps {
  records: ParticipationRecord[];
  onCreateRecord: (input: ParticipationFormInput) => Promise<void>;
  onUpdateRecord: (
    recordId: string,
    updates: { targetTitle: string; notes: string }
  ) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
}

export function ParticipationHistorySection({
  records,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
}: ParticipationHistorySectionProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [targetType, setTargetType] =
    useState<ParticipationTargetType>('experience');
  const [targetId, setTargetId] = useState('');
  const [targetTitle, setTargetTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingNew, setIsSavingNew] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const resolvedId =
      targetId.trim() || `self-exp-${Date.now().toString(36)}`;
    const payload: ParticipationFormInput = {
      targetType,
      targetId: resolvedId,
      targetTitle,
      notes,
    };
    const errors = validateParticipationInput(payload);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      setFormError(firstError);
      return;
    }

    setIsSavingNew(true);
    setFormError(null);
    try {
      await onCreateRecord(payload);
      setTargetId('');
      setTargetTitle('');
      setNotes('');
      setShowAddForm(false);
    } catch (error) {
      setFormError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not save self-reported completion record.'
        )
      );
    } finally {
      setIsSavingNew(false);
    }
  };

  const startEdit = (record: ParticipationRecord) => {
    setEditingId(record.id);
    setEditTitle(record.targetTitle);
    setEditNotes(record.notes ?? '');
    setEditError(null);
  };

  const handleSaveEdit = async (recordId: string) => {
    const errors = validateParticipationInput({
      targetType: 'opportunity',
      targetId: 'placeholder-id',
      targetTitle: editTitle,
      notes: editNotes,
    });
    const firstError = errors.targetTitle || errors.notes;
    if (firstError) {
      setEditError(firstError);
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);
    try {
      await onUpdateRecord(recordId, {
        targetTitle: editTitle,
        notes: editNotes,
      });
      setEditingId(null);
    } catch (error) {
      setEditError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update participation record.'
        )
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (recordId: string) => {
    setDeletingId(recordId);
    setActionError(null);
    try {
      await onDeleteRecord(recordId);
    } catch (error) {
      setActionError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not delete participation record.'
        )
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-labelledby="participation-history-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6"
    >
      <div className="flex flex-col gap-3 border-b border-[#E5DFD3] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 text-[#162A4C]"
              aria-hidden="true"
            />
            <h2
              id="participation-history-heading"
              className="font-serif text-xl font-semibold text-[#181B22]"
            >
              Self-Reported Completion History ({records.length})
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#545A68]">
            Every record here is self-reported and private to you—never
            independently verified or visible to organisers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setFormError(null);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{showAddForm ? 'Close form' : 'Log completed experience'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={(event) => void handleCreate(event)}
          className="mt-5 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4 space-y-4"
        >
          <p className="text-xs text-[#545A68]">
            You can mark published opportunities completed from their detail
            page, or log any campus experience completion here manually.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="part-target-type"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Activity type
              </label>
              <select
                id="part-target-type"
                value={targetType}
                onChange={(event) =>
                  setTargetType(event.target.value as ParticipationTargetType)
                }
                className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
              >
                <option value="experience">Experience</option>
                <option value="opportunity">Opportunity</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="part-target-title"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Activity title *
              </label>
              <input
                id="part-target-title"
                type="text"
                required
                maxLength={PARTICIPATION_TITLE_MAX_LENGTH}
                value={targetTitle}
                onChange={(event) => setTargetTitle(event.target.value)}
                placeholder="e.g. OAU Renewable Energy Workshop"
                className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="part-notes"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Notes (optional, max {PARTICIPATION_NOTES_MAX_LENGTH} characters)
            </label>
            <textarea
              id="part-notes"
              rows={2}
              maxLength={PARTICIPATION_NOTES_MAX_LENGTH}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Summary of what you completed or explored..."
              className="mt-1.5 w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-[#B45309]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isSavingNew}
              className="inline-flex min-h-[44px] items-center rounded-md bg-[#162A4C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
            >
              {isSavingNew ? 'Saving...' : 'Save self-reported completion'}
            </button>
          </div>
        </form>
      )}

      {actionError && (
        <p role="alert" className="mt-4 text-xs font-medium text-[#B45309]">
          {actionError}
        </p>
      )}

      {records.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-[#545A68]">
          No self-reported completions logged yet. Mark an opportunity or
          approved community experience as completed, or record an activity
          above.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {records.map((record) => {
            const isEditing = editingId === record.id;
            const isDeleting = deletingId === record.id;

            return (
              <li
                key={record.id}
                className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                        Activity title
                      </label>
                      <input
                        type="text"
                        maxLength={PARTICIPATION_TITLE_MAX_LENGTH}
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-sm text-[#181B22]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                        Notes
                      </label>
                      <textarea
                        rows={2}
                        maxLength={PARTICIPATION_NOTES_MAX_LENGTH}
                        value={editNotes}
                        onChange={(event) => setEditNotes(event.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-sm text-[#181B22]"
                      />
                    </div>
                    {editError && (
                      <p role="alert" className="text-xs font-medium text-[#B45309]">
                        {editError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isSavingEdit}
                        onClick={() => void handleSaveEdit(record.id)}
                        className="inline-flex min-h-[38px] items-center rounded-md bg-[#162A4C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
                      >
                        {isSavingEdit ? 'Saving...' : 'Save changes'}
                      </button>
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
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono uppercase tracking-wider text-[#B45309]">
                          Self-reported · {record.targetType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#545A68]">
                          Completed {formatWatDateTime(record.completedAt, 'just now')}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-serif text-base font-semibold text-[#181B22]">
                        {record.targetType === 'opportunity' &&
                        !record.targetId.startsWith('self-exp-') ? (
                          <Link
                            to={getOpportunityDetailPath(record.targetId)}
                            className="hover:text-[#162A4C]"
                          >
                            {record.targetTitle}
                          </Link>
                        ) : (
                          record.targetTitle
                        )}
                      </h3>
                      {record.notes && (
                        <p className="mt-1.5 whitespace-pre-line text-sm text-[#545A68]">
                          {record.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={ROUTES.DISCOVER}
                        state={{
                          prefillReflectionTitle: record.targetTitle,
                          prefillReflectionText: record.notes ?? '',
                        }}
                        className="inline-flex min-h-[36px] items-center rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6]"
                      >
                        Reflect with AI
                      </Link>
                      <button
                        type="button"
                        onClick={() => startEdit(record)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs font-medium text-[#181B22] hover:bg-[#F3EFE6]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(record.id)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#545A68] hover:bg-[#F3EFE6] hover:text-[#181B22] disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    </div>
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
