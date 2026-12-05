import { useState } from 'react';
import { Check, Copy, Download, Shuffle, UserCheck, UsersRound } from 'lucide-react';
import { GeneratedTeam, Student } from '../types';
import { exportGeneratedTeamsCsv } from '../utils/rosterExport';

interface TeamsPanelProps {
  activeStudents: Student[];
  classLabel: string;
  isSpinning: boolean;
  onMultiPick: (picked: Student[], removeFromWheel: boolean) => void;
  onTeamsGenerated: (teams: GeneratedTeam[]) => void;
}

function shuffleCopy<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function TeamsPanel({
  activeStudents,
  classLabel,
  isSpinning,
  onMultiPick,
  onTeamsGenerated,
}: TeamsPanelProps) {
  const [mode, setMode] = useState<'pick' | 'groups'>('pick');

  // Multi-student pick state (2-5 students in one draw)
  const [pickCount, setPickCount] = useState<number>(2);
  const [removePicked, setRemovePicked] = useState<boolean>(false);
  const [lastPickedGroup, setLastPickedGroup] = useState<Student[]>([]);

  // Balanced group generator state
  const [splitBy, setSplitBy] = useState<'size' | 'count'>('size');
  const [groupSize, setGroupSize] = useState<number>(2);
  const [teamCount, setTeamCount] = useState<number>(4);
  const [generatedTeams, setGeneratedTeams] = useState<GeneratedTeam[]>([]);
  const [copied, setCopied] = useState(false);

  const handleDrawMultiple = () => {
    if (activeStudents.length === 0 || isSpinning) return;
    const count = Math.min(pickCount, activeStudents.length);
    const chosen = shuffleCopy(activeStudents).slice(0, count);
    setLastPickedGroup(chosen);
    onMultiPick(chosen, removePicked);
  };

  const handleGenerateTeams = () => {
    if (activeStudents.length < 2 || isSpinning) return;
    const shuffled = shuffleCopy(activeStudents);
    const numTeams =
      splitBy === 'size'
        ? Math.max(1, Math.ceil(shuffled.length / Math.max(2, groupSize)))
        : Math.max(2, Math.min(teamCount, shuffled.length));

    const buckets: Student[][] = Array.from({ length: numTeams }, () => []);
    // Round-robin distribution guarantees maximally balanced team sizes (diff <= 1)
    shuffled.forEach((student, idx) => {
      buckets[idx % numTeams].push(student);
    });

    const teams: GeneratedTeam[] = buckets.map((members, idx) => ({
      id: `team-${idx + 1}`,
      label: groupSize === 2 && splitBy === 'size' ? `Pair ${idx + 1}` : `Team ${idx + 1}`,
      members,
    }));

    setGeneratedTeams(teams);
    setCopied(false);
    onTeamsGenerated(teams);
  };

  const handleCopyTeams = async () => {
    if (generatedTeams.length === 0) return;
    const text = generatedTeams
      .map(
        (t) =>
          `${t.label}: ${t.members.map((m) => m.name).join(', ')}`
      )
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex-1 overflow-y-auto roster-scroll px-5 py-3 flex flex-col gap-4">
      {/* Sub-mode Toggle */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0d1018] border border-white/8">
        <button
          type="button"
          onClick={() => setMode('pick')}
          className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === 'pick' ? 'bg-[#222838] text-white' : 'text-[#94a3b8] hover:text-white'
          }`}
        >
          Pick 2–5 Students
        </button>
        <button
          type="button"
          onClick={() => setMode('groups')}
          className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === 'groups' ? 'bg-[#222838] text-white' : 'text-[#94a3b8] hover:text-white'
          }`}
        >
          Random Teams
        </button>
      </div>

      {activeStudents.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-[#94a3b8]">No active students on the wheel.</p>
          <p className="mt-1 text-xs text-[#64748b]">
            Restore students or select another class to pick teams.
          </p>
        </div>
      ) : mode === 'pick' ? (
        /* MULTI-STUDENT INSTANT PICKER */
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-[#0d1018] border border-white/10 p-4 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Multi-Student Draw</h3>
              <p className="mt-0.5 text-xs text-[#94a3b8]">
                Randomly select 2 to 5 students at once from {classLabel} ({activeStudents.length} active).
              </p>
            </div>

            <div>
              <span className="block text-[11px] text-[#94a3b8] mb-1.5">
                How many students to pick
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPickCount(n)}
                    className={`h-9 rounded-lg text-xs font-semibold font-mono tabular-nums border transition-colors cursor-pointer ${
                      pickCount === n
                        ? 'bg-[#dfb355] text-[#11141c] border-[#dfb355]'
                        : 'bg-[#121620] text-[#cbd5e1] border-white/10 hover:border-white/25'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 py-0.5 cursor-pointer">
              <span className="text-xs text-[#cbd5e1]">
                Remove picked students from wheel
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={removePicked}
                onClick={() => setRemovePicked((v) => !v)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  removePicked ? 'bg-[#dfb355]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#11141c] transition-transform ${
                    removePicked ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>

            <button
              type="button"
              onClick={handleDrawMultiple}
              disabled={isSpinning || activeStudents.length === 0}
              className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] disabled:opacity-45 transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                Pick {Math.min(pickCount, activeStudents.length)} Students Now
              </span>
            </button>
          </div>

          {lastPickedGroup.length > 0 && (
            <div className="rounded-xl bg-[#161c29] border border-[#dfb355]/45 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#f0cf7b]">
                  Selected Group ({lastPickedGroup.length})
                </p>
                <span className="text-[11px] text-[#94a3b8]">{classLabel}</span>
              </div>
              <ol className="mt-2.5 divide-y divide-white/8">
                {lastPickedGroup.map((st, idx) => (
                  <li
                    key={st.id}
                    className="py-2 flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono tabular-nums text-xs text-[#64748b]">
                        0{idx + 1}
                      </span>
                      <span className="font-medium text-white truncate">{st.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#94a3b8] shrink-0">
                      Sec {st.section}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      ) : (
        /* BALANCED RANDOM TEAM / PAIR GENERATOR */
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-[#0d1018] border border-white/10 p-4 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Balanced Team & Pair Splitter
              </h3>
              <p className="mt-0.5 text-xs text-[#94a3b8]">
                Split all {activeStudents.length} active students in {classLabel} into balanced random groups.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#121620] border border-white/8">
              <button
                type="button"
                onClick={() => setSplitBy('size')}
                className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  splitBy === 'size'
                    ? 'bg-[#222838] text-white'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                By Group Size
              </button>
              <button
                type="button"
                onClick={() => setSplitBy('count')}
                className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  splitBy === 'count'
                    ? 'bg-[#222838] text-white'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                By # of Teams
              </button>
            </div>

            {splitBy === 'size' ? (
              <div>
                <span className="block text-[11px] text-[#94a3b8] mb-1.5">
                  Students per group
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {[2, 3, 4, 5, 6].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setGroupSize(sz)}
                      className={`h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        groupSize === sz
                          ? 'bg-[#dfb355] text-[#11141c] border-[#dfb355]'
                          : 'bg-[#121620] text-[#cbd5e1] border-white/10 hover:border-white/25'
                      }`}
                    >
                      {sz === 2 ? 'Pairs' : `${sz}`}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <span className="block text-[11px] text-[#94a3b8] mb-1.5">
                  Total teams
                </span>
                <div className="grid grid-cols-6 gap-1.5">
                  {[2, 3, 4, 5, 6, 8].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setTeamCount(cnt)}
                      className={`h-9 rounded-lg text-xs font-semibold font-mono tabular-nums border transition-colors cursor-pointer ${
                        teamCount === cnt
                          ? 'bg-[#dfb355] text-[#11141c] border-[#dfb355]'
                          : 'bg-[#121620] text-[#cbd5e1] border-white/10 hover:border-white/25'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateTeams}
              disabled={isSpinning || activeStudents.length < 2}
              className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-[#dfb355] text-[#11141c] text-xs font-semibold hover:bg-[#ecc46d] disabled:opacity-45 transition-colors cursor-pointer"
            >
              <UsersRound className="w-4 h-4" aria-hidden="true" />
              <span>Generate Balanced Teams</span>
            </button>
          </div>

          {generatedTeams.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#cbd5e1] tabular-nums">
                  {generatedTeams.length} groups generated
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleGenerateTeams}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1a1f2c] border border-white/10 text-[11px] text-[#cbd5e1] hover:text-white cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" aria-hidden="true" />
                    <span>Reshuffle</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyTeams}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1a1f2c] border border-white/10 text-[11px] text-[#cbd5e1] hover:text-white cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-[#4ade80]" aria-hidden="true" />
                        <span className="text-[#4ade80]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => exportGeneratedTeamsCsv(generatedTeams, classLabel)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1a1f2c] border border-white/10 text-[11px] text-[#f0cf7b] hover:text-white cursor-pointer"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {generatedTeams.map((team) => (
                  <div
                    key={team.id}
                    className="rounded-lg bg-[#0d1018] border border-white/10 p-3"
                  >
                    <div className="flex items-center justify-between pb-1.5 border-b border-white/8">
                      <span className="text-xs font-semibold text-[#f0cf7b]">
                        {team.label}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#64748b]">
                        {team.members.length}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {team.members.map((m) => (
                        <li
                          key={m.id}
                          className="text-xs text-[#e2e8f0] truncate"
                        >
                          {m.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
