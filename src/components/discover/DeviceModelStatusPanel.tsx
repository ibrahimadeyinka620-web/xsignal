import {
  CheckCircle2,
  Cloud,
  Cpu,
  Download,
  Info,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/navigation';
import { DeviceModelAvailabilityStatus } from '../../types/ai';

interface DeviceModelStatusPanelProps {
  deviceStatus: DeviceModelAvailabilityStatus;
  downloadProgress: number | null;
  downloadError: string | null;
  isDownloading: boolean;
  isSignedIn: boolean;
  cloudAiConsent: boolean;
  onRefreshAvailability: () => Promise<void>;
  onStartDeviceDownload: () => Promise<void>;
}

export function DeviceModelStatusPanel({
  deviceStatus,
  downloadProgress,
  downloadError,
  isDownloading,
  isSignedIn,
  cloudAiConsent,
  onRefreshAvailability,
  onStartDeviceDownload,
}: DeviceModelStatusPanelProps) {
  const effectivePolicyLabel = !isSignedIn
    ? 'Guest session: strictly on-device only (cloud AI disabled)'
    : cloudAiConsent
      ? 'Signed in · Cloud AI fallback consent enabled (prefers on-device)'
      : 'Signed in · Cloud AI consent is OFF (strictly on-device only)';

  const renderDeviceStatusLine = () => {
    switch (deviceStatus) {
      case 'checking':
        return 'Checking whether Chrome built-in on-device AI is available in this browser...';
      case 'available':
        return 'On-device model is ready in this browser. Requests will run locally on your device.';
      case 'downloadable':
        return 'This browser supports an on-device model, which has not been downloaded yet. Click "Download on-device model" below to prepare it locally.';
      case 'downloading':
        return 'On-device model download is in progress inside your browser.';
      case 'unsupported-browser':
        return 'This browser does not expose Chrome’s built-in LanguageModel API (Gemini Nano).';
      case 'unavailable':
        return 'On-device browser AI is unavailable on this device or browser configuration.';
    }
  };

  return (
    <section
      aria-labelledby="ai-runtime-status-heading"
      className="rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/60 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Hybrid AI Runtime & Privacy Status
          </p>
          <h2
            id="ai-runtime-status-heading"
            className="mt-1.5 font-serif text-xl font-semibold text-[#181B22]"
          >
            On-Device Capability & Consent Controls
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void onRefreshAvailability()}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#FBF9F5]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Recheck browser support</span>
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-md border border-[#E5DFD3] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#162A4C]">
            <Cpu className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>On-Device Model Status: {deviceStatus}</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#545A68]">
            {renderDeviceStatusLine()}
          </p>

          {(deviceStatus === 'downloadable' || deviceStatus === 'downloading') && (
            <div className="mt-3 space-y-2">
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => void onStartDeviceDownload()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#162A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isDownloading
                    ? 'Downloading on-device model...'
                    : 'Download on-device model'}
                </span>
              </button>

              {downloadProgress !== null && (
                <div>
                  <div className="h-2 w-full overflow-hidden rounded bg-[#E5DFD3]">
                    <div
                      className="h-full bg-[#162A4C] transition-all duration-150"
                      style={{ width: `${Math.round(downloadProgress * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#545A68]">
                    Download progress: {Math.round(downloadProgress * 100)}%
                  </p>
                </div>
              )}
            </div>
          )}

          {deviceStatus === 'available' && (
            <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#162A4C]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Local browser inference ready</span>
            </p>
          )}

          {downloadError && (
            <p role="alert" className="mt-2 text-xs font-medium text-[#B45309]">
              {downloadError}
            </p>
          )}
        </div>

        <div className="rounded-md border border-[#E5DFD3] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#162A4C]">
            {cloudAiConsent && isSignedIn ? (
              <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>Inference & Privacy Mode</span>
          </div>
          <p className="mt-2 text-xs font-semibold text-[#181B22]">
            {effectivePolicyLabel}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#545A68]">
            Cloud AI consent is off by default. When off (or signed out), Campus
            Signal uses <span className="font-mono">ONLY_ON_DEVICE</span> and
            never sends prompts to cloud servers. Reflection text always asks
            for a separate explicit confirmation before any cloud processing.
          </p>
          <div className="mt-3">
            {isSignedIn ? (
              <Link
                to={ROUTES.PROFILE}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#162A4C] hover:text-[#B45309]"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Manage Cloud AI consent in Profile</span>
              </Link>
            ) : (
              <Link
                to={ROUTES.AUTH}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#162A4C] hover:text-[#B45309]"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign in to manage cloud consent or private records</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
