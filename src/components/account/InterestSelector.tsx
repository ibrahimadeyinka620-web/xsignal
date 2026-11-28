import { KeyboardEvent, useId, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { FIELDS_NON_RESTRICTIVE_NOTE, STARTING_FIELDS } from '../../config/fields';
import {
  MAX_INTERESTS,
  MAX_INTEREST_LENGTH,
  normalizeInterestTag,
  sanitizeInterestsList,
  validateInterestTagInput,
} from '../../services/firebase/accountValidation';

interface InterestSelectorProps {
  selectedInterests: string[];
  onChange: (nextInterests: string[]) => void;
  disabled?: boolean;
}

const STARTING_FIELD_TITLES = new Set(
  STARTING_FIELDS.map((field) => field.title.toLowerCase())
);

export function InterestSelector({
  selectedInterests,
  onChange,
  disabled = false,
}: InterestSelectorProps) {
  const [customInput, setCustomInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const inputId = useId();
  const helpId = useId();

  const isSelected = (label: string): boolean =>
    selectedInterests.some(
      (item) => normalizeInterestTag(item).toLowerCase() === label.toLowerCase()
    );

  const toggleCategory = (title: string) => {
    if (disabled) return;
    setInputError(null);

    if (isSelected(title)) {
      const next = selectedInterests.filter(
        (item) => normalizeInterestTag(item).toLowerCase() !== title.toLowerCase()
      );
      onChange(next);
      return;
    }

    if (selectedInterests.length >= MAX_INTERESTS) {
      setInputError(`You can select up to ${MAX_INTERESTS} interests.`);
      return;
    }

    onChange(sanitizeInterestsList([...selectedInterests, title]));
  };

  const handleAddCustom = () => {
    if (disabled) return;
    const validationError = validateInterestTagInput(
      customInput,
      selectedInterests
    );
    if (validationError) {
      setInputError(validationError);
      return;
    }

    const cleanTag = normalizeInterestTag(customInput);
    onChange(sanitizeInterestsList([...selectedInterests, cleanTag]));
    setCustomInput('');
    setInputError(null);
  };

  const handleCustomKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddCustom();
    }
  };

  const removeInterest = (target: string) => {
    if (disabled) return;
    setInputError(null);
    onChange(
      selectedInterests.filter(
        (item) =>
          normalizeInterestTag(item).toLowerCase() !==
          normalizeInterestTag(target).toLowerCase()
      )
    );
  };

  const customInterests = selectedInterests.filter(
    (item) => !STARTING_FIELD_TITLES.has(normalizeInterestTag(item).toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-relaxed text-[#545A68]">
          {FIELDS_NON_RESTRICTIVE_NOTE}
        </p>
        <p className="font-mono text-xs tabular-nums text-[#162A4C] shrink-0">
          {selectedInterests.length} / {MAX_INTERESTS} selected
        </p>
      </div>

      <div>
        <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#545A68]">
          Starting categories
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STARTING_FIELDS.map((field) => {
            const active = isSelected(field.title);
            return (
              <button
                key={field.id}
                type="button"
                disabled={disabled}
                onClick={() => toggleCategory(field.title)}
                aria-pressed={active}
                className={`flex min-h-[56px] w-full items-start justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors duration-150 disabled:opacity-60 ${
                  active
                    ? 'border-[#162A4C] bg-[#162A4C] text-white'
                    : 'border-[#E5DFD3] bg-white text-[#181B22] hover:border-[#162A4C]/50 hover:bg-[#F3EFE6]/50'
                }`}
              >
                <div>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-[#FEF3C7]' : 'text-[#B45309]'
                    }`}
                  >
                    {field.indexLabel}
                  </span>
                  <p className="mt-0.5 text-sm font-semibold">{field.title}</p>
                  <p
                    className={`mt-1 text-xs ${
                      active ? 'text-white/80' : 'text-[#545A68]'
                    }`}
                  >
                    {field.examples.slice(0, 3).join(' · ')}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className={`mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                    active
                      ? 'border-white bg-white text-[#162A4C]'
                      : 'border-[#E5DFD3] bg-[#FBF9F5]'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/50 p-4 sm:p-5">
        <label
          htmlFor={inputId}
          className="block font-sans text-sm font-semibold text-[#181B22]"
        >
          Add a custom interest topic (optional)
        </label>
        <p id={helpId} className="mt-1 text-xs text-[#545A68]">
          Examples: Climate adaptation, Embedded robotics, Yoruba archival media,
          Public health data. Maximum {MAX_INTEREST_LENGTH} characters per tag.
        </p>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            id={inputId}
            type="text"
            value={customInput}
            maxLength={MAX_INTEREST_LENGTH}
            disabled={disabled}
            onChange={(event) => {
              setCustomInput(event.target.value);
              if (inputError) setInputError(null);
            }}
            onKeyDown={handleCustomKeyDown}
            aria-describedby={helpId}
            placeholder="Type an interest topic..."
            className="min-h-[44px] flex-1 rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-sm text-[#181B22] placeholder:text-[#545A68]/70 disabled:opacity-60"
          />
          <button
            type="button"
            disabled={disabled || selectedInterests.length >= MAX_INTERESTS}
            onClick={handleAddCustom}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#162A4C] bg-white px-4 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#162A4C] hover:text-white disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add topic</span>
          </button>
        </div>

        {inputError && (
          <p role="alert" className="mt-2 text-xs font-medium text-[#B45309]">
            {inputError}
          </p>
        )}

        {customInterests.length > 0 && (
          <div className="mt-4 border-t border-[#E5DFD3] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
              Custom topics added
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {customInterests.map((interest) => (
                <button
                  key={interest}
                  type="button"
                  disabled={disabled}
                  onClick={() => removeInterest(interest)}
                  aria-label={`Remove interest ${interest}`}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[#162A4C]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#181B22] hover:border-[#B45309] hover:text-[#B45309] disabled:opacity-60 transition-colors duration-150"
                >
                  <span>{interest}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
