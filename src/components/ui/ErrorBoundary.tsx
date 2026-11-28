import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function sanitizeDisplayErrorMessage(rawMessage: string): string {
  const trimmed = rawMessage.trim();
  if (!trimmed) {
    return 'An unexpected application error occurred.';
  }

  try {
    const parsed = JSON.parse(trimmed) as {
      error?: unknown;
      operationType?: unknown;
    };
    if (parsed && typeof parsed === 'object' && 'authInfo' in parsed) {
      const safeOp =
        typeof parsed.operationType === 'string'
          ? parsed.operationType
          : 'request';
      return `Unable to complete Firestore ${safeOp}. Please verify your permissions or try again.`;
    }
  } catch {
    // Not serialized FirestoreErrorInfo JSON; sanitize below.
  }

  if (import.meta.env.PROD) {
    return 'An unexpected application error occurred while rendering this view.';
  }

  return trimmed.slice(0, 220);
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: sanitizeDisplayErrorMessage(error.message || ''),
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Campus Signal ErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
          <div
            role="alert"
            className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-8"
          >
            <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
              Application Error
            </p>
            <h1 className="mt-2 font-serif text-2xl font-semibold text-[#181B22]">
              Something interrupted this request
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#545A68]">
              A configuration or permission error occurred while loading data.
              Try reloading the page or returning to the home view.
            </p>
            <p className="mt-4 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-3 font-mono text-xs text-[#181B22]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="mt-6 inline-flex min-h-[44px] items-center rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
