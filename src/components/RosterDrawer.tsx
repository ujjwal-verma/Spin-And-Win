import { useEffect, useMemo, useRef, useState, FormEvent, ChangeEvent } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  History,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
  Upload,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import {
  ClassGroup,
  GeneratedTeam,
  ParsedRosterResult,
  SpinHistoryEntry,
  Student,
  WheelFinish,
} from '../types';
import { getSliceColor } from '../three/textures';
import { exportPickedLog, exportRosterWorkbook } from '../utils/rosterExport';
import {
  downloadSampleCsvTemplate,
  normalizeSection,
  parseRosterFile,
  parseRosterText,
} from '../utils/rosterImport';
import { TeamsPanel } from './TeamsPanel';

export type RosterDrawerTab = 'roster' | 'teams' | 'classes' | 'upload' | 'history';

interface RosterDrawerProps {
  open: boolean;
  initialTab: RosterDrawerTab;
  classGroups: ClassGroup[];
  allStudents: Student[];
  classStudents: Student[];
  activeWheelStudents: Student[];
  availableClasses: string[];
  availableSections: string[];
  selectedClass: string;
  selectedSection: string;
  history: SpinHistoryEntry[];
  pickCountByStudentId: Map<string, number>;
  finish: WheelFinish;
  removeAfterPick: boolean;
  isSpinning: boolean;
  onClose: () => void;
  onSelectClassAndSection: (className: string, section: string) => void;
  onAddStudent: (name: string, className: string, section: string) => void;
  onRenameStudent: (id: string, newName: string) => void;
  onToggleStudent: (id: string) => void;
  onRemoveStudent: (id: string) => void;
  onCreateClass: (className: string, sections: string[]) => void;
  onRenameClass: (oldClassName: string, newClassName: string) => void;
  onDeleteClass: (className: string) => void;
  onAddSection: (className: string, section: string) => void;
  onRenameSection: (className: string, oldSection: string, newSection: string) => void;
  onDeleteSection: (className: string, section: string) => void;
  onImportStudents: (imported: Student[], mode: 'replace' | 'merge') => void;
  onShuffleClassStudents: () => void;
  onRestoreClassActive: () => void;
  onToggleRemoveAfterPick: () => void;
  onMultiPick: (picked: Student[], removeFromWheel: boolean) => void;
  onTeamsGenerated: (teams: GeneratedTeam[]) => void;
  onClearHistory: () => void;
}

export function RosterDrawer({
  open,
  initialTab,
  classGroups,
  allStudents,
  classStudents,
  activeWheelStudents,
  availableClasses,
  availableSections,
  selectedClass,
  selectedSection,
  history,
  pickCountByStudentId,
  finish,
  removeAfterPick,
  isSpinning,
  onClose,
  onSelectClassAndSection,
  onAddStudent,
  onRenameStudent,
  onToggleStudent,
  onRemoveStudent,
  onCreateClass,
  onRenameClass,
  onDeleteClass,
  onAddSection,
  onRenameSection,
  onDeleteSection,
  onImportStudents,
  onShuffleClassStudents,
  onRestoreClassActive,
  onToggleRemoveAfterPick,
  onMultiPick,
  onTeamsGenerated,
  onClearHistory,
}: RosterDrawerProps) {
  const [tab, setTab] = useState<RosterDrawerTab>(initialTab);
  const [newName, setNewName] = useState('');
  const [newSectionInput, setNewSectionInput] = useState('A');

  // Inline student edit state
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingStudentName, setEditingStudentName] = useState('');

  // Custom Class Creation state
  const [customClassName, setCustomClassName] = useState('');
  const [customClassSections, setCustomClassSections] = useState('A, B');
  const [classNotice, setClassNotice] = useState('');

  // Inline Class & Section CRUD states
  const [editingClass, setEditingClass] = useState<string | null>(null);
  const [editingClassValue, setEditingClassValue] = useState('');
  const [confirmDeleteClass, setConfirmDeleteClass] = useState<string | null>(null);

  const [addingSectionFor, setAddingSectionFor] = useState<string | null>(null);
  const [addingSectionValue, setAddingSectionValue] = useState('');

  const [editingSec, setEditingSec] = useState<{
    className: string;
    section: string;
  } | null>(null);
  const [editingSecValue, setEditingSecValue] = useState('');

  const [confirmDeleteSec, setConfirmDeleteSec] = useState<{
    className: string;
    section: string;
  } | null>(null);

  // Upload & Paste import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [importPreview, setImportPreview] = useState<ParsedRosterResult | null>(null);
  const [importError, setImportError] = useState('');
  const [importSuccessMsg, setImportSuccessMsg] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [historyScope, setHistoryScope] = useState<'class' | 'all'>('class');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setImportSuccessMsg('');
      setClassNotice('');
      setConfirmDeleteClass(null);
      setConfirmDeleteSec(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (selectedSection && selectedSection !== 'ALL') {
      setNewSectionInput(selectedSection);
    }
  }, [selectedSection]);

  // Compute live student counts per class & section for the Classes manager
  const countsByClassSection = useMemo(() => {
    const classTotals = new Map<string, number>();
    const secCounts = new Map<string, number>();
    allStudents.forEach((s) => {
      classTotals.set(s.className, (classTotals.get(s.className) ?? 0) + 1);
      const key = `${s.className}::${s.section}`;
      secCounts.set(key, (secCounts.get(key) ?? 0) + 1);
    });
    return { classTotals, secCounts };
  }, [allStudents]);

  const scopedHistory = useMemo(() => {
    if (historyScope === 'all' || !selectedClass) return history;
    return history.filter(
      (entry) =>
        entry.className === selectedClass &&
        (selectedSection === 'ALL' || !selectedSection || entry.section === selectedSection)
    );
  }, [history, historyScope, selectedClass, selectedSection]);

  const activeScopeLabel = useMemo(() => {
    if (!selectedClass) return 'Class';
    if (!selectedSection || selectedSection === 'ALL') return `${selectedClass} (All Sections)`;
    return `${selectedClass} · Sec ${selectedSection}`;
  }, [selectedClass, selectedSection]);

  if (!open) return null;

  const inactiveInViewCount = classStudents.length - activeWheelStudents.length;

  const handleAddStudentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned || !selectedClass) return;
    const targetSec =
      selectedSection === 'ALL'
        ? normalizeSection(newSectionInput || availableSections[0] || 'A')
        : selectedSection || 'A';
    onAddStudent(cleaned, selectedClass, targetSec);
    setNewName('');
  };

  const handleSaveStudentRename = (e: FormEvent) => {
    e.preventDefault();
    if (!editingStudentId) return;
    const cleaned = editingStudentName.trim();
    if (cleaned) {
      onRenameStudent(editingStudentId, cleaned);
    }
    setEditingStudentId(null);
    setEditingStudentName('');
  };

  // Create custom class (any name, e.g., Class 11, Nursery, B.Tech CS, Robotics)
  const handleCreateClassSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedClass = customClassName.trim();
    if (!cleanedClass) return;

    const rawSections = customClassSections
      .split(/[,/\n]+/)
      .map((s) => normalizeSection(s))
      .filter((s) => s.length > 0);
    const uniqueSections = Array.from(new Set(rawSections.length > 0 ? rawSections : ['A']));

    onCreateClass(cleanedClass, uniqueSections);
    setCustomClassName('');
    setCustomClassSections('A, B');
    setClassNotice(`Saved "${cleanedClass}" (${uniqueSections.join(', ')}).`);
  };

  const handleSaveClassRename = (e: FormEvent) => {
    e.preventDefault();
    if (!editingClass) return;
    const nextName = editingClassValue.trim();
    if (nextName && nextName !== editingClass) {
      onRenameClass(editingClass, nextName);
      setClassNotice(`Updated "${editingClass}" to "${nextName}".`);
    }
    setEditingClass(null);
    setEditingClassValue('');
  };

  const handleAddSectionSubmit = (e: FormEvent, className: string) => {
    e.preventDefault();
    const rawParts = addingSectionValue
      .split(/[,/]+/)
      .map((s) => normalizeSection(s))
      .filter((s) => s.length > 0);
    if (rawParts.length === 0) return;

    rawParts.forEach((sec) => onAddSection(className, sec));
    setClassNotice(`Added section ${rawParts.join(', ')} to ${className}.`);
    setAddingSectionFor(null);
    setAddingSectionValue('');
  };

  const handleSaveSectionRename = (e: FormEvent) => {
    e.preventDefault();
    if (!editingSec) return;
    const nextSec = normalizeSection(editingSecValue);
    if (nextSec && nextSec !== editingSec.section) {
      onRenameSection(editingSec.className, editingSec.section, nextSec);
      setClassNotice(
        `Renamed ${editingSec.className} Section ${editingSec.section} to ${nextSec}.`
      );
    }
    setEditingSec(null);
    setEditingSecValue('');
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportSuccessMsg('');
    setIsParsing(true);
    try {
      const fallbackClass = selectedClass || 'Class 1';
      const fallbackSec = selectedSection && selectedSection !== 'ALL' ? selectedSection : 'A';
      const parsed = await parseRosterFile(file, fallbackClass, fallbackSec);
      if (parsed.students.length === 0) {
        setImportError(parsed.warnings[0] || 'No student rows found in this file.');
        setImportPreview(null);
      } else {
        setImportPreview(parsed);
      }
    } catch {
      setImportError('Could not read that file. Please upload a valid .xlsx, .xls, or .csv file.');
      setImportPreview(null);
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePreviewPaste = () => {
    setImportError('');
    setImportSuccessMsg('');
    const fallbackClass = selectedClass || 'Class 1';
    const fallbackSec = selectedSection && selectedSection !== 'ALL' ? selectedSection : 'A';
    const parsed = parseRosterText(pasteText, fallbackClass, fallbackSec);
    if (parsed.students.length === 0) {
      setImportError(parsed.warnings[0] || 'No valid student names found.');
      setImportPreview(null);
    } else {
      setImportPreview(parsed);
    }
  };

  const handleConfirmImport = () => {
    if (!importPreview || importPreview.students.length === 0) return;
    onImportStudents(importPreview.students, importMode);
    setImportSuccessMsg(
      `Loaded ${importPreview.students.length} students across ${importPreview.classesCount} ${
        importPreview.classesCount === 1 ? 'class' : 'classes'
      }.`
    );
    setImportPreview(null);
    setPasteText('');
    setShowPasteBox(false);
  };

  return (
    <div
      className="fixed inset-y-0 right-0 z-30 w-full sm:max-w-[480px] h-[100dvh] flex flex-col bg-[#121620] border-l border-white/10 shadow-[-18px_0_48px_rgba(0,0,0,0.65)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      role="dialog"
      aria-label="Class & Student Roster Manager"
    >
      {/* Drawer Header */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/10">
        <div>
          <h2
            className="text-lg font-semibold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            School Roster
          </h2>
          <p className="mt-0.5 text-xs text-[#94a3b8] tabular-nums">
            {allStudents.length} students · {classGroups.length}{' '}
            {classGroups.length === 1 ? 'class' : 'classes'}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close roster panel"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#94a3b8] hover:text-white hover:bg-white/8 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b659]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Responsive 5-Tab Switcher (stacked on mobile phones, horizontal on tablet/desktop) */}
      <div className="px-3.5 sm:px-5 pt-3 pb-2">
        <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#0d1018] border border-white/8">
          <button
            type="button"
            onClick={() => setTab('roster')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 py-1.5 px-1 rounded-md text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'roster'
                ? 'bg-[#222838] text-white'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Students</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('teams')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 py-1.5 px-1 rounded-md text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'teams'
                ? 'bg-[#222838] text-white'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <UsersRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Teams</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('classes')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 py-1.5 px-1 rounded-md text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'classes'
                ? 'bg-[#222838] text-white'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Classes</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 py-1.5 px-1 rounded-md text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'upload'
                ? 'bg-[#222838] text-white'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 py-1.5 px-1 rounded-md text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'history'
                ? 'bg-[#222838] text-white'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Picked</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: CURRENT CLASS & SECTION STUDENTS                             */}
      {/* =================================================================== */}
      {tab === 'roster' && (
        <div className="flex-1 flex flex-col min-h-0">
          {availableClasses.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-[#cbd5e1]">No classes created yet.</p>
              <p className="mt-1 text-xs text-[#64748b]">
                Create a custom class and section or upload a spreadsheet to get started.
              </p>
              <button
                type="button"
                onClick={() => setTab('classes')}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create Custom Class</span>
              </button>
            </div>
          ) : (
            <>
              {/* Active Class & Section Switcher */}
              <div className="px-5 py-2.5 grid grid-cols-2 gap-2 border-b border-white/8">
                <div>
                  <label
                    htmlFor="drawer-class-select"
                    className="block text-[11px] text-[#94a3b8] mb-1"
                  >
                    Class
                  </label>
                  <select
                    id="drawer-class-select"
                    value={selectedClass}
                    disabled={isSpinning}
                    onChange={(e) => onSelectClassAndSection(e.target.value, 'FIRST')}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#0d1018] border border-white/12 text-xs font-semibold text-white focus:outline-none focus:border-[#dfb355] cursor-pointer"
                  >
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls} className="bg-[#121620] text-white">
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="drawer-section-select"
                    className="block text-[11px] text-[#94a3b8] mb-1"
                  >
                    Section
                  </label>
                  <select
                    id="drawer-section-select"
                    value={selectedSection}
                    disabled={isSpinning || availableSections.length === 0}
                    onChange={(e) => onSelectClassAndSection(selectedClass, e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#0d1018] border border-white/12 text-xs font-semibold text-white focus:outline-none focus:border-[#dfb355] cursor-pointer"
                  >
                    {availableSections.length > 1 && (
                      <option value="ALL" className="bg-[#121620] text-white">
                        All Sections ({availableSections.join(', ')})
                      </option>
                    )}
                    {availableSections.map((sec) => (
                      <option key={sec} value={sec} className="bg-[#121620] text-white">
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Add Single Student to Selected Class/Section */}
              <form onSubmit={handleAddStudentSubmit} className="px-5 py-2.5 flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  disabled={isSpinning}
                  placeholder={`Add student to ${selectedClass}${
                    selectedSection === 'ALL' ? '' : ` · Sec ${selectedSection}`
                  }…`}
                  maxLength={48}
                  className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#0d1018] border border-white/12 text-sm text-white placeholder-[#64748b] focus:outline-none focus:border-[#dfb355] select-text"
                />
                {selectedSection === 'ALL' && (
                  <input
                    type="text"
                    value={newSectionInput}
                    onChange={(e) => setNewSectionInput(e.target.value)}
                    disabled={isSpinning}
                    placeholder="Sec"
                    maxLength={10}
                    title="Section for new student"
                    className="w-16 h-10 px-2 rounded-lg bg-[#0d1018] border border-white/12 text-xs text-center font-semibold text-white placeholder-[#64748b] focus:outline-none focus:border-[#dfb355] select-text"
                  />
                )}
                <button
                  type="submit"
                  disabled={isSpinning || !newName.trim()}
                  className="inline-flex items-center gap-1 h-10 px-3.5 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </form>

              {/* Fair-play Toggle & Class Actions */}
              <div className="px-5 py-2 flex flex-col gap-2.5 border-b border-white/8">
                <label className="flex items-center justify-between gap-3 py-0.5 cursor-pointer">
                  <span className="text-xs text-[#cbd5e1]">
                    Auto-remove picked student from wheel
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={removeAfterPick}
                    onClick={onToggleRemoveAfterPick}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      removeAfterPick ? 'bg-[#dfb355]' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#11141c] transition-transform ${
                        removeAfterPick ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </label>

                <div className="flex items-center gap-2 pb-1">
                  <button
                    type="button"
                    onClick={onShuffleClassStudents}
                    disabled={isSpinning || classStudents.length < 2}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#1a1f2c] border border-[#dfb355]/35 text-xs font-medium text-[#f0cf7b] hover:text-white hover:bg-[#222838] hover:border-[#dfb355]/65 transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reshuffle Board</span>
                  </button>

                  {inactiveInViewCount > 0 && (
                    <button
                      type="button"
                      onClick={onRestoreClassActive}
                      disabled={isSpinning}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#1a1f2c] border border-[#dfb355]/40 text-xs font-medium text-[#f0cf7b] hover:bg-[#222838] transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Restore ({inactiveInViewCount})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      exportRosterWorkbook(
                        classStudents,
                        pickCountByStudentId,
                        'xlsx',
                        activeScopeLabel
                      )
                    }
                    disabled={classStudents.length === 0}
                    title="Export this class list and participation counts as Excel (.xlsx)"
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#1a1f2c] border border-white/10 text-xs font-medium text-[#cbd5e1] hover:text-white hover:bg-[#222838] transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Student List for Selected Class/Section */}
              <div className="flex-1 overflow-y-auto roster-scroll px-5 py-2 divide-y divide-white/6">
                {classStudents.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm text-[#94a3b8]">
                      No students in {selectedClass}
                      {selectedSection === 'ALL' ? '' : ` (Section ${selectedSection})`} yet.
                    </p>
                    <p className="mt-1 text-xs text-[#64748b]">
                      Add student names above or upload a spreadsheet in the Import tab.
                    </p>
                  </div>
                ) : (
                  classStudents.map((student) => {
                    const activeIdx = activeWheelStudents.findIndex(
                      (s) => s.id === student.id
                    );
                    const swatch =
                      activeIdx >= 0
                        ? getSliceColor(activeIdx, activeWheelStudents.length, finish)
                        : '#334155';
                    const pickCount = pickCountByStudentId.get(student.id) ?? 0;

                    if (editingStudentId === student.id) {
                      return (
                        <form
                          key={student.id}
                          onSubmit={handleSaveStudentRename}
                          className="flex items-center gap-1.5 py-2"
                        >
                          <input
                            type="text"
                            value={editingStudentName}
                            onChange={(e) => setEditingStudentName(e.target.value)}
                            autoFocus
                            maxLength={48}
                            className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0d1018] border border-[#dfb355] text-xs text-white focus:outline-none select-text"
                          />
                          <button
                            type="submit"
                            className="px-2.5 h-8 rounded-md bg-[#dfb355] text-[#11141c] text-xs font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingStudentId(null)}
                            className="px-2 h-8 rounded-md text-xs text-[#94a3b8] hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={student.id}
                        className="flex items-center justify-between gap-2 py-2.5 group"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleStudent(student.id)}
                          disabled={isSpinning}
                          className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer disabled:cursor-not-allowed"
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                              student.active
                                ? 'border-transparent'
                                : 'border-white/25 bg-transparent'
                            }`}
                            style={{
                              backgroundColor: student.active ? swatch : undefined,
                            }}
                          >
                            {student.active && (
                              <Check
                                className="w-3 h-3 text-white stroke-[2.6]"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span
                            className={`text-sm truncate transition-colors ${
                              student.active
                                ? 'text-[#f3f4f6] font-medium'
                                : 'text-[#64748b] line-through'
                            }`}
                          >
                            {student.name}
                          </span>
                          {selectedSection === 'ALL' && (
                            <span className="font-mono text-[11px] text-[#64748b] shrink-0">
                              Sec {student.section}
                            </span>
                          )}
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            title={`Selected ${pickCount} ${pickCount === 1 ? 'time' : 'times'}`}
                            className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
                              pickCount > 0
                                ? 'text-[#f0cf7b] bg-[#dfb355]/12'
                                : 'text-[#475569]'
                            }`}
                          >
                            {pickCount}×
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudentId(student.id);
                              setEditingStudentName(student.name);
                            }}
                            disabled={isSpinning}
                            aria-label={`Edit ${student.name}`}
                            className="p-1.5 rounded-md text-[#64748b] hover:text-white hover:bg-white/6 transition-colors opacity-70 group-hover:opacity-100 disabled:opacity-30 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveStudent(student.id)}
                            disabled={isSpinning}
                            aria-label={`Remove ${student.name}`}
                            className="p-1.5 rounded-md text-[#64748b] hover:text-[#f87171] hover:bg-white/6 transition-colors opacity-70 group-hover:opacity-100 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: TEAM / PAIR PICKER & MULTI-STUDENT DRAW                      */}
      {/* =================================================================== */}
      {tab === 'teams' && (
        <TeamsPanel
          activeStudents={activeWheelStudents}
          classLabel={activeScopeLabel}
          isSpinning={isSpinning}
          onMultiPick={onMultiPick}
          onTeamsGenerated={onTeamsGenerated}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 2: CUSTOM CLASS & SECTION MANAGER (ADD / UPDATE / DELETE)       */}
      {/* =================================================================== */}
      {tab === 'classes' && (
        <div className="flex-1 overflow-y-auto roster-scroll px-5 py-3 flex flex-col gap-4">
          {/* Add Custom Class & Sections Form */}
          <form
            onSubmit={handleCreateClassSubmit}
            className="rounded-xl bg-[#0d1018] border border-white/10 p-4 flex flex-col gap-3"
          >
            <div>
              <h3 className="text-sm font-semibold text-white">Add Custom Class</h3>
              <p className="mt-0.5 text-xs text-[#94a3b8]">
                Create any class name (e.g. Class 11, Nursery, B.Tech CS, Lab Batch) with custom sections.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <div className="sm:col-span-3">
                <label
                  htmlFor="new-custom-class"
                  className="block text-[11px] text-[#94a3b8] mb-1"
                >
                  Class name
                </label>
                <input
                  id="new-custom-class"
                  type="text"
                  value={customClassName}
                  onChange={(e) => setCustomClassName(e.target.value)}
                  disabled={isSpinning}
                  placeholder="e.g. Class 11 or Nursery"
                  maxLength={36}
                  className="w-full h-9 px-3 rounded-lg bg-[#121620] border border-white/12 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#dfb355] select-text"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="new-custom-sections"
                  className="block text-[11px] text-[#94a3b8] mb-1"
                >
                  Sections
                </label>
                <input
                  id="new-custom-sections"
                  type="text"
                  value={customClassSections}
                  onChange={(e) => setCustomClassSections(e.target.value)}
                  disabled={isSpinning}
                  placeholder="A, B, Rose"
                  maxLength={40}
                  className="w-full h-9 px-3 rounded-lg bg-[#121620] border border-white/12 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#dfb355] select-text"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSpinning || !customClassName.trim()}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] disabled:opacity-45 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Class & Sections</span>
            </button>

            {classNotice && (
              <p className="text-xs text-[#4ade80] font-medium">{classNotice}</p>
            )}
          </form>

          {/* Existing Classes & Sections with Inline Add / Update / Delete */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-[#cbd5e1]">
                Manage Classes & Sections ({classGroups.length})
              </h3>
              <span className="text-[11px] text-[#64748b]">Click section to spin</span>
            </div>

            {classGroups.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#94a3b8] border-y border-white/8">
                No classes yet. Add your first custom class above.
              </div>
            ) : (
              <div className="divide-y divide-white/8 border-t border-b border-white/8">
                {classGroups.map((group) => {
                  const classTotal = countsByClassSection.classTotals.get(group.className) ?? 0;
                  const isSelectedCls = group.className === selectedClass;
                  const isEditingThisClass = editingClass === group.className;
                  const isDeletingThisClass = confirmDeleteClass === group.className;
                  const isAddingSecHere = addingSectionFor === group.className;

                  return (
                    <div key={group.className} className="py-3 flex flex-col gap-2.5">
                      {/* Class Row Header OR Inline Rename Form */}
                      {isEditingThisClass ? (
                        <form
                          onSubmit={handleSaveClassRename}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={editingClassValue}
                            onChange={(e) => setEditingClassValue(e.target.value)}
                            autoFocus
                            maxLength={36}
                            className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0d1018] border border-[#dfb355] text-xs font-semibold text-white focus:outline-none select-text"
                          />
                          <button
                            type="submit"
                            className="px-2.5 h-8 rounded-md bg-[#dfb355] text-[#11141c] text-xs font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClass(null)}
                            className="px-2 h-8 rounded-md text-xs text-[#94a3b8] hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              disabled={isSpinning}
                              onClick={() => {
                                onSelectClassAndSection(
                                  group.className,
                                  group.sections.length > 1
                                    ? 'ALL'
                                    : group.sections[0] ?? 'A'
                                );
                                setTab('roster');
                              }}
                              className={`text-sm font-semibold truncate text-left transition-colors cursor-pointer ${
                                isSelectedCls
                                  ? 'text-[#f0cf7b]'
                                  : 'text-white hover:text-[#f0cf7b]'
                              }`}
                            >
                              {group.className}
                            </button>
                            <span className="font-mono tabular-nums text-[11px] text-[#64748b] shrink-0">
                              {classTotal}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isSpinning}
                              onClick={() => {
                                setAddingSectionFor(
                                  isAddingSecHere ? null : group.className
                                );
                                setAddingSectionValue('');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1a1f2c] border border-white/10 text-[11px] font-medium text-[#cbd5e1] hover:text-white hover:border-[#dfb355]/50 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>Sec</span>
                            </button>
                            <button
                              type="button"
                              disabled={isSpinning}
                              aria-label={`Rename ${group.className}`}
                              title="Rename class"
                              onClick={() => {
                                setEditingClass(group.className);
                                setEditingClassValue(group.className);
                                setConfirmDeleteClass(null);
                              }}
                              className="p-1.5 rounded-md text-[#94a3b8] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isSpinning}
                              aria-label={`Delete ${group.className}`}
                              title="Delete class"
                              onClick={() => {
                                setConfirmDeleteClass(
                                  isDeletingThisClass ? null : group.className
                                );
                                setEditingClass(null);
                              }}
                              className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#f87171] hover:bg-white/8 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Delete Class Confirmation */}
                      {isDeletingThisClass && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#26161b] border border-[#f87171]/35 text-xs">
                          <span className="text-[#fecaca]">
                            Delete {group.className}
                            {classTotal > 0 ? ` & ${classTotal} students` : ''}?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteClass(group.className);
                                setConfirmDeleteClass(null);
                                setClassNotice(`Deleted "${group.className}".`);
                              }}
                              className="px-2.5 py-1 rounded bg-[#dc2626] text-white font-semibold hover:bg-[#ef4444] cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteClass(null)}
                              className="px-2 py-1 rounded text-[#cbd5e1] hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Add Section Form */}
                      {isAddingSecHere && (
                        <form
                          onSubmit={(e) => handleAddSectionSubmit(e, group.className)}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={addingSectionValue}
                            onChange={(e) => setAddingSectionValue(e.target.value)}
                            autoFocus
                            placeholder="New section (e.g. C, D, Rose)"
                            maxLength={24}
                            className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0d1018] border border-white/15 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#dfb355] select-text"
                          />
                          <button
                            type="submit"
                            disabled={!addingSectionValue.trim()}
                            className="px-2.5 h-8 rounded-md bg-[#dfb355] text-[#11141c] text-xs font-semibold disabled:opacity-45 cursor-pointer"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingSectionFor(null)}
                            className="px-2 h-8 rounded-md text-xs text-[#94a3b8] hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      )}

                      {/* Sections List with Inline Rename & Delete */}
                      <div className="flex flex-wrap gap-1.5">
                        {group.sections.map((sec) => {
                          const secCount =
                            countsByClassSection.secCounts.get(
                              `${group.className}::${sec}`
                            ) ?? 0;
                          const isActiveSec = isSelectedCls && selectedSection === sec;
                          const isEditingThisSec =
                            editingSec?.className === group.className &&
                            editingSec?.section === sec;
                          const isDeletingThisSec =
                            confirmDeleteSec?.className === group.className &&
                            confirmDeleteSec?.section === sec;

                          if (isEditingThisSec) {
                            return (
                              <form
                                key={sec}
                                onSubmit={handleSaveSectionRename}
                                className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0d1018] border border-[#dfb355]"
                              >
                                <input
                                  type="text"
                                  value={editingSecValue}
                                  onChange={(e) => setEditingSecValue(e.target.value)}
                                  autoFocus
                                  maxLength={16}
                                  className="w-20 h-6 px-1.5 rounded bg-[#121620] text-xs text-white focus:outline-none select-text"
                                />
                                <button
                                  type="submit"
                                  className="px-2 h-6 rounded bg-[#dfb355] text-[#11141c] text-[11px] font-semibold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSec(null)}
                                  className="px-1 h-6 text-[11px] text-[#94a3b8] hover:text-white cursor-pointer"
                                >
                                  ×
                                </button>
                              </form>
                            );
                          }

                          if (isDeletingThisSec) {
                            return (
                              <div
                                key={sec}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#26161b] border border-[#f87171]/40 text-[11px]"
                              >
                                <span className="text-[#fecaca]">
                                  Delete Sec {sec} ({secCount})?
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSection(group.className, sec);
                                    setConfirmDeleteSec(null);
                                    setClassNotice(
                                      `Deleted ${group.className} Section ${sec}.`
                                    );
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-[#dc2626] text-white font-semibold cursor-pointer"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSec(null)}
                                  className="text-[#cbd5e1] hover:text-white cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={sec}
                              className={`inline-flex items-center rounded-md border text-xs transition-colors ${
                                isActiveSec
                                  ? 'bg-[#dfb355] text-[#11141c] border-[#dfb355]'
                                  : 'bg-[#1a1f2c] text-[#cbd5e1] border-white/10'
                              }`}
                            >
                              <button
                                type="button"
                                disabled={isSpinning}
                                onClick={() => {
                                  onSelectClassAndSection(group.className, sec);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 font-medium cursor-pointer"
                              >
                                <span>Sec {sec}</span>
                                <span
                                  className={`font-mono tabular-nums text-[11px] ${
                                    isActiveSec ? 'text-[#11141c]/75' : 'text-[#64748b]'
                                  }`}
                                >
                                  {secCount}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={isSpinning}
                                aria-label={`Rename ${group.className} Section ${sec}`}
                                title="Rename section"
                                onClick={() => {
                                  setEditingSec({ className: group.className, section: sec });
                                  setEditingSecValue(sec);
                                  setConfirmDeleteSec(null);
                                }}
                                className={`p-1 transition-colors cursor-pointer ${
                                  isActiveSec
                                    ? 'text-[#11141c]/70 hover:text-[#11141c]'
                                    : 'text-[#64748b] hover:text-white'
                                }`}
                              >
                                <Pencil className="w-3 h-3" aria-hidden="true" />
                              </button>

                              <button
                                type="button"
                                disabled={isSpinning}
                                aria-label={`Delete ${group.className} Section ${sec}`}
                                title="Delete section"
                                onClick={() => {
                                  if (secCount === 0) {
                                    onDeleteSection(group.className, sec);
                                    setClassNotice(
                                      `Removed empty Section ${sec} from ${group.className}.`
                                    );
                                  } else {
                                    setConfirmDeleteSec({
                                      className: group.className,
                                      section: sec,
                                    });
                                    setEditingSec(null);
                                  }
                                }}
                                className={`pr-1.5 pl-0.5 py-1 transition-colors cursor-pointer ${
                                  isActiveSec
                                    ? 'text-[#11141c]/70 hover:text-[#7f1d1d]'
                                    : 'text-[#64748b] hover:text-[#f87171]'
                                }`}
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          );
                        })}

                        {group.sections.length > 1 && (
                          <button
                            type="button"
                            disabled={isSpinning}
                            onClick={() => {
                              onSelectClassAndSection(group.className, 'ALL');
                              onClose();
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                              isSelectedCls && selectedSection === 'ALL'
                                ? 'bg-[#dfb355] text-[#11141c] border-[#dfb355]'
                                : 'bg-[#0d1018] text-[#94a3b8] border-white/10 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            All
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: UPLOAD EXCEL / CSV / PASTE ROSTER                            */}
      {/* =================================================================== */}
      {tab === 'upload' && (
        <div className="flex-1 overflow-y-auto roster-scroll px-5 py-3 flex flex-col gap-4">
          <div className="rounded-xl bg-[#0d1018] border border-white/10 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Upload Students by Class & Section
                </h3>
                <p className="mt-1 text-xs text-[#94a3b8] leading-relaxed">
                  Upload Excel (.xlsx, .xls) or CSV with columns{' '}
                  <span className="font-mono text-[#e2e8f0]">Name, Class, Section</span>. Works with Class 1–10 and any custom class names.
                </p>
              </div>
              <FileSpreadsheet className="w-5 h-5 text-[#dfb355] shrink-0" aria-hidden="true" />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv,.txt"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="mt-3.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSpinning || isParsing}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isParsing ? 'Reading file…' : 'Choose Excel / CSV File'}</span>
              </button>

              <button
                type="button"
                onClick={downloadSampleCsvTemplate}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-2 rounded-lg bg-[#1a1f2c] border border-white/12 text-xs font-medium text-[#e2e8f0] hover:bg-[#222838] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Template CSV</span>
              </button>
            </div>

            {/* Toggle Paste from Spreadsheet */}
            <div className="mt-3 pt-3 border-t border-white/8">
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="text-xs font-medium text-[#dfb355] hover:text-[#f3d48c] transition-colors cursor-pointer"
              >
                {showPasteBox ? 'Hide paste editor' : 'Or paste rows directly from Excel / Sheets'}
              </button>

              {showPasteBox && (
                <div className="mt-2.5 flex flex-col gap-2">
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={7}
                    placeholder={
                      'Name, Class, Section\nAarav Sharma, Class 1, A\nMaya Lin, Class 11, Science\nRohan Gupta, Nursery, Rose'
                    }
                    className="w-full rounded-lg bg-[#121620] border border-white/12 px-3 py-2 text-xs font-mono text-white placeholder-[#64748b] focus:outline-none focus:border-[#dfb355] resize-none select-text"
                  />
                  <button
                    type="button"
                    onClick={handlePreviewPaste}
                    disabled={!pasteText.trim()}
                    className="self-start px-3.5 py-1.5 rounded-lg bg-[#222838] border border-white/12 text-xs font-semibold text-white hover:bg-[#2c3448] disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    Preview Pasted Roster
                  </button>
                </div>
              )}
            </div>

            {importError && <p className="mt-3 text-xs text-[#f87171]">{importError}</p>}

            {importSuccessMsg && (
              <p className="mt-3 text-xs text-[#4ade80] font-medium">{importSuccessMsg}</p>
            )}
          </div>

          {/* Import Preview Confirmation Box */}
          {importPreview && (
            <div className="rounded-xl bg-[#181d2b] border border-[#dfb355]/50 p-4">
              <p className="text-xs font-semibold text-[#f0cf7b]">
                Ready to import {importPreview.students.length} students
              </p>
              <p className="mt-0.5 text-xs text-[#cbd5e1] tabular-nums">
                {importPreview.classesCount}{' '}
                {importPreview.classesCount === 1 ? 'class' : 'classes'} ·{' '}
                {importPreview.sectionsCount}{' '}
                {importPreview.sectionsCount === 1 ? 'section' : 'sections'}
              </p>

              {/* Sample Preview Rows */}
              <div className="mt-3 rounded-lg bg-[#0d1018] border border-white/8 divide-y divide-white/6 text-xs">
                {importPreview.students.slice(0, 5).map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5"
                  >
                    <span className="text-white truncate">{st.name}</span>
                    <span className="text-[#94a3b8] font-mono text-[11px] shrink-0">
                      {st.className} · Sec {st.section}
                    </span>
                  </div>
                ))}
                {importPreview.students.length > 5 && (
                  <div className="px-3 py-1.5 text-[11px] text-[#64748b] tabular-nums">
                    + {importPreview.students.length - 5} more students
                  </div>
                )}
              </div>

              {/* Replace vs Merge mode */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0d1018] border border-white/8">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    importMode === 'replace'
                      ? 'bg-[#222838] text-white'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  Replace All
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    importMode === 'merge'
                      ? 'bg-[#222838] text-white'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  Add to Existing
                </button>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={isSpinning}
                  className="flex-1 py-2 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] transition-colors cursor-pointer"
                >
                  Confirm & Load Wheel
                </button>
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="px-3 py-2 rounded-lg bg-[#121620] border border-white/10 text-xs text-[#94a3b8] hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Backup & Export Full School Roster */}
          <div className="rounded-xl bg-[#0d1018] border border-white/10 p-4 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Backup & Export Roster</h3>
              <p className="mt-0.5 text-xs text-[#94a3b8]">
                Download all custom classes, sections, students, and participation counts for backup or another device.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  exportRosterWorkbook(allStudents, pickCountByStudentId, 'xlsx', 'all_classes')
                }
                disabled={allStudents.length === 0}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#1a1f2c] border border-white/12 text-xs font-medium text-white hover:bg-[#242b3c] transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#f0cf7b]" aria-hidden="true" />
                <span>Export Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportRosterWorkbook(allStudents, pickCountByStudentId, 'csv', 'all_classes')
                }
                disabled={allStudents.length === 0}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#1a1f2c] border border-white/12 text-xs font-medium text-[#cbd5e1] hover:text-white hover:bg-[#242b3c] transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: CLASS-SCOPED PICKED HISTORY & ATTENDANCE LOG EXPORT          */}
      {/* =================================================================== */}
      {tab === 'history' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-5 py-2.5 flex flex-col gap-2.5 border-b border-white/8">
            {/* Scope Filter: This Class vs All Classes */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0d1018] border border-white/8">
              <button
                type="button"
                onClick={() => setHistoryScope('class')}
                className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors truncate cursor-pointer ${
                  historyScope === 'class'
                    ? 'bg-[#222838] text-white'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                {selectedClass ? activeScopeLabel : 'This Class'}
              </button>
              <button
                type="button"
                onClick={() => setHistoryScope('all')}
                className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  historyScope === 'all'
                    ? 'bg-[#222838] text-white'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                All Classes ({history.length})
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    exportPickedLog(
                      scopedHistory,
                      'xlsx',
                      historyScope === 'class' ? activeScopeLabel : 'all_classes'
                    )
                  }
                  disabled={scopedHistory.length === 0}
                  className="inline-flex items-center gap-1 py-1 px-2.5 rounded-md bg-[#1a1f2c] border border-white/10 text-[11px] font-medium text-[#cbd5e1] hover:text-white hover:bg-[#222838] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3 h-3 text-[#f0cf7b]" aria-hidden="true" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportPickedLog(
                      scopedHistory,
                      'csv',
                      historyScope === 'class' ? activeScopeLabel : 'all_classes'
                    )
                  }
                  disabled={scopedHistory.length === 0}
                  className="inline-flex items-center gap-1 py-1 px-2.5 rounded-md bg-[#1a1f2c] border border-white/10 text-[11px] font-medium text-[#cbd5e1] hover:text-white hover:bg-[#222838] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3 h-3" aria-hidden="true" />
                  <span>CSV</span>
                </button>
              </div>

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-xs text-[#94a3b8] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  Clear log
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto roster-scroll px-5 py-2.5 divide-y divide-white/6">
            {scopedHistory.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-[#94a3b8]">
                  {historyScope === 'class' && history.length > 0
                    ? `No selections recorded for ${activeScopeLabel} yet.`
                    : 'No students selected yet.'}
                </p>
                <p className="mt-1 text-xs text-[#64748b]">
                  Spin the wheel or run a multi-student draw to log participation here.
                </p>
              </div>
            ) : (
              scopedHistory.map((entry, idx) => (
                <div key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono tabular-nums text-xs text-[#64748b] w-6 shrink-0">
                      {String(scopedHistory.length - idx).padStart(2, '0')}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: entry.sliceColor }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#f3f4f6] truncate">
                        {entry.studentName}
                      </p>
                      <p className="text-[11px] text-[#94a3b8]">
                        {entry.className} · Section {entry.section}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-[#64748b] shrink-0">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
