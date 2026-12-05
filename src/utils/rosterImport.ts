import * as XLSX from 'xlsx';
import { ParsedRosterResult, Student } from '../types';
import { createStudentId } from './storage';

const ROMAN_TO_NUM: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
};

/**
 * Normalizes class values like "1", "Class 1", "Grade 5", "Std X", "10th" -> "Class 1".."Class 10".
 */
export function normalizeClassName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Class 1';

  // Extract standalone integer 1..12 with optional prefix/suffix
  const numMatch = cleaned.match(/^(?:class|grade|std|standard|cl|gr)?\s*[-.:]?\s*(\d{1,2})(?:st|nd|rd|th)?$/i);
  if (numMatch) {
    return `Class ${parseInt(numMatch[1], 10)}`;
  }

  // Roman numerals (e.g., "IV", "Class IX")
  const romanMatch = cleaned.match(/^(?:class|grade|std|standard)?\s*[-.:]?\s*([ivx]+)$/i);
  if (romanMatch) {
    const num = ROMAN_TO_NUM[romanMatch[1].toUpperCase()];
    if (num) return `Class ${num}`;
  }

  // Capitalize first letter if custom class label
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Normalizes section values like "a", "Sec B", "Section C" -> "A", "B", "C".
 */
export function normalizeSection(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'A';

  const stripped = cleaned.replace(/^(?:section|sec|div|division)\s*[-.:]?\s*/i, '').trim();
  if (!stripped) return 'A';

  // Uppercase short section codes (A, B, C, A1, etc.)
  if (stripped.length <= 3) return stripped.toUpperCase();
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

/**
 * Splits combined class+section cells like "10-A", "Class 6 B", "8A" when only 2 columns are present.
 */
function trySplitCombinedClassSection(raw: string): { className: string; section: string } | null {
  const cleaned = raw.trim();
  const match = cleaned.match(
    /^(?:class|grade|std)?\s*(\d{1,2})\s*[-/:\s]\s*([a-zA-Z0-9]+)$/i
  );
  if (match) {
    return {
      className: `Class ${parseInt(match[1], 10)}`,
      section: normalizeSection(match[2]),
    };
  }
  const compactMatch = cleaned.match(/^(?:class|grade)?\s*(\d{1,2})([a-zA-Z])$/i);
  if (compactMatch) {
    return {
      className: `Class ${parseInt(compactMatch[1], 10)}`,
      section: normalizeSection(compactMatch[2]),
    };
  }
  return null;
}

/**
 * Natural sort for class labels so Class 1, Class 2, ..., Class 10 sort numerically.
 */
export function sortClassNames(classes: string[]): string[] {
  return [...classes].sort((a, b) => {
    const numA = parseInt(a.replace(/\D+/g, ''), 10);
    const numB = parseInt(b.replace(/\D+/g, ''), 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });
}

export function sortSections(sections: string[]): string[] {
  return [...sections].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
}

function isHeaderCell(val: string, keywords: string[]): boolean {
  const lower = val.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  return keywords.some((kw) => lower === kw || lower.includes(kw));
}

/**
 * Parses a 2D array of spreadsheet/CSV rows into normalized Student records.
 */
export function parseRowsToStudents(
  rows: unknown[][],
  fallbackClass: string,
  fallbackSection: string
): ParsedRosterResult {
  const nonEmptyRows = rows
    .map((r) => r.map((cell) => String(cell ?? '').trim()))
    .filter((r) => r.some((cell) => cell.length > 0));

  if (nonEmptyRows.length === 0) {
    return {
      students: [],
      skippedRows: 0,
      classesCount: 0,
      sectionsCount: 0,
      warnings: ['No rows found in the uploaded data.'],
    };
  }

  let nameCol = -1;
  let classCol = -1;
  let sectionCol = -1;
  let startRow = 0;

  // Detect header row
  const firstRow = nonEmptyRows[0];
  firstRow.forEach((cell, idx) => {
    if (nameCol === -1 && isHeaderCell(cell, ['name', 'student', 'fullname', 'pupil'])) {
      nameCol = idx;
    } else if (classCol === -1 && isHeaderCell(cell, ['class', 'grade', 'std', 'standard'])) {
      classCol = idx;
    } else if (sectionCol === -1 && isHeaderCell(cell, ['section', 'sec', 'div', 'division', 'batch'])) {
      sectionCol = idx;
    }
  });

  if (nameCol !== -1 || classCol !== -1 || sectionCol !== -1) {
    startRow = 1;
    // Fill any undetected column indices sensibly
    if (nameCol === -1) nameCol = 0;
  } else {
    // Headerless detection: inspect first row to guess column order
    const colCount = firstRow.length;
    if (colCount >= 3) {
      // Check if col 0 looks like a class number ("1", "Class 1", "10") while col 2 is a student name
      const col0IsClass = /^(?:class|grade|std)?\s*\d{1,2}$/i.test(firstRow[0]);
      if (col0IsClass) {
        classCol = 0;
        sectionCol = 1;
        nameCol = 2;
      } else {
        // Default: Name, Class, Section
        nameCol = 0;
        classCol = 1;
        sectionCol = 2;
      }
    } else if (colCount === 2) {
      nameCol = 0;
      classCol = 1;
    } else {
      nameCol = 0;
    }
  }

  const students: Student[] = [];
  const warnings: string[] = [];
  let skippedRows = 0;

  for (let r = startRow; r < nonEmptyRows.length; r++) {
    const row = nonEmptyRows[r];
    const rawName = (row[nameCol] ?? '').trim();
    if (!rawName) {
      skippedRows++;
      continue;
    }

    let resolvedClass = fallbackClass;
    let resolvedSection = fallbackSection;

    if (classCol !== -1 && row[classCol]) {
      const rawClass = row[classCol];
      if (sectionCol === -1) {
        const split = trySplitCombinedClassSection(rawClass);
        if (split) {
          resolvedClass = split.className;
          resolvedSection = split.section;
        } else {
          resolvedClass = normalizeClassName(rawClass);
        }
      } else {
        resolvedClass = normalizeClassName(rawClass);
      }
    }

    if (sectionCol !== -1 && row[sectionCol]) {
      resolvedSection = normalizeSection(row[sectionCol]);
    }

    students.push({
      id: createStudentId(),
      name: rawName,
      className: resolvedClass,
      section: resolvedSection,
      active: true,
    });
  }

  const uniqueClasses = new Set(students.map((s) => s.className));
  const uniqueSections = new Set(students.map((s) => `${s.className}::${s.section}`));

  if (students.length === 0) {
    warnings.push('No valid student names could be read. Check column headers: Name, Class, Section.');
  }

  return {
    students,
    skippedRows,
    classesCount: uniqueClasses.size,
    sectionsCount: uniqueSections.size,
    warnings,
  };
}

/**
 * Parses an uploaded .xlsx, .xls, .csv, .tsv, or .txt File in the browser.
 */
export async function parseRosterFile(
  file: File,
  fallbackClass: string,
  fallbackSection: string
): Promise<ParsedRosterResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const text = await file.text();
    return parseRosterText(text, fallbackClass, fallbackSection);
  }

  // Excel workbook (.xlsx / .xls)
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  // Support either a single sheet with Class/Section columns OR multiple sheets named "Class 1", "Class 2", etc.
  if (workbook.SheetNames.length === 1) {
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    return parseRowsToStudents(rows, fallbackClass, fallbackSection);
  }

  const allStudents: Student[] = [];
  let totalSkipped = 0;
  const warnings: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (rows.length === 0) continue;

    // Infer class/section from sheet tab name if sheet lacks explicit Class column
    const splitSheet = trySplitCombinedClassSection(sheetName);
    const sheetFallbackClass = splitSheet
      ? splitSheet.className
      : /^(?:class|grade|std)?\s*\d{1,2}$/i.test(sheetName.trim())
        ? normalizeClassName(sheetName)
        : fallbackClass;
    const sheetFallbackSection = splitSheet ? splitSheet.section : fallbackSection;

    const parsed = parseRowsToStudents(rows, sheetFallbackClass, sheetFallbackSection);
    allStudents.push(...parsed.students);
    totalSkipped += parsed.skippedRows;
  }

  const uniqueClasses = new Set(allStudents.map((s) => s.className));
  const uniqueSections = new Set(allStudents.map((s) => `${s.className}::${s.section}`));

  if (allStudents.length === 0) {
    warnings.push('No student rows were found across the workbook sheets.');
  }

  return {
    students: allStudents,
    skippedRows: totalSkipped,
    classesCount: uniqueClasses.size,
    sectionsCount: uniqueSections.size,
    warnings,
  };
}

/**
 * Parses pasted CSV, tab-separated (Excel/Google Sheets copy-paste), or plain lines.
 */
export function parseRosterText(
  text: string,
  fallbackClass: string,
  fallbackSection: string
): ParsedRosterResult {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      students: [],
      skippedRows: 0,
      classesCount: 0,
      sectionsCount: 0,
      warnings: ['Paste at least one student row.'],
    };
  }

  const rows: string[][] = lines.map((line) => {
    if (line.includes('\t')) {
      return line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
    }
    if (line.includes(',')) {
      return splitCsvLine(line);
    }
    return [line];
  });

  return parseRowsToStudents(rows, fallbackClass, fallbackSection);
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Triggers a browser download of a ready-to-edit CSV template covering Classes 1–10 with Sections.
 */
export function downloadSampleCsvTemplate(): void {
  const sampleRows = [
    ['Name', 'Class', 'Section'],
    ['Aarav Sharma', 'Class 1', 'A'],
    ['Ananya Verma', 'Class 1', 'A'],
    ['Kabir Mehta', 'Class 1', 'B'],
    ['Diya Patel', 'Class 2', 'A'],
    ['Rohan Gupta', 'Class 2', 'B'],
    ['Meera Nair', 'Class 3', 'A'],
    ['Vihaan Joshi', 'Class 4', 'A'],
    ['Sara Khan', 'Class 5', 'B'],
    ['Arjun Reddy', 'Class 6', 'A'],
    ['Priya Iyer', 'Class 7', 'C'],
    ['Dev Malhotra', 'Class 8', 'A'],
    ['Nisha Kapoor', 'Class 9', 'B'],
    ['Aditya Rao', 'Class 10', 'A'],
    ['Kavya Menon', 'Class 10', 'B'],
  ];

  const csvContent = sampleRows
    .map((row) => row.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'school_students_class_1_to_10_template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
