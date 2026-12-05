import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Focus,
  Gauge,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Speech,
  Upload,
  UserMinus,
  Users,
  UsersRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraPreset, SpinSpeed, WheelFinish } from '../types';
import { RosterDrawerTab } from './RosterDrawer';

interface BottomDockProps {
  isSpinning: boolean;
  canSpin: boolean;
  activeCount: number;
  classTotalCount: number;
  availableClasses: string[];
  availableSections: string[];
  selectedClass: string;
  selectedSection: string;
  cameraPreset: CameraPreset;
  finish: WheelFinish;
  spinSpeed: SpinSpeed;
  customSpinSeconds: number;
  removeAfterPick: boolean;
  autoZoom: boolean;
  voiceEnabled: boolean;
  muted: boolean;
  isFullscreen: boolean;
  hudCollapsed: boolean;
  rosterOpen: boolean;
  onSpin: () => void;
  onReshuffle: () => void;
  onToggleRemoveAfterPick: () => void;
  onRestoreRemoved: () => void;
  onSelectClass: (className: string) => void;
  onSelectSection: (section: string) => void;
  onOpenRoster: (initialTab?: RosterDrawerTab) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onFinishChange: (finish: WheelFinish) => void;
  onCycleSpinSpeed: () => void;
  onCustomSpinSecondsChange: (seconds: number) => void;
  onToggleAutoZoom: () => void;
  onToggleVoice: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleHud: () => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'studio', label: '3/4' },
  { id: 'crown', label: 'Crown' },
  { id: 'side', label: 'Side' },
];

const FINISH_OPTIONS: { id: WheelFinish; label: string; swatch: string }[] = [
  { id: 'brass', label: 'Brass', swatch: '#d9ae55' },
  { id: 'obsidian', label: 'Obsidian', swatch: '#283040' },
  { id: 'maple', label: 'Maple', swatch: '#c89f72' },
];

const SPEED_LABEL: Record<SpinSpeed, string> = {
  quick: 'Quick 2.5s',
  normal: 'Normal 5s',
  suspense: 'Suspense 10s',
  custom: 'Custom',
};

export function BottomDock({
  isSpinning,
  canSpin,
  activeCount,
  classTotalCount,
  availableClasses,
  availableSections,
  selectedClass,
  selectedSection,
  cameraPreset,
  finish,
  spinSpeed,
  customSpinSeconds,
  removeAfterPick,
  autoZoom,
  voiceEnabled,
  muted,
  isFullscreen,
  hudCollapsed,
  rosterOpen,
  onSpin,
  onReshuffle,
  onToggleRemoveAfterPick,
  onRestoreRemoved,
  onSelectClass,
  onSelectSection,
  onOpenRoster,
  onCameraPreset,
  onFinishChange,
  onCycleSpinSpeed,
  onCustomSpinSecondsChange,
  onToggleAutoZoom,
  onToggleVoice,
  onToggleMute,
  onToggleFullscreen,
  onToggleHud,
}: BottomDockProps) {
  const [customDraft, setCustomDraft] = useState(String(customSpinSeconds));

  useEffect(() => {
    setCustomDraft(String(customSpinSeconds));
  }, [customSpinSeconds]);

  const commitCustomDraft = (raw: string) => {
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setCustomDraft(String(customSpinSeconds));
      return;
    }
    const clamped = Math.min(60, Math.max(2, parsed));
    onCustomSpinSecondsChange(clamped);
    setCustomDraft(String(clamped));
  };

  return (
    <div
      className="fixed inset-x-0 bottom-3 sm:bottom-5 z-20 flex flex-col items-center px-2 sm:px-4 pointer-events-none"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        transform: `translateY(${hudCollapsed ? 'calc(100% - 26px)' : '0px'})`,
        transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Collapsible Cinema / Zen Mode drawer handle */}
      <button
        type="button"
        onClick={onToggleHud}
        aria-expanded={!hudCollapsed}
        title="Toggle controls (H)"
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#141822] border border-white/12 text-[11px] sm:text-[12px] font-medium text-[#cbd5e1] hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
      >
        {hudCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Responsive Self-Stretching Control Dock (stretches tightly to fit all controls across mobile, tablet & desktop) */}
      <div className="pointer-events-auto w-fit max-w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-[#121620] border border-white/14 shadow-[0_18px_45px_rgba(0,0,0,0.65)]">
        {/* Primary Action: Spin Wheel */}
        <button
          type="button"
          onClick={onSpin}
          disabled={!canSpin || isSpinning}
          className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[38px] sm:min-h-[40px] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold tracking-tight whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed bg-[#dfb355] text-[#11141c] hover:bg-[#ecc46d] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3d48c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#121620]"
        >
          <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" aria-hidden="true" />
          <span>{isSpinning ? 'Spinning…' : 'Spin'}</span>
        </button>

        {/* Direct Board Reshuffle Button */}
        <button
          type="button"
          onClick={onReshuffle}
          disabled={isSpinning || activeCount < 2}
          title="Reshuffle participants on board (S)"
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold bg-[#1a1f2c] text-[#f0cf7b] border border-[#dfb355]/35 hover:bg-[#222838] hover:border-[#dfb355]/65 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
        >
          <Shuffle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Reshuffle</span>
        </button>

        {/* Unique Selection / Auto-Remove Picked Participant Toggle */}
        <button
          type="button"
          onClick={onToggleRemoveAfterPick}
          aria-pressed={removeAfterPick}
          title={
            removeAfterPick
              ? 'No Repeat: ON — selected participant is automatically removed so every pick is unique'
              : 'No Repeat: OFF — selected participants stay on the wheel'
          }
          className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
            removeAfterPick
              ? 'bg-[#222838] text-[#f0cf7b] border-[#dfb355]/65 hover:bg-[#293044]'
              : 'bg-[#1a1f2c] text-[#94a3b8] border-white/10 hover:bg-[#222838] hover:text-white'
          }`}
        >
          <UserMinus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>No Repeat</span>
        </button>

        {/* One-Click Restore Removed Participants when any have been picked */}
        {classTotalCount > activeCount && (
          <button
            type="button"
            onClick={onRestoreRemoved}
            disabled={isSpinning}
            title="Restore all removed participants back onto the wheel"
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 py-1.5 sm:py-2 rounded-lg text-xs font-semibold bg-[#1a1f2c] text-[#f0cf7b] border border-[#dfb355]/45 hover:bg-[#222838] hover:border-[#dfb355]/75 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              Restore ({classTotalCount - activeCount})
            </span>
          </button>
        )}

        {/* Spin Speed Preset Cycler + Inline Custom Spin Timer (2–30s) */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0d1018] border border-white/10 shrink-0">
          <button
            type="button"
            onClick={onCycleSpinSpeed}
            disabled={isSpinning}
            title="Switch spin timer (Quick 2.5s / Normal 5s / Suspense 10s / Custom)"
            className={`inline-flex items-center gap-1.5 h-7 sm:h-8 px-2 rounded-md text-xs font-medium transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
              spinSpeed === 'suspense' || spinSpeed === 'custom'
                ? 'bg-[#222838] text-[#f0cf7b]'
                : 'bg-[#1a1f2c] text-[#e2e8f0] hover:bg-[#222838] hover:text-white'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 text-[#dfb355] shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{SPEED_LABEL[spinSpeed]}</span>
          </button>

          {spinSpeed === 'custom' && (
            <div className="inline-flex items-center gap-0.5 pl-0.5">
              <button
                type="button"
                disabled={isSpinning || customSpinSeconds <= 2}
                onClick={() => onCustomSpinSecondsChange(Math.max(2, customSpinSeconds - 1))}
                aria-label="Decrease custom spin seconds"
                className="inline-flex items-center justify-center w-7 h-7 sm:h-8 rounded-md bg-[#1a1f2c] text-[#cbd5e1] hover:text-white hover:bg-[#242b3c] disabled:opacity-35 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <label className="sr-only" htmlFor="custom-spin-seconds">
                Custom spin duration in seconds
              </label>
              <div className="relative inline-flex items-center">
                <input
                  id="custom-spin-seconds"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  disabled={isSpinning}
                  value={customDraft}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
                    setCustomDraft(digits);
                    const parsed = parseInt(digits, 10);
                    if (!Number.isNaN(parsed) && parsed >= 2) {
                      onCustomSpinSecondsChange(Math.min(60, parsed));
                    }
                  }}
                  onBlur={() => commitCustomDraft(customDraft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      commitCustomDraft(customDraft);
                      (e.currentTarget as HTMLInputElement).blur();
                    }
                  }}
                  className="w-14 h-7 sm:h-8 pl-2 pr-5 rounded-md bg-[#1a1f2c] border border-[#dfb355]/50 text-xs sm:text-sm font-mono font-semibold tabular-nums text-center text-[#fdf4dc] focus:outline-none focus:border-[#dfb355] select-text"
                />
                <span className="pointer-events-none absolute right-2 text-[11px] font-mono text-[#94a3b8]">
                  s
                </span>
              </div>
              <button
                type="button"
                disabled={isSpinning || customSpinSeconds >= 60}
                onClick={() => onCustomSpinSecondsChange(Math.min(60, customSpinSeconds + 1))}
                aria-label="Increase custom spin seconds"
                className="inline-flex items-center justify-center w-7 h-7 sm:h-8 rounded-md bg-[#1a1f2c] text-[#cbd5e1] hover:text-white hover:bg-[#242b3c] disabled:opacity-35 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Quick Class & Section Selectors */}
        {availableClasses.length > 0 && (
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0d1018] border border-white/10 max-w-full shrink-0">
            <label className="sr-only" htmlFor="dock-class-select">
              Select Class
            </label>
            <select
              id="dock-class-select"
              value={selectedClass}
              disabled={isSpinning}
              onChange={(e) => onSelectClass(e.target.value)}
              className="h-7 sm:h-8 max-w-[112px] sm:max-w-[130px] pl-2 pr-4 rounded-md bg-[#1a1f2c] text-xs font-semibold text-white border border-white/10 hover:border-[#dfb355]/60 focus:outline-none focus:border-[#dfb355] disabled:opacity-45 cursor-pointer truncate"
            >
              {availableClasses.map((cls) => (
                <option key={cls} value={cls} className="bg-[#121620] text-white">
                  {cls}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="dock-section-select">
              Select Section
            </label>
            <select
              id="dock-section-select"
              value={selectedSection}
              disabled={isSpinning || availableSections.length === 0}
              onChange={(e) => onSelectSection(e.target.value)}
              className="h-7 sm:h-8 max-w-[96px] sm:max-w-[116px] pl-2 pr-4 rounded-md bg-[#1a1f2c] text-xs font-semibold text-[#e2e8f0] border border-white/10 hover:border-[#dfb355]/60 focus:outline-none focus:border-[#dfb355] disabled:opacity-45 cursor-pointer truncate"
            >
              {availableSections.length > 1 && (
                <option value="ALL" className="bg-[#121620] text-white">
                  All Sec
                </option>
              )}
              {availableSections.map((sec) => (
                <option key={sec} value={sec} className="bg-[#121620] text-white">
                  Sec {sec}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Roster / Teams / Classes / Import-Export Quick Buttons */}
        <button
          type="button"
          onClick={() => onOpenRoster('roster')}
          className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 py-1.5 sm:py-2 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
            rosterOpen
              ? 'bg-[#222838] text-white border-[#dfb355]/60'
              : 'bg-[#1a1f2c] text-[#e2e8f0] border-white/10 hover:bg-[#222838] hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-[#dfb355] shrink-0" aria-hidden="true" />
          <span>Students</span>
          <span className="font-mono tabular-nums text-[11px] text-[#94a3b8]">
            {activeCount}/{classTotalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenRoster('teams')}
          title="Team & Pair Picker"
          className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 py-1.5 sm:py-2 rounded-lg text-xs font-medium bg-[#1a1f2c] text-[#e2e8f0] border border-white/10 hover:bg-[#222838] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
        >
          <UsersRound className="w-3.5 h-3.5 text-[#dfb355] shrink-0" aria-hidden="true" />
          <span>Teams</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenRoster('classes')}
          title="Manage custom classes & sections"
          className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 py-1.5 sm:py-2 rounded-lg text-xs font-medium bg-[#1a1f2c] text-[#e2e8f0] border border-white/10 hover:bg-[#222838] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
        >
          <Layers className="w-3.5 h-3.5 text-[#dfb355] shrink-0" aria-hidden="true" />
          <span>Classes</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenRoster('upload')}
          title="Upload or Export Excel / CSV"
          className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 py-1.5 sm:py-2 rounded-lg text-xs font-semibold bg-[#1a1f2c] text-[#f0cf7b] border border-[#dfb355]/35 hover:bg-[#222838] hover:border-[#dfb355]/65 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="sm:hidden">Import</span>
          <span className="hidden sm:inline">Import / Export</span>
        </button>

        {/* Camera Angle Presets (Tablet & Desktop) */}
        <div
          className="hidden md:flex items-center gap-0.5 p-1 rounded-lg bg-[#0d1018] border border-white/8 shrink-0"
          role="group"
          aria-label="Camera angle presets"
        >
          {CAMERA_OPTIONS.map((cam) => {
            const active = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => onCameraPreset(cam.id)}
                className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
                  active ? 'bg-[#222838] text-white' : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            );
          })}
        </div>

        {/* 3D Material Finish Switcher (Tablet Landscape & Desktop) */}
        <div
          className="hidden lg:flex items-center gap-0.5 p-1 rounded-lg bg-[#0d1018] border border-white/8 shrink-0"
          role="group"
          aria-label="Wheel finish"
        >
          {FINISH_OPTIONS.map((item) => {
            const active = finish === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onFinishChange(item.id)}
                className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
                  active ? 'bg-[#222838] text-white' : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                  style={{ backgroundColor: item.swatch }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Utility Icon Cluster: Auto-Zoom, Voice Announcement, Sound Mute, Fullscreen */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoZoom}
            aria-pressed={autoZoom}
            aria-label={autoZoom ? 'Disable auto-zoom reveal' : 'Enable auto-zoom reveal'}
            title={autoZoom ? 'Auto-Zoom Reveal: On' : 'Auto-Zoom Reveal: Off'}
            className={`inline-flex items-center justify-center w-9 h-[38px] sm:h-10 rounded-lg border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
              autoZoom
                ? 'bg-[#222838] border-[#dfb355]/50 text-[#dfb355]'
                : 'bg-[#1a1f2c] border-white/10 text-[#64748b] hover:text-white'
            }`}
          >
            <Focus className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleVoice}
            aria-pressed={voiceEnabled}
            aria-label={
              voiceEnabled ? 'Disable voice announcements' : 'Enable voice announcements'
            }
            title={
              voiceEnabled
                ? 'Voice Announce: On (reads winner aloud)'
                : 'Voice Announce: Off'
            }
            className={`inline-flex items-center justify-center w-9 h-[38px] sm:h-10 rounded-lg border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
              voiceEnabled
                ? 'bg-[#222838] border-[#dfb355]/50 text-[#dfb355]'
                : 'bg-[#1a1f2c] border-white/10 text-[#64748b] hover:text-white'
            }`}
          >
            <Speech className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Sound: Muted' : 'Sound: On'}
            className="inline-flex items-center justify-center w-9 h-[38px] sm:h-10 rounded-lg bg-[#1a1f2c] border border-white/10 text-[#cbd5e1] hover:text-white hover:bg-[#222838] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#94a3b8]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#dfb355]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen projector mode'}
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Projector Fullscreen (F)'}
            className={`inline-flex items-center justify-center w-9 h-[38px] sm:h-10 rounded-lg border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659] ${
              isFullscreen
                ? 'bg-[#222838] border-[#dfb355]/50 text-[#dfb355]'
                : 'bg-[#1a1f2c] border-white/10 text-[#cbd5e1] hover:text-white hover:bg-[#222838]'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
