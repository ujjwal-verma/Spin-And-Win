import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, RotateCcw, Timer } from 'lucide-react';
import { BottomDock } from './components/BottomDock';
import { RosterDrawer, RosterDrawerTab } from './components/RosterDrawer';
import { SpinCanvas, SpinCanvasHandle } from './components/SpinCanvas';
import { WinnerBanner } from './components/WinnerBanner';
import {
  CameraPreset,
  ClassGroup,
  GeneratedTeam,
  SpinHistoryEntry,
  SpinResult,
  SpinSpeed,
  Student,
  WheelFinish,
} from './types';
import { getSliceColor } from './three/textures';
import { spinAudio } from './utils/audio';
import { sortClassNames, sortSections } from './utils/rosterImport';
import {
  createStudentId,
  deriveClassGroupsFromStudents,
  loadClassGroups,
  loadHistory,
  loadSettings,
  loadStudents,
  mergeClassGroups,
  saveClassGroups,
  saveHistory,
  saveSettings,
  saveStudents,
} from './utils/storage';

export default function App() {
  const initialSettings = useMemo(() => loadSettings(), []);
  const initialStudents = useMemo(() => loadStudents(), []);

  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [classGroups, setClassGroups] = useState<ClassGroup[]>(() =>
    loadClassGroups(initialStudents)
  );
  const [history, setHistory] = useState<SpinHistoryEntry[]>(() => loadHistory());
  const [finish, setFinish] = useState<WheelFinish>(initialSettings.finish);
  const [spinSpeed, setSpinSpeed] = useState<SpinSpeed>(initialSettings.spinSpeed);
  const [customSpinSeconds, setCustomSpinSeconds] = useState<number>(
    initialSettings.customSpinSeconds
  );
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(initialSettings.voiceEnabled);
  const [autoZoom, setAutoZoom] = useState<boolean>(initialSettings.autoZoom);
  const [muted, setMuted] = useState<boolean>(initialSettings.muted);
  const [removeAfterPick, setRemoveAfterPick] = useState<boolean>(
    initialSettings.removeAfterPick
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    initialSettings.selectedClass
  );
  const [selectedSection, setSelectedSection] = useState<string>(
    initialSettings.selectedSection
  );

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('studio');
  const [isSpinning, setIsSpinning] = useState(false);
  const [liveStudent, setLiveStudent] = useState<Student | null>(null);
  const [spinTimeRemaining, setSpinTimeRemaining] = useState<number | null>(null);
  const [winner, setWinner] = useState<SpinResult | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [rosterTab, setRosterTab] = useState<RosterDrawerTab>('roster');
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<SpinCanvasHandle | null>(null);

  // Sorted list of all classes (including empty custom classes)
  const sortedClassGroups = useMemo(() => {
    const names = sortClassNames(classGroups.map((g) => g.className));
    const lookup = new Map(classGroups.map((g) => [g.className, g]));
    return names.map((name) => ({
      className: name,
      sections: sortSections(lookup.get(name)?.sections ?? []),
    }));
  }, [classGroups]);

  const availableClasses = useMemo(
    () => sortedClassGroups.map((g) => g.className),
    [sortedClassGroups]
  );

  // Keep selectedClass valid if classes are added/renamed/deleted
  const effectiveClass = useMemo(() => {
    if (availableClasses.includes(selectedClass)) return selectedClass;
    return availableClasses[0] ?? '';
  }, [availableClasses, selectedClass]);

  // Sections for the currently selected class
  const availableSections = useMemo(() => {
    const grp = sortedClassGroups.find((g) => g.className === effectiveClass);
    return grp ? grp.sections : [];
  }, [sortedClassGroups, effectiveClass]);

  // Keep selectedSection valid for the active class
  const effectiveSection = useMemo(() => {
    if (!effectiveClass) return '';
    if (selectedSection === 'ALL' && availableSections.length > 1) return 'ALL';
    if (availableSections.includes(selectedSection)) return selectedSection;
    return availableSections[0] ?? '';
  }, [effectiveClass, availableSections, selectedSection]);

  // Students belonging to the currently chosen Class & Section
  const classStudents = useMemo(() => {
    if (!effectiveClass) return [];
    return students.filter(
      (s) =>
        s.className === effectiveClass &&
        (effectiveSection === 'ALL' || s.section === effectiveSection)
    );
  }, [students, effectiveClass, effectiveSection]);

  // Active students currently loaded onto the 3D wheel slices
  const activeWheelStudents = useMemo(
    () => classStudents.filter((s) => s.active),
    [classStudents]
  );

  // Participation count per student derived from picked history
  const pickCountByStudentId = useMemo(() => {
    const map = new Map<string, number>();
    history.forEach((entry) => {
      map.set(entry.studentId, (map.get(entry.studentId) ?? 0) + 1);
    });
    return map;
  }, [history]);

  // Sync audio mute state
  useEffect(() => {
    spinAudio.setMuted(muted);
  }, [muted]);

  // Track browser fullscreen state
  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    syncFullscreen();
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  // Persist students, custom class groups, history, and settings
  useEffect(() => {
    saveStudents(students);
  }, [students]);

  useEffect(() => {
    saveClassGroups(classGroups);
  }, [classGroups]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    saveSettings({
      finish,
      spinSpeed,
      customSpinSeconds,
      voiceEnabled,
      autoZoom,
      muted,
      removeAfterPick,
      selectedClass: effectiveClass,
      selectedSection: effectiveSection,
    });
  }, [
    finish,
    spinSpeed,
    customSpinSeconds,
    voiceEnabled,
    autoZoom,
    muted,
    removeAfterPick,
    effectiveClass,
    effectiveSection,
  ]);

  const handleSelectClass = useCallback(
    (className: string) => {
      if (isSpinning) return;
      setWinner(null);
      setSelectedClass(className);
      const grp = sortedClassGroups.find((g) => g.className === className);
      const secs = grp?.sections ?? [];
      if (secs.length > 0 && !secs.includes(selectedSection) && selectedSection !== 'ALL') {
        setSelectedSection(secs[0]);
      } else if (secs.length <= 1) {
        setSelectedSection(secs[0] ?? '');
      }
    },
    [isSpinning, sortedClassGroups, selectedSection]
  );

  const handleSelectSection = useCallback(
    (section: string) => {
      if (isSpinning) return;
      setWinner(null);
      setSelectedSection(section);
    },
    [isSpinning]
  );

  const handleSelectClassAndSection = useCallback(
    (className: string, section: string) => {
      if (isSpinning) return;
      setWinner(null);
      setSelectedClass(className);
      if (section === 'FIRST') {
        const grp = sortedClassGroups.find((g) => g.className === className);
        setSelectedSection(grp?.sections[0] ?? '');
      } else {
        setSelectedSection(section);
      }
    },
    [isSpinning, sortedClassGroups]
  );

  const handleOpenRoster = useCallback(
    (targetTab: RosterDrawerTab = 'roster') => {
      if (rosterOpen && rosterTab === targetTab) {
        setRosterOpen(false);
      } else {
        setRosterTab(targetTab);
        setRosterOpen(true);
      }
    },
    [rosterOpen, rosterTab]
  );

  const handleSpin = useCallback(() => {
    if (isSpinning || activeWheelStudents.length === 0) return;
    spinAudio.cancelSpeech();
    setWinner(null);
    setRosterOpen(false);
    canvasRef.current?.spin();
  }, [isSpinning, activeWheelStudents.length]);

  const handleSpinStart = useCallback(() => {
    spinAudio.cancelSpeech();
    setIsSpinning(true);
    setWinner(null);
    setRosterOpen(false);
  }, []);

  const handleSpinComplete = useCallback(
    (result: SpinResult) => {
      setIsSpinning(false);
      setLiveStudent(null);
      setWinner(result);

      setHistory((prev) => [
        {
          id: `hist-${Date.now().toString(36)}`,
          studentId: result.student.id,
          studentName: result.student.name,
          className: result.student.className,
          section: result.student.section,
          timestamp: Date.now(),
          sliceColor: result.sliceColor,
        },
        ...prev,
      ]);

      if (removeAfterPick) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === result.student.id ? { ...s, active: false } : s
          )
        );
      }

      if (voiceEnabled) {
        spinAudio.announceStudent(`Selected: ${result.student.name}`, true);
      }
    },
    [removeAfterPick, voiceEnabled]
  );

  const handleMultiPick = useCallback(
    (picked: Student[], removeFromWheel: boolean) => {
      if (picked.length === 0) return;
      const now = Date.now();
      const newEntries: SpinHistoryEntry[] = picked.map((student, idx) => {
        const wheelIdx = activeWheelStudents.findIndex((s) => s.id === student.id);
        const color = getSliceColor(
          wheelIdx >= 0 ? wheelIdx : idx,
          Math.max(activeWheelStudents.length, picked.length),
          finish
        );
        return {
          id: `hist-${now.toString(36)}-${idx}`,
          studentId: student.id,
          studentName: student.name,
          className: student.className,
          section: student.section,
          timestamp: now + idx,
          sliceColor: color,
        };
      });

      setHistory((prev) => [...newEntries, ...prev]);

      if (removeFromWheel) {
        const pickedIds = new Set(picked.map((s) => s.id));
        setStudents((prev) =>
          prev.map((s) => (pickedIds.has(s.id) ? { ...s, active: false } : s))
        );
      }

      canvasRef.current?.celebrateBurst();
      spinAudio.playWinFanfare();
      if (voiceEnabled) {
        const namesList = picked.map((s) => s.name).join(', ');
        spinAudio.announceStudent(`Selected: ${namesList}`, true);
      }
    },
    [activeWheelStudents, finish, voiceEnabled]
  );

  const handleTeamsGenerated = useCallback(
    (teams: GeneratedTeam[]) => {
      if (teams.length === 0) return;
      canvasRef.current?.celebrateBurst();
      spinAudio.playWinFanfare();
      if (voiceEnabled) {
        spinAudio.announceStudent(
          `Created ${teams.length} random teams.`,
          true
        );
      }
    },
    [voiceEnabled]
  );

  const handleCycleSpinSpeed = useCallback(() => {
    setSpinSpeed((prev) =>
      prev === 'quick'
        ? 'normal'
        : prev === 'normal'
          ? 'suspense'
          : prev === 'suspense'
            ? 'custom'
            : 'quick'
    );
  }, []);

  const handleToggleVoice = useCallback(() => {
    setVoiceEnabled((prev) => {
      if (prev) spinAudio.cancelSpeech();
      return !prev;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen restrictions inside embedded iframes
    }
  }, []);

  const handleRemoveWinnerFromWheel = useCallback(() => {
    if (!winner) return;
    const pickedId = winner.student.id;
    setStudents((prev) =>
      prev.map((s) => (s.id === pickedId ? { ...s, active: false } : s))
    );
    setWinner(null);
  }, [winner]);

  const handleKeepWinnerOnWheel = useCallback(() => {
    if (!winner) return;
    const pickedId = winner.student.id;
    setStudents((prev) =>
      prev.map((s) => (s.id === pickedId ? { ...s, active: true } : s))
    );
  }, [winner]);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    canvasRef.current?.setCameraPreset(preset);
  }, []);

  // =========================================================================
  // CUSTOM CLASS & SECTION CRUD (CREATE / UPDATE / DELETE)
  // =========================================================================
  const handleCreateClass = useCallback((className: string, sections: string[]) => {
    const cleanName = className.trim();
    if (!cleanName) return;
    const cleanSecs = sections.length > 0 ? sections : ['A'];

    setClassGroups((prev) => {
      const existing = prev.find(
        (g) => g.className.toLowerCase() === cleanName.toLowerCase()
      );
      if (existing) {
        return prev.map((g) =>
          g.className === existing.className
            ? {
                ...g,
                sections: sortSections(Array.from(new Set([...g.sections, ...cleanSecs]))),
              }
            : g
        );
      }
      return [...prev, { className: cleanName, sections: sortSections(cleanSecs) }];
    });

    setWinner(null);
    setSelectedClass(cleanName);
    setSelectedSection(cleanSecs[0]);
  }, []);

  const handleRenameClass = useCallback(
    (oldClassName: string, newClassName: string) => {
      const targetName = newClassName.trim();
      if (!targetName || targetName === oldClassName) return;

      setClassGroups((prev) => {
        const oldGroup = prev.find((g) => g.className === oldClassName);
        if (!oldGroup) return prev;
        const mergeTarget = prev.find(
          (g) => g.className === targetName && g.className !== oldClassName
        );
        if (mergeTarget) {
          // Merge sections cleanly if renaming into an already existing class name
          return prev
            .filter((g) => g.className !== oldClassName)
            .map((g) =>
              g.className === targetName
                ? {
                    ...g,
                    sections: sortSections(
                      Array.from(new Set([...g.sections, ...oldGroup.sections]))
                    ),
                  }
                : g
            );
        }
        return prev.map((g) =>
          g.className === oldClassName ? { ...g, className: targetName } : g
        );
      });

      setStudents((prev) =>
        prev.map((s) =>
          s.className === oldClassName ? { ...s, className: targetName } : s
        )
      );

      setHistory((prev) =>
        prev.map((h) =>
          h.className === oldClassName ? { ...h, className: targetName } : h
        )
      );

      if (effectiveClass === oldClassName) {
        setSelectedClass(targetName);
      }
      setWinner((prev) =>
        prev && prev.student.className === oldClassName
          ? { ...prev, student: { ...prev.student, className: targetName } }
          : prev
      );
    },
    [effectiveClass]
  );

  const handleDeleteClass = useCallback(
    (className: string) => {
      setClassGroups((prev) => prev.filter((g) => g.className !== className));
      setStudents((prev) => prev.filter((s) => s.className !== className));
      if (effectiveClass === className) {
        setWinner(null);
      }
    },
    [effectiveClass]
  );

  const handleAddSection = useCallback((className: string, section: string) => {
    const cleanSec = section.trim();
    if (!cleanSec) return;

    setClassGroups((prev) =>
      prev.map((g) =>
        g.className === className
          ? {
              ...g,
              sections: sortSections(Array.from(new Set([...g.sections, cleanSec]))),
            }
          : g
      )
    );
  }, []);

  const handleRenameSection = useCallback(
    (className: string, oldSection: string, newSection: string) => {
      const cleanSec = newSection.trim();
      if (!cleanSec || cleanSec === oldSection) return;

      setClassGroups((prev) =>
        prev.map((g) => {
          if (g.className !== className) return g;
          const nextSections = sortSections(
            Array.from(
              new Set(g.sections.map((sec) => (sec === oldSection ? cleanSec : sec)))
            )
          );
          return { ...g, sections: nextSections };
        })
      );

      setStudents((prev) =>
        prev.map((s) =>
          s.className === className && s.section === oldSection
            ? { ...s, section: cleanSec }
            : s
        )
      );

      setHistory((prev) =>
        prev.map((h) =>
          h.className === className && h.section === oldSection
            ? { ...h, section: cleanSec }
            : h
        )
      );

      if (effectiveClass === className && effectiveSection === oldSection) {
        setSelectedSection(cleanSec);
      }
    },
    [effectiveClass, effectiveSection]
  );

  const handleDeleteSection = useCallback(
    (className: string, section: string) => {
      setClassGroups((prev) =>
        prev
          .map((g) => {
            if (g.className !== className) return g;
            return {
              ...g,
              sections: g.sections.filter((sec) => sec !== section),
            };
          })
          // If the last section of a class is deleted, keep an empty class? Better: remove the class only if user deletes the class, OR keep a default empty state; removing the section leaves class with remaining sections (and removes class if 0 sections remain so selects stay valid)
          .filter((g) => g.sections.length > 0)
      );

      setStudents((prev) =>
        prev.filter((s) => !(s.className === className && s.section === section))
      );

      if (effectiveClass === className && effectiveSection === section) {
        setWinner(null);
      }
    },
    [effectiveClass, effectiveSection]
  );

  // =========================================================================
  // STUDENT CRUD & SPREADSHEET IMPORT HANDLERS
  // =========================================================================
  const handleAddStudent = useCallback(
    (name: string, className: string, section: string) => {
      setStudents((prev) => [
        ...prev,
        {
          id: createStudentId(),
          name,
          className,
          section,
          active: true,
        },
      ]);

      // Ensure custom section/class exists in classGroups
      setClassGroups((prev) => {
        const exists = prev.find((g) => g.className === className);
        if (!exists) {
          return [...prev, { className, sections: [section] }];
        }
        if (exists.sections.includes(section)) return prev;
        return prev.map((g) =>
          g.className === className
            ? { ...g, sections: sortSections([...g.sections, section]) }
            : g
        );
      });
    },
    []
  );

  const handleRenameStudent = useCallback((id: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, name: clean } : s))
    );
  }, []);

  const handleToggleStudent = useCallback((id: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s))
    );
  }, []);

  const handleRemoveStudent = useCallback((id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleImportStudents = useCallback(
    (imported: Student[], mode: 'replace' | 'merge') => {
      setWinner(null);
      setStudents((prev) => (mode === 'replace' ? imported : [...prev, ...imported]));
      setClassGroups((prev) =>
        mode === 'replace'
          ? deriveClassGroupsFromStudents(imported)
          : mergeClassGroups(prev, imported)
      );

      // Jump to the first imported class & section so the wheel updates immediately
      const importedClasses = sortClassNames(
        Array.from(new Set(imported.map((s) => s.className)))
      );
      if (importedClasses.length > 0) {
        const firstClass = importedClasses[0];
        const firstSecs = sortSections(
          Array.from(
            new Set(
              imported.filter((s) => s.className === firstClass).map((s) => s.section)
            )
          )
        );
        setSelectedClass(firstClass);
        setSelectedSection(firstSecs[0] ?? 'A');
      }
    },
    []
  );

  const handleShuffleClassStudents = useCallback(() => {
    if (isSpinning || classStudents.length < 2) return;
    setWinner(null);
    setStudents((prev) => {
      const inView: Student[] = [];
      const indices: number[] = [];
      prev.forEach((s, idx) => {
        if (
          s.className === effectiveClass &&
          (effectiveSection === 'ALL' || s.section === effectiveSection)
        ) {
          inView.push(s);
          indices.push(idx);
        }
      });

      if (inView.length < 2) return prev;

      const originalOrder = inView.map((s) => s.id);
      for (let i = inView.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [inView[i], inView[j]] = [inView[j], inView[i]];
      }

      // Ensure at least one position visibly changes on small rosters (e.g., 2–3 participants)
      const unchanged = inView.every((s, idx) => s.id === originalOrder[idx]);
      if (unchanged) {
        [inView[0], inView[1]] = [inView[1], inView[0]];
      }

      const next = [...prev];
      indices.forEach((origIdx, k) => {
        next[origIdx] = inView[k];
      });
      return next;
    });
    canvasRef.current?.reshufflePulse();
  }, [isSpinning, classStudents.length, effectiveClass, effectiveSection]);

  const handleRestoreClassActive = useCallback(() => {
    setWinner(null);
    setStudents((prev) =>
      prev.map((s) =>
        s.className === effectiveClass &&
        (effectiveSection === 'ALL' || s.section === effectiveSection)
          ? { ...s, active: true }
          : s
      )
    );
  }, [effectiveClass, effectiveSection]);

  // Keyboard shortcuts: Space to spin, F for fullscreen, H to toggle HUD, R for roster, Esc to close panels
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isEditing) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleSpin();
      } else if (e.key === 's' || e.key === 'S') {
        handleShuffleClassStudents();
      } else if (e.key === 'f' || e.key === 'F') {
        handleToggleFullscreen();
      } else if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((v) => !v);
      } else if (e.key === 'r' || e.key === 'R') {
        setRosterOpen((v) => !v);
      } else if (e.key === 'Escape') {
        if (rosterOpen) setRosterOpen(false);
        else if (winner) setWinner(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSpin, handleShuffleClassStudents, handleToggleFullscreen, rosterOpen, winner]);

  const winnerStillActive =
    winner != null && activeWheelStudents.some((s) => s.id === winner.student.id);

  const sectionLabel =
    effectiveSection === 'ALL'
      ? 'All Sections'
      : effectiveSection
        ? `Section ${effectiveSection}`
        : '';

  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-[#16080c]">
      {/* Full-Viewport 3D Scene (100% Unobstructed Center) */}
      <SpinCanvas
        ref={canvasRef}
        activeStudents={activeWheelStudents}
        finish={finish}
        spinSpeed={spinSpeed}
        customSpinSeconds={customSpinSeconds}
        autoZoom={autoZoom}
        onSpinStart={handleSpinStart}
        onSpinComplete={handleSpinComplete}
        onLiveStudentChange={setLiveStudent}
        onSpinTimeRemaining={setSpinTimeRemaining}
      />

      {/* Minimal Top-Left Title Wordmark & Quiet Unboxed Active Class Metadata */}
      <header className="fixed top-3 left-3.5 sm:top-5 sm:left-6 z-10 pointer-events-none max-w-[calc(100vw-2rem)]">
        <h1
          className="text-lg sm:text-2xl font-bold tracking-tight text-[#fdf4dc] leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Spin and Win
        </h1>
        <div className="mt-1 sm:mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#cbd5e1] tabular-nums">
          {effectiveClass ? (
            <>
              <span className="text-[#f0cf7b] font-medium">
                {effectiveClass}
                {sectionLabel ? ` · ${sectionLabel}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {activeWheelStudents.length}{' '}
                {activeWheelStudents.length === 1 ? 'student' : 'students'} on wheel
              </span>
              <span className="hidden lg:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden lg:inline text-[#94a3b8]">
                Flick wheel or press Space
              </span>
            </>
          ) : (
            <span>No classes configured</span>
          )}
        </div>
      </header>

      {/* Prominent Live Countdown Timer & Tick Readout During Spin (Top-Center) */}
      {isSpinning && (liveStudent || spinTimeRemaining !== null) && (
        <div
          className="fixed top-16 sm:top-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center text-center w-[min(420px,92vw)]"
          aria-live="off"
        >
          {spinTimeRemaining !== null && (
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-xl bg-[#121620] border border-[#dfb355]/55 shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
              <Timer className="w-5 h-5 sm:w-6 sm:h-6 text-[#dfb355] shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[#f0cf7b] leading-none">
                {spinTimeRemaining.toFixed(1)}s
              </span>
            </div>
          )}
          {liveStudent && (
            <div className="mt-2 max-w-full">
              <p
                className="text-lg sm:text-2xl font-semibold text-[#fdf4dc] tracking-tight truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {liveStudent.name}
              </p>
              <p className="text-xs font-medium tracking-wide text-[#cbd5e1] drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                {liveStudent.className} · Section {liveStudent.section}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Empty Active Wheel Recovery Prompt (hidden while WinnerBanner is still showing the final pick) */}
      {!isSpinning && activeWheelStudents.length === 0 && !winner && (
        <div className="fixed top-16 sm:top-6 left-1/2 -translate-x-1/2 z-20 w-[min(440px,92vw)]">
          <div className="rounded-xl bg-[#131823] border border-white/12 px-5 py-4 text-center shadow-[0_18px_45px_rgba(0,0,0,0.6)]">
            <p className="text-sm font-medium text-white">
              {!effectiveClass
                ? 'Create a custom class & section or upload a roster to begin.'
                : classStudents.length > 0
                  ? `All students in ${effectiveClass} (${sectionLabel}) have been selected.`
                  : `No students in ${effectiveClass} (${sectionLabel}) yet.`}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {!effectiveClass ? (
                <button
                  type="button"
                  onClick={() => handleOpenRoster('classes')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Create Custom Class</span>
                </button>
              ) : classStudents.length > 0 ? (
                <button
                  type="button"
                  onClick={handleRestoreClassActive}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Restore Class Students</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenRoster('roster')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Students</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenRoster('upload')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d2332] border border-white/12 text-[#e2e8f0] text-xs font-medium hover:bg-[#272f42] transition-colors cursor-pointer"
                  >
                    <span>Upload Excel / CSV</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Winner Celebration Banner */}
      {!isSpinning && winner && (
        <WinnerBanner
          result={winner}
          canRemove={winnerStillActive}
          autoRemoved={removeAfterPick}
          hasMoreStudents={activeWheelStudents.length > 0}
          onSpinAgain={handleSpin}
          onRemoveAndSpin={handleRemoveWinnerFromWheel}
          onKeepWinner={handleKeepWinnerOnWheel}
          onRestoreAll={handleRestoreClassActive}
          onDismiss={() => setWinner(null)}
        />
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <BottomDock
        isSpinning={isSpinning}
        canSpin={activeWheelStudents.length > 0}
        activeCount={activeWheelStudents.length}
        classTotalCount={classStudents.length}
        availableClasses={availableClasses}
        availableSections={availableSections}
        selectedClass={effectiveClass}
        selectedSection={effectiveSection}
        cameraPreset={cameraPreset}
        finish={finish}
        spinSpeed={spinSpeed}
        customSpinSeconds={customSpinSeconds}
        removeAfterPick={removeAfterPick}
        autoZoom={autoZoom}
        voiceEnabled={voiceEnabled}
        muted={muted}
        isFullscreen={isFullscreen}
        hudCollapsed={hudCollapsed}
        rosterOpen={rosterOpen}
        onSpin={handleSpin}
        onReshuffle={handleShuffleClassStudents}
        onToggleRemoveAfterPick={() => setRemoveAfterPick((v) => !v)}
        onRestoreRemoved={handleRestoreClassActive}
        onSelectClass={handleSelectClass}
        onSelectSection={handleSelectSection}
        onOpenRoster={handleOpenRoster}
        onCameraPreset={handleCameraPreset}
        onFinishChange={setFinish}
        onCycleSpinSpeed={handleCycleSpinSpeed}
        onCustomSpinSecondsChange={setCustomSpinSeconds}
        onToggleAutoZoom={() => setAutoZoom((v) => !v)}
        onToggleVoice={handleToggleVoice}
        onToggleMute={() => setMuted((v) => !v)}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleHud={() => setHudCollapsed((v) => !v)}
      />

      {/* Slide-Over School Roster, Teams Picker, Custom Class Manager, Import/Export & History Drawer */}
      <RosterDrawer
        open={rosterOpen}
        initialTab={rosterTab}
        classGroups={sortedClassGroups}
        allStudents={students}
        classStudents={classStudents}
        activeWheelStudents={activeWheelStudents}
        availableClasses={availableClasses}
        availableSections={availableSections}
        selectedClass={effectiveClass}
        selectedSection={effectiveSection}
        history={history}
        pickCountByStudentId={pickCountByStudentId}
        finish={finish}
        removeAfterPick={removeAfterPick}
        isSpinning={isSpinning}
        onClose={() => setRosterOpen(false)}
        onSelectClassAndSection={handleSelectClassAndSection}
        onAddStudent={handleAddStudent}
        onRenameStudent={handleRenameStudent}
        onToggleStudent={handleToggleStudent}
        onRemoveStudent={handleRemoveStudent}
        onCreateClass={handleCreateClass}
        onRenameClass={handleRenameClass}
        onDeleteClass={handleDeleteClass}
        onAddSection={handleAddSection}
        onRenameSection={handleRenameSection}
        onDeleteSection={handleDeleteSection}
        onImportStudents={handleImportStudents}
        onShuffleClassStudents={handleShuffleClassStudents}
        onRestoreClassActive={handleRestoreClassActive}
        onToggleRemoveAfterPick={() => setRemoveAfterPick((v) => !v)}
        onMultiPick={handleMultiPick}
        onTeamsGenerated={handleTeamsGenerated}
        onClearHistory={() => setHistory([])}
      />
    </main>
  );
}
