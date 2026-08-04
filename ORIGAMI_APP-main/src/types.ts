export type PatternDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type PatternCategory = 'Traditional' | 'Animals' | 'Flowers' | 'Modular' | 'Geometrical' | 'Nature' | 'Useful' | 'Objects' | 'Beginner';
export type CreaseType = 'Valley' | 'Mountain' | 'None';

export interface OrigamiStep {
  stepNumber: number;
  step_number?: number;
  title: string;
  crease_type?: CreaseType;
  creaseType?: CreaseType;
  instruction: string;
  imageUrl?: string;
  hint?: string;
  tip?: string;
  warning?: string;
  diagramPlaceholder?: string;
}

export interface OrigamiPattern {
  id: string;
  slug: string;
  title: string;
  category: PatternCategory;
  difficulty: PatternDifficulty;
  estimatedTimeMinutes: number;
  estimated_time_minutes?: number;
  totalSteps: number;
  paperSize: string;
  paper_size?: string;
  paperTypeRecommendation: string;
  paper_type_recommendation?: string;
  description: string;
  tags: string[];
  isPublished?: boolean;
  isFeatured?: boolean;
  imagePlaceholder: string;
  imageUrl?: string;
  thumbnail?: string;
  steps?: OrigamiStep[];
}

export interface Paper {
  id: string;
  color: string;
  size: string;
  quantity: number;
  type: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface UserProgress {
  patternId: string;
  currentStepIndex: number;
  lastAccessed: number;
  completed: boolean;
  completedDate?: number;
  bestTime?: number; // Time in seconds
}

export interface UserData {
  favorites: string[]; // array of pattern IDs
  progress: Record<string, UserProgress>;
  stash?: {
    squareCount: number;
    colors: string[];
  };
  settings?: {
    autoAdvanceInterval: number;
    dailyReminders?: boolean;
    reminderTime?: { hour: number; minute: number };
    streakWarnings?: boolean;
  };
  academy?: {
    completedLessons: string[];
    quizScores: Record<string, number>;
    totalXP: number;
  };
}

export type LessonCategory = 'FOLD_SYMBOLS' | 'PAPER_TYPES' | 'TECHNIQUES';

export interface Lesson {
  id: string;
  title: string;
  category: LessonCategory;
  description?: string; // Short summary
  readingTimeMinutes?: number;
  duration?: string; // e.g., "5 min"
  imageUrl?: string; // Primary image field
  coverImage?: string; // Fallback image field
  thumbnailUrl?: string; // Another fallback image field
  content: string; // Markdown or HTML
  xpReward: number;
}

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation?: string;
}

export interface QuizQuestion {
  id: string;
  question: string; // Firestore field name
  text?: string; // Legacy fallback
  options: QuizOption[];
  correctOptionIndex?: number; // 0-based index of correct option
  explanation?: string;
}

export interface Quiz {
  id: string;
  title: string;
  question?: string;
  text?: string;
  options?: QuizOption[];
  correctOptionIndex?: number;
  explanation?: string;
  description?: string;
  category?: string;
  xp: number | string; // Firestore field (e.g., 10 or "10 XP")
  xpReward?: number; // Legacy fallback
  questions?: QuizQuestion[];
}

