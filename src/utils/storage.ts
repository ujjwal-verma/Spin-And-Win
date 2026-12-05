import { ClassGroup, SpinSpeed, Student, SpinHistoryEntry, WheelFinish } from '../types';
import { sortClassNames, sortSections } from './rosterImport';

const STORAGE_KEY_STUDENTS = 'meridian_spin_school_students_v2';
const STORAGE_KEY_CLASSES = 'meridian_spin_school_classes_v2';
const STORAGE_KEY_HISTORY = 'meridian_spin_school_history_v2';
const STORAGE_KEY_SETTINGS = 'meridian_spin_school_settings_v2';

export const STANDARD_CLASSES: string[] = Array.from(
  { length: 10 },
  (_, i) => `Class ${i + 1}`
);

export const DEFAULT_SECTIONS: string[] = ['A', 'B', 'C'];

export function createStudentId(): string {
  return `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Generates a realistic starter school roster across Classes 1 to 10 (Sections A & B)
 * so teachers can immediately test switching classes & sections before uploading their own file.
 */
function buildDefaultSchoolRoster(): Student[] {
  const seedByClass: Record<string, Record<string, string[]>> = {
    'Class 1': {
      A: ['Aarav Sharma', 'Maya Lin', 'Liam O\'Connor', 'Ananya Verma', 'Noah Kim', 'Zara Mensah', 'Riya Das', 'Ethan Brooks'],
      B: ['Kabir Mehta', 'Chloe Dubois', 'Mateo Silva', 'Hana Sato', 'Lucas Weber', 'Diya Patel', 'Samir Haddad', 'Nora Vance'],
    },
    'Class 2': {
      A: ['Vihaan Joshi', 'Sofia Morales', 'Owen Park', 'Meera Nair', 'Leo Bennett', 'Amara Okafor', 'Arnav Roy', 'Grace Chen'],
      B: ['Ishaan Bose', 'Clara Novak', 'Felix Moreau', 'Sara Khan', 'Jaden Foster', 'Kira Takahashi', 'Rohan Gupta', 'Mila Petrova'],
    },
    'Class 3': {
      A: ['Advait Kulkarni', 'Elena Vance', 'Marcus Cole', 'Nadia Rossi', 'Dev Malhotra', 'Iris Johansson', 'Tara Pillai', 'Hugo Almeida'],
      B: ['Reyansh Singh', 'Eva Kowalski', 'Nolan Reid', 'Priya Iyer', 'Olivia Walsh', 'Tariq Al-Mansoor', 'Saanvi Rao', 'Benito Cruz'],
    },
    'Class 4': {
      A: ['Siddharth Nair', 'Freya Lindqvist', 'Devon Grant', 'Kavya Menon', 'Ayaan Mirza', 'Lina Alverez', 'Caleb Wright', 'Nisha Kapoor'],
      B: ['Pranav Deshmukh', 'Hannah Park', 'Eli Turner', 'Zoya Ali', 'Julian Cruz', 'Aisha Bello', 'Kian Murphy', 'Rhea Sen'],
    },
    'Class 5': {
      A: ['Arjun Reddy', 'Tessa Morales', 'Kunal Verma', 'Mina Cho', 'Gabriel Costa', 'Anika Bose', 'Isaac Reed', 'Yuki Tanaka'],
      B: ['Rishabh Jain', 'Sienna Brooks', 'Omar Farooq', 'Layla Hassan', 'Victor Novak', 'Aditi Kulkarni', 'Miles Carter', 'Elena Popov'],
    },
    'Class 6': {
      A: ['Aditya Rao', 'Maya Kapoor', 'Daniel Kim', 'Fatima Zahra', 'Theo Laurent', 'Shreya Menon', 'Aidan Walsh', 'Camila Ortiz'],
      B: ['Vivaan Shah', 'Clara Bennett', 'Harsh Patel', 'Naomi Osei', 'Roman Weber', 'Sanya Gupta', 'Lucas Morales', 'Ines Silva'],
    },
    'Class 7': {
      A: ['Dhruv Sharma', 'Sophia Rossi', 'Ryan O\'Neill', 'Meghna Iyer', 'Kieran Patel', 'Alina Petrova', 'Elias Lind', 'Tanvi Joshi'],
      B: ['Yashwant Rao', 'Zoe Dubois', 'Arham Khan', 'Chloe Sato', 'Nathaniel Cole', 'Roshni Nair', 'Matteo Conti', 'Leila Mansour'],
    },
    'Class 8': {
      A: ['Karthik Subramanian', 'Aria Chen', 'Sebastian Cruz', 'Divya Menon', 'Malik Okafor', 'Freya Nilsson', 'Raghav Mehta', 'Emma Brooks'],
      B: ['Neel Chatterjee', 'Isabel Gomez', 'Callum Reid', 'Sneha Verma', 'Rafael Almeida', 'Hanna Berg', 'Varun Kapoor', 'Talia Grant'],
    },
    'Class 9': {
      A: ['Aryan Malhotra', 'Nora Takahashi', 'Dylan Foster', 'Isha Kulkarni', 'Soren Lindqvist', 'Anjali Nair', 'Marco Rossi', 'Keira Walsh'],
      B: ['Parth Deshmukh', 'Lydia Kim', 'Zaid Al-Mansoor', 'Pooja Sharma', 'Henrik Olsen', 'Simran Kaur', 'Caleb Silva', 'Maya Novak'],
    },
    'Class 10': {
      A: ['Vedant Joshi', 'Amelie Laurent', 'Rohan Nair', 'Priya Patel', 'Connor Murphy', 'Riya Banerjee', 'Toby Wright', 'Amina Bello'],
      B: ['Shaurya Gupta', 'Elena Morales', 'Kavin Reddy', 'Sarah O\'Connor', 'Nikhil Rao', 'Yuna Park', 'Adrian Costa', 'Diya Menon'],
    },
  };

  const list: Student[] = [];
  let seq = 1;
  Object.entries(seedByClass).forEach(([className, sections]) => {
    Object.entries(sections).forEach(([section, names]) => {
      names.forEach((name) => {
        list.push({
          id: `st-seed-${seq++}`,
          name,
          className,
          section,
          active: true,
        });
      });
    });
  });
  return list;
}

export const DEFAULT_STUDENTS: Student[] = buildDefaultSchoolRoster();

export function deriveClassGroupsFromStudents(students: Student[]): ClassGroup[] {
  const map = new Map<string, Set<string>>();
  students.forEach((s) => {
    if (!map.has(s.className)) map.set(s.className, new Set());
    map.get(s.className)!.add(s.section);
  });
  return sortClassNames(Array.from(map.keys())).map((className) => ({
    className,
    sections: sortSections(Array.from(map.get(className)!)),
  }));
}

export function mergeClassGroups(
  existing: ClassGroup[],
  students: Student[]
): ClassGroup[] {
  const map = new Map<string, Set<string>>();
  existing.forEach((g) => {
    if (!map.has(g.className)) map.set(g.className, new Set());
    g.sections.forEach((sec) => map.get(g.className)!.add(sec));
  });
  students.forEach((s) => {
    if (!map.has(s.className)) map.set(s.className, new Set());
    map.get(s.className)!.add(s.section);
  });
  return sortClassNames(Array.from(map.keys())).map((className) => ({
    className,
    sections: sortSections(Array.from(map.get(className)!)),
  }));
}

export interface PersistedSettings {
  finish: WheelFinish;
  muted: boolean;
  voiceEnabled: boolean;
  autoZoom: boolean;
  spinSpeed: SpinSpeed;
  customSpinSeconds: number;
  removeAfterPick: boolean;
  selectedClass: string;
  selectedSection: string; // 'ALL' or specific section e.g. 'A'
}

export function loadStudents(): Student[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STUDENTS);
    if (!raw) return DEFAULT_STUDENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (s): s is Student =>
          typeof s?.id === 'string' &&
          typeof s?.name === 'string' &&
          typeof s?.className === 'string' &&
          typeof s?.section === 'string' &&
          typeof s?.active === 'boolean'
      );
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_STUDENTS;
}

export function saveStudents(students: Student[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(students));
  } catch {
    // ignore storage errors
  }
}

export function loadClassGroups(initialStudents: Student[]): ClassGroup[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CLASSES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid: ClassGroup[] = parsed.filter(
          (g): g is ClassGroup =>
            typeof g?.className === 'string' &&
            g.className.trim().length > 0 &&
            Array.isArray(g?.sections)
        );
        return mergeClassGroups(valid, initialStudents);
      }
    }
  } catch {
    // ignore storage errors
  }
  return deriveClassGroupsFromStudents(initialStudents);
}

export function saveClassGroups(groups: ClassGroup[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_CLASSES, JSON.stringify(groups));
  } catch {
    // ignore storage errors
  }
}

export function loadHistory(): SpinHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.slice(0, 200);
  } catch {
    // ignore
  }
  return [];
}

export function saveHistory(history: SpinHistoryEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history.slice(0, 200)));
  } catch {
    // ignore
  }
}

export function loadSettings(): PersistedSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      const rawCustom = Number(parsed.customSpinSeconds);
      const customSpinSeconds = Number.isFinite(rawCustom)
        ? Math.min(60, Math.max(2, Math.round(rawCustom)))
        : 10;
      return {
        finish: ['brass', 'obsidian', 'maple'].includes(parsed.finish) ? parsed.finish : 'brass',
        muted: Boolean(parsed.muted),
        voiceEnabled: Boolean(parsed.voiceEnabled),
        autoZoom: parsed.autoZoom === undefined ? true : Boolean(parsed.autoZoom),
        spinSpeed: ['quick', 'normal', 'suspense', 'custom'].includes(parsed.spinSpeed)
          ? parsed.spinSpeed
          : 'normal',
        customSpinSeconds,
        removeAfterPick: Boolean(parsed.removeAfterPick),
        selectedClass: typeof parsed.selectedClass === 'string' && parsed.selectedClass ? parsed.selectedClass : 'Class 1',
        selectedSection: typeof parsed.selectedSection === 'string' && parsed.selectedSection ? parsed.selectedSection : 'A',
      };
    }
  } catch {
    // ignore
  }
  return {
    finish: 'brass',
    muted: false,
    voiceEnabled: false,
    autoZoom: true,
    spinSpeed: 'normal',
    customSpinSeconds: 10,
    removeAfterPick: true,
    selectedClass: 'Class 1',
    selectedSection: 'A',
  };
}

export function saveSettings(settings: PersistedSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
