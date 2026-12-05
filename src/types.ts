export interface Student {
  id: string;
  name: string;
  className: string;
  section: string;
  active: boolean;
}

export interface SpinHistoryEntry {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  section: string;
  timestamp: number;
  sliceColor: string;
}

export type CameraPreset = 'front' | 'studio' | 'crown' | 'side';

export type WheelFinish = 'brass' | 'obsidian' | 'maple';

export type SpinSpeed = 'quick' | 'normal' | 'suspense' | 'custom';

export interface SpinResult {
  student: Student;
  sliceIndex: number;
  sliceColor: string;
}

export interface ClassGroup {
  className: string;
  sections: string[];
}

export interface GeneratedTeam {
  id: string;
  label: string;
  members: Student[];
}

export interface ParsedRosterResult {
  students: Student[];
  skippedRows: number;
  classesCount: number;
  sectionsCount: number;
  warnings: string[];
}
