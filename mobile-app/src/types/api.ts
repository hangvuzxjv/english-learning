export type User = {
  id: string | number;
  email: string;
  name?: string;
  display_name: string;
  avatar: string | null;
  role: 'admin' | 'learner';
};

export type ProgressStats = {
  name?: string;
  xp: number;
  streak: number;
  hearts: number;
  level: number;
  seconds_until_next_heart: number;
  achievements: Achievement[];
};

export type Achievement = {
  id: string | number;
  name: string;
  title?: string;
  description: string;
  earned_at?: string;
};

export type Course = {
  id: string | number;
  title: string;
  language_code: string;
  description: string | null;
};

export type LessonProgress = {
  id: string | number;
  title: string;
  order_index: number;
  is_completed: boolean;
  score: number | null;
  attempt_count: number;
  is_unlocked: boolean;
};

export type CourseUnitProgress = {
  id: string | number;
  title: string;
  order_index: number;
  lessons: LessonProgress[];
  is_completed: boolean;
  completed_lessons: number;
  total_lessons: number;
  progress_percent: number;
};

export type CourseProgress = {
  course: { id: string | number; title: string };
  units: CourseUnitProgress[];
  progress: {
    completed_lessons: number;
    total_lessons: number;
    progress_percent: number;
  };
};

export type LearningOption = {
  id: string | number;
  text: string;
};

export type LearningQuestion = {
  question_id: string | number;
  type: 'multiple_choice' | 'fill_blank' | 'matching' | 'listening';
  question_text: string;
  audio_text: string | null;
  options?: LearningOption[];
  matching?: { left_items: string[]; right_items: string[] };
};

export type LeaderboardEntry = {
  id: string | number;
  name: string;
  avatar: string | null;
  xp: number;
  rank: number;
};
