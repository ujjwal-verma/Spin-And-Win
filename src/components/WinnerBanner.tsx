import { Play, RotateCcw, UserMinus, X } from 'lucide-react';
import { SpinResult } from '../types';

interface WinnerBannerProps {
  result: SpinResult | null;
  canRemove: boolean;
  autoRemoved: boolean;
  hasMoreStudents: boolean;
  onSpinAgain: () => void;
  onRemoveAndSpin: () => void;
  onKeepWinner: () => void;
  onRestoreAll: () => void;
  onDismiss: () => void;
}

export function WinnerBanner({
  result,
  canRemove,
  autoRemoved,
  hasMoreStudents,
  onSpinAgain,
  onRemoveAndSpin,
  onKeepWinner,
  onRestoreAll,
  onDismiss,
}: WinnerBannerProps) {
  if (!result) return null;

  return (
    <div
      className="fixed top-16 sm:top-6 left-1/2 -translate-x-1/2 z-30 w-[min(460px,92vw)]"
      role="status"
      aria-live="polite"
    >
      <div className="relative rounded-xl bg-[#131823] border border-[#dfb355]/50 shadow-[0_20px_50px_rgba(0,0,0,0.65)] px-4 sm:px-5 py-3.5 sm:py-4">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss selection"
          className="absolute top-3 right-3 inline-flex items-center justify-center w-8 h-8 rounded-md text-[#94a3b8] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pr-8 text-xs text-[#dfb355]">
          <span
            className="w-2.5 h-2.5 rounded-sm shrink-0"
            style={{ backgroundColor: result.sliceColor }}
            aria-hidden="true"
          />
          <span>Selected Student</span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="text-[#cbd5e1]">
            {result.student.className} · Section {result.student.section}
          </span>
        </div>

        <h2
          className="mt-1 pr-8 text-2xl sm:text-3xl font-bold text-white tracking-tight truncate"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {result.student.name}
        </h2>

        {autoRemoved && !canRemove && (
          <p className="mt-1 text-xs text-[#f0cf7b]/90">
            Removed from the wheel so every spin picks a unique participant.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {hasMoreStudents ? (
            <button
              type="button"
              onClick={onSpinAgain}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>{autoRemoved ? 'Spin Next' : 'Spin Again'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestoreAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All Picked — Restore All</span>
            </button>
          )}

          {canRemove ? (
            <button
              type="button"
              onClick={onRemoveAndSpin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d2332] border border-white/12 text-[#e2e8f0] text-xs font-medium hover:bg-[#272f42] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove from Wheel</span>
            </button>
          ) : (
            autoRemoved && (
              <button
                type="button"
                onClick={onKeepWinner}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d2332] border border-white/12 text-[#cbd5e1] text-xs font-medium hover:bg-[#272f42] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keep on Wheel</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
