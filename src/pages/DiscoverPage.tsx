import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useFirebase } from '../app/FirebaseProvider';
import { DevelopmentSuggestionsPanel } from '../components/discover/DevelopmentSuggestionsPanel';
import { DeviceModelStatusPanel } from '../components/discover/DeviceModelStatusPanel';
import { InterestDiscoveryAssistant } from '../components/discover/InterestDiscoveryAssistant';
import { ReflectionAssistant } from '../components/discover/ReflectionAssistant';
import {
  checkDeviceModelAvailability,
  downloadDeviceModelWithUserGesture,
} from '../services/ai/hybridAiClient';
import { fetchStudentReflections } from '../services/firebase/participation';
import { DeviceModelAvailabilityStatus } from '../types/ai';
import { StudentReflectionRecord } from '../types/participation';

interface DiscoverLocationState {
  prefillPrompt?: string;
  prefillReflectionTitle?: string;
  prefillReflectionText?: string;
}

export function DiscoverPage() {
  const { currentUser, userAccount, privateProfile } = useFirebase();
  const location = useLocation();
  const locationState = location.state as DiscoverLocationState | null;

  const [deviceStatus, setDeviceStatus] =
    useState<DeviceModelAvailabilityStatus>('checking');
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [savedReflections, setSavedReflections] = useState<
    StudentReflectionRecord[]
  >([]);

  const refreshAvailability = useCallback(async () => {
    setDeviceStatus('checking');
    const status = await checkDeviceModelAvailability();
    setDeviceStatus(status);
  }, []);

  useEffect(() => {
    void refreshAvailability();
  }, [refreshAvailability]);

  useEffect(() => {
    if (
      locationState?.prefillReflectionTitle ||
      locationState?.prefillReflectionText
    ) {
      document.getElementById('reflection-assistant-heading')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [
    locationState?.prefillReflectionTitle,
    locationState?.prefillReflectionText,
  ]);

  useEffect(() => {
    if (!currentUser) {
      setSavedReflections([]);
      return;
    }
    void fetchStudentReflections(currentUser.uid)
      .then((items) => setSavedReflections(items))
      .catch(() => {
        setSavedReflections([]);
      });
  }, [currentUser]);

  const handleStartDeviceDownload = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    setDownloadProgress(0);
    setDeviceStatus('downloading');
    try {
      const nextStatus = await downloadDeviceModelWithUserGesture(
        (progressRatio) => {
          setDownloadProgress(progressRatio);
        }
      );
      setDeviceStatus(nextStatus);
    } catch (error) {
      setDownloadError(
        error instanceof Error
          ? error.message
          : 'Could not download the on-device browser model.'
      );
      await refreshAvailability();
    } finally {
      setIsDownloading(false);
    }
  };

  const isSignedIn = Boolean(currentUser);
  const cloudAiConsent = Boolean(privateProfile?.cloudAiConsent);
  const selectedInterests = userAccount?.selectedInterests ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5DFD3] pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
          Milestone 6 · Hybrid AI Companion
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
          Hybrid AI Discovery & Reflection
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#545A68]">
          Explore curiosity, reflect on campus experiences, and surface real
          published opportunities from Campus Signal. AI acts strictly as a
          companion—it prefers on-device browser inference, blocks cloud fallback
          unless you consent, and reports the actual inference source.
        </p>
      </div>

      <div className="mt-8 space-y-10">
        <DeviceModelStatusPanel
          deviceStatus={deviceStatus}
          downloadProgress={downloadProgress}
          downloadError={downloadError}
          isDownloading={isDownloading}
          isSignedIn={isSignedIn}
          cloudAiConsent={cloudAiConsent}
          onRefreshAvailability={refreshAvailability}
          onStartDeviceDownload={handleStartDeviceDownload}
        />

        <InterestDiscoveryAssistant
          isSignedIn={isSignedIn}
          cloudAiConsent={cloudAiConsent}
          selectedInterests={selectedInterests}
          initialPrompt={locationState?.prefillPrompt ?? ''}
        />

        <ReflectionAssistant
          isSignedIn={isSignedIn}
          cloudAiConsent={cloudAiConsent}
          deviceStatus={deviceStatus}
          savedReflections={savedReflections}
          initialTitle={locationState?.prefillReflectionTitle ?? ''}
          initialText={locationState?.prefillReflectionText ?? ''}
        />

        <DevelopmentSuggestionsPanel
          isSignedIn={isSignedIn}
          cloudAiConsent={cloudAiConsent}
          selectedInterests={selectedInterests}
        />
      </div>
    </div>
  );
}
