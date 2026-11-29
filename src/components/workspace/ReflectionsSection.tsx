import { useState } from 'react';
import { Edit3, Lock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/navigation';
import { formatFirestoreQueryErrorMessage } from '../../services/firebase/opportunities';
import { formatWatDateTime } from '../../services/firebase/opportunityValidation';
import {
  REFLECTION_CONTENT_MAX_LENGTH,
  REFLECTION_TITLE_MAX_LENGTH,
  validateReflectionInput,
} from '../../services/firebase/participationValidation';
import {
  ParticipationRecord,
  ReflectionFormInput,
  StudentReflectionRecord,
} from '../../types/participation';

interface ReflectionsSectionProps {
  reflections: StudentReflectionRecord[];
  participationRecords: ParticipationRecord[];
  onCreateReflection: (input: ReflectionFormInput) => Promise<void>;
  onUpdateReflection: (
    reflectionId: string,
    input: ReflectionFormInput
  ) => Promise<void>;
  onDeleteReflection: (reflectionId: string) => Promise<void>;
}

export function ReflectionsSection({
  reflections,
  participationRecords,
  onCreateReflection,
  onUpdateReflection,
  onDeleteReflection,
}: ReflectionsSectionProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [relatedRecordId, setRelatedRecordId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editRelatedRecordId, setEditRelatedRecordId] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const recordTitleMap = new Map(
    participationRecords.map((record) => [record.id, record.targetTitle])
  );

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: ReflectionFormInput = { title, content, relatedRecordId };
    const errors = validateReflectionInput(payload);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      setFormError(firstError);
      return;
    }

    setIsCreating(true);
    setFormError(null);
    try {
      await onCreateReflection(payload);
      setTitle('');
      setContent('');
      setRelatedRecordId('');
      setShowCreateForm(false);
    } catch (error) {
      setFormError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not save your private reflection.'
        )
      );
    } finally {
      setIsCreating(false);
    }
  };

  const startEdit = (reflection: StudentReflectionRecord) => {
    setEditingId(reflection.id);
    setEditTitle(reflection.title);
    setEditContent(reflection.content);
    setEditRelatedRecordId(reflection.relatedRecordId ?? '');
    setEditError(null);
  };

  const handleUpdate = async (reflectionId: string) => {
    const payload: ReflectionFormInput = {
      title: editTitle,
      content: editContent,
      relatedRecordId: editRelatedRecordId,
    };
    const errors = validateReflectionInput(payload);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      setEditError(firstError);
      return;
    }

    setIsUpdating(true);
    setEditError(null);
    try {
      await onUpdateReflection(reflectionId, payload);
      setEditingId(null);
    } catch (error) {
      setEditError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update your private reflection.'
        )
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async (reflectionId: string) => {
    setDeletingId(reflectionId);
    setActionError(null);
    try {
      await onDeleteReflection(reflectionId);
    } catch (error) {
      setActionError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not delete your private reflection.'
        )
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-labelledby="private-reflections-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6"
    >
      <div className="flex flex-col gap-3 border-b border-[#E5DFD3] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#162A4C]" aria-hidden="true" />
            <h2
              id="private-reflections-heading"
              className="font-serif text-xl font-semibold text-[#181B22]"
            >
              Private Reflections ({reflections.length})
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#545A68]">
            Strictly private to your account. Organisers, other students, and
            administrators cannot read your reflections.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setFormError(null);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md bg-[#162A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{showCreateForm ? 'Close editor' : 'Write private reflection'}</span>
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={(event) => void handleCreate(event)}
          className="mt-5 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4 space-y-4"
        >
          <div>
            <label
              htmlFor="refl-title"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Reflection title *
            </label>
            <input
              id="refl-title"
              type="text"
              required
              maxLength={REFLECTION_TITLE_MAX_LENGTH}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. What surprised me about the lab project"
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
            />
          </div>

          {participationRecords.length > 0 && (
            <div>
              <label
                htmlFor="refl-related-record"
                className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
              >
                Link to a completed activity (optional)
              </label>
              <select
                id="refl-related-record"
                value={relatedRecordId}
                onChange={(event) => setRelatedRecordId(event.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
              >
                <option value="">Not linked to a specific record</option>
                {participationRecords.map((record) => (
                  <option key={record.id} value={record.id}>
                    {record.targetTitle}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="refl-content"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Reflection notes * (max {REFLECTION_CONTENT_MAX_LENGTH} characters)
            </label>
            <textarea
              id="refl-content"
              rows={5}
              required
              maxLength={REFLECTION_CONTENT_MAX_LENGTH}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Write candidly about what you noticed, enjoyed, struggled with, or want to explore next..."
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
            className="inline-flex min-h-[44px] items-center rounded-md bg-[#162A4C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
          >
            {isCreating ? 'Saving privately...' : 'Save private reflection'}
          </button>
        </form>
      )}

      {actionError && (
        <p role="alert" className="mt-4 text-xs font-medium text-[#B45309]">
          {actionError}
        </p>
      )}

      {reflections.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-[#545A68]">
          No private reflections written yet. Capture honest notes about what
          you learned from campus activities—only you can access them.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {reflections.map((reflection) => {
            const isEditing = editingId === reflection.id;
            const isDeleting = deletingId === reflection.id;
            const linkedTitle = reflection.relatedRecordId
              ? recordTitleMap.get(reflection.relatedRecordId)
              : null;

            return (
              <li
                key={reflection.id}
                className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                        Title
                      </label>
                      <input
                        type="text"
                        maxLength={REFLECTION_TITLE_MAX_LENGTH}
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-sm text-[#181B22]"
                      />
                    </div>
                    {participationRecords.length > 0 && (
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                          Linked activity
                        </label>
                        <select
                          value={editRelatedRecordId}
                          onChange={(event) =>
                            setEditRelatedRecordId(event.target.value)
                          }
                          className="mt-1 min-h-[40px] w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-sm text-[#181B22]"
                        >
                          <option value="">None</option>
                          {participationRecords.map((record) => (
                            <option key={record.id} value={record.id}>
                              {record.targetTitle}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                        Content
                      </label>
                      <textarea
                        rows={4}
                        maxLength={REFLECTION_CONTENT_MAX_LENGTH}
                        value={editContent}
                        onChange={(event) => setEditContent(event.target.value)}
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
                        disabled={isUpdating}
                        onClick={() => void handleUpdate(reflection.id)}
                        className="inline-flex min-h-[38px] items-center rounded-md bg-[#162A4C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
                      >
                        {isUpdating ? 'Saving...' : 'Save changes'}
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
                  <div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-mono text-xs text-[#545A68]">
                          Private reflection · Updated{' '}
                          {formatWatDateTime(reflection.updatedAt, 'just now')}
                        </p>
                        <h3 className="mt-1 font-serif text-base font-semibold text-[#181B22]">
                          {reflection.title}
                        </h3>
                        {linkedTitle && (
                          <p className="mt-1 text-xs font-medium text-[#B45309]">
                            Linked to: {linkedTitle}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link
                          to={ROUTES.DISCOVER}
                          state={{
                            prefillReflectionTitle: reflection.title,
                            prefillReflectionText: reflection.content,
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6]"
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reflect with AI</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => startEdit(reflection)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs font-medium text-[#181B22] hover:bg-[#F3EFE6]"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDelete(reflection.id)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#545A68] hover:bg-[#F3EFE6] hover:text-[#181B22] disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#545A68]">
                      {reflection.content}
                    </p>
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
