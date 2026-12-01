'use client';

import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error && parsed?.operationType) {
          friendly = `Firestore ${parsed.operationType} failed at "${parsed.path || 'unknown'}": ${parsed.error}`;
        }
      } catch {
        // Not structured JSON; show raw message
      }

      return (
        <div className="min-h-[280px] flex items-center justify-center p-6 bg-[#FAF9F6]">
          <div className="max-w-lg w-full bg-white border border-red-200 p-6 space-y-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-red-700 font-semibold">
              Application Recovery
            </p>
            <p className="text-sm text-[#171614] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="bg-[#0D0D0E] text-[#FAF9F6] px-4 py-2 text-xs font-medium uppercase tracking-wider"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
