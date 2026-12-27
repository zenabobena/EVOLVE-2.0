
export enum AtomCategory {
  Medication = 'Medication',
  Supplements = 'Supplements',
  Exercise = 'Exercise',
  Skincare = 'Skincare',
  Food = 'Food',
  Drink = 'Drink',
  Task = 'Task',
  Other = 'Other',
}

export interface Atom {
  id: string;
  name: string;
  category: AtomCategory;
  image?: string; // Base64
  description?: string;
  calories?: number;
  macros?: {
    protein: number;
    carbs: number;
    fats: number;
  };
  isHidden?: boolean;
}

export interface ScheduleEntry {
  id: string;
  atomId: string;
  time: string; // HH:mm
  completed: boolean;
  date: string; // YYYY-MM-DD
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mood: number; // 1-10
  energy: number; // 1-10
  notes: string;
  weight?: number;
  stats?: Record<string, string>;
  images: string[]; // Base64
}

export interface ShoppingItem {
  id: string;
  name: string;
  completed: boolean;
}

export enum ResearchType {
  Text = 'Text',
  Image = 'Image',
  Video = 'Video',
  Audio = 'Audio',
}

export enum Verdict {
  FACT = 'FACT',
  FALSE = 'FALSE',
  MIXED = 'MIXED',
  PENDING = 'PENDING',
}

export interface ResearchItem {
  id: string;
  type: ResearchType;
  content: string; // Text or Base64
  verdict: Verdict;
  analysis: string;
  sources: string[];
  notes?: string;
  timestamp: number;
  title?: string;
}

export interface UserSettings {
  showFasting: boolean;
  showCalories: boolean;
  showWeightBMI: boolean;
  visibleCategories: AtomCategory[];
}
