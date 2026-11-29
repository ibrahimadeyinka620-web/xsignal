import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useFirebase } from '../app/FirebaseProvider';
import { InterestSelector } from '../components/account/InterestSelector';
import { ROUTES } from '../config/navigation';
import { formatFirestoreQueryErrorMessage } from '../services/firebase/opportunities';
import { updatePublicUserAccount } from '../services/firebase/studentProfile';

export function OnboardingPage() {
  const { currentUser, userAccount, isProfileLoading, refreshProfile } =
    useFirebase();
  const navigate = useNavigate();

  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const hasSeededRef = useRef(false);

  useEffect(() => {
    if (!hasSeededRef.current && userAccount) {
      setSelectedInterests(userAccount.selectedInterests ?? []);
      hasSeededRef.current = true;
    }
  }, [userAccount]);

  const greetingName =
    userAccount?.displayName ||
    currentUser?.displayName ||
    'Campus Signal Student';

  const handleSaveAndContinue = async () => {
    if (!currentUser) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await updatePublicUserAccount(currentUser.uid, {
        selectedInterests,
      });
      await refreshProfile();
      navigate(ROUTES.WORKSPACE, { replace: true });
    } catch (error) {
      setSaveError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not save your selected interests. You can try again or skip for now.'
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSkip = () => {
    navigate(ROUTES.WORKSPACE, { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5DFD3] pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
          Optional Onboarding · Step 1 of 1
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
          Welcome, {greetingName}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#545A68]">
          Select any starting categories or custom topics you are curious about
          right now. You can skip this step completely or update your interests
          anytime in your profile.
        </p>
      </div>

      {saveError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-md border border-[#B45309]/40 bg-[#FEF3C7] p-4 text-sm text-[#181B22]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <p>{saveError}</p>
        </div>
      )}

      <section
        aria-label="Interest selection"
        className="mt-8 rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-8"
      >
        <InterestSelector
          selectedInterests={selectedInterests}
          onChange={setSelectedInterests}
          disabled={isSaving || isProfileLoading}
        />

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[#E5DFD3] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSkip}
            className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
          >
            Skip for now
          </button>

          <button
            type="button"
            disabled={isSaving || isProfileLoading}
            onClick={handleSaveAndContinue}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#162A4C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
          >
            <span>
              {isSaving ? 'Saving interests...' : 'Save interests & enter Workspace'}
            </span>
            {!isSaving && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </section>
    </div>
  );
}
