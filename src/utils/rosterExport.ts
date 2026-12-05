import * as XLSX from 'xlsx';
import { GeneratedTeam, SpinHistoryEntry, Student } from '../types';

function sanitizeFilePart(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'export';
}

function triggerCsvDownload(filename: string, rows: string[][]): void {
  const csv = rows
    .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports full roster (or a specific class) with participation counts to Excel (.xlsx) or CSV.
 */
export function exportRosterWorkbook(
  students: Student[],
  pickCountByStudentId: Map<string, number>,
  format: 'xlsx' | 'csv',
  scopeLabel: string = 'all_classes'
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const baseName = `spin_and_win_roster_${sanitizeFilePart(scopeLabel)}_${dateStamp}`;

  const headers = ['Name', 'Class', 'Section', 'Status', 'Times Picked'];
  const bodyRows = students.map((s) => [
    s.name,
    s.className,
    s.section,
    s.active ? 'Active' : 'Removed',
    String(pickCountByStudentId.get(s.id) ?? 0),
  ]);

  if (format === 'csv') {
    triggerCsvDownload(`${baseName}.csv`, [headers, ...bodyRows]);
    return;
  }

  const ws = XLSX.utils.aoa_to_sheet([headers, ...bodyRows]);
  ws['!cols'] = [{ wch: 24 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students');
  XLSX.writeFile(wb, `${baseName}.xlsx`);
}

/**
 * Exports picked participation history log to Excel (.xlsx) or CSV.
 */
export function exportPickedLog(
  entries: SpinHistoryEntry[],
  format: 'xlsx' | 'csv',
  scopeLabel: string = 'all_classes'
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const baseName = `spin_and_win_picked_log_${sanitizeFilePart(scopeLabel)}_${dateStamp}`;

  const headers = ['#', 'Student Name', 'Class', 'Section', 'Date', 'Time'];
  const bodyRows = entries.map((entry, idx) => {
    const dt = new Date(entry.timestamp);
    return [
      String(entries.length - idx),
      entry.studentName,
      entry.className,
      entry.section,
      dt.toLocaleDateString(),
      dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    ];
  });

  if (format === 'csv') {
    triggerCsvDownload(`${baseName}.csv`, [headers, ...bodyRows]);
    return;
  }

  const ws = XLSX.utils.aoa_to_sheet([headers, ...bodyRows]);
  ws['!cols'] = [{ wch: 6 }, { wch: 24 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Picked Log');
  XLSX.writeFile(wb, `${baseName}.xlsx`);
}

/**
 * Exports generated random classroom teams/pairs to CSV.
 */
export function exportGeneratedTeamsCsv(
  teams: GeneratedTeam[],
  classLabel: string
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const baseName = `spin_and_win_teams_${sanitizeFilePart(classLabel)}_${dateStamp}`;

  const rows: string[][] = [['Team', 'Student Name', 'Class', 'Section']];
  teams.forEach((team) => {
    team.members.forEach((member) => {
      rows.push([team.label, member.name, member.className, member.section]);
    });
  });

  triggerCsvDownload(`${baseName}.csv`, rows);
}
