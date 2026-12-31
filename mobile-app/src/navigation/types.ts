export type RootStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
  MainTabs: undefined;
  Lesson: {
    courseId: string;
    lessonId: string;
    lessonTitle: string;
    isReview?: boolean;
  };
  Result: {
    result: LessonResult;
    lessonTitle: string;
    previousXp: number;
    previousAchievementIds: string[];
    questionLabels: { id: string; text: string }[];
  };
  Hearts: undefined;
  Shop: undefined;
};

export type AppTabParamList = {
  Learn: undefined;
  Quests: undefined;
  Leaderboard: undefined;
  Profile: undefined;
};

export type LessonResult = {
  lesson_id: string | number;
  results: QuestionResult[];
  score: number;
  correct_count: number;
  total_questions: number;
  wrong_count: number;
};

export type QuestionResult = {
  question_id: string | number;
  correct: boolean;
  question_text?: string;
  selected_answer?:
    | { id: string | number; text: string }
    | string
    | { left: string; right: string }[];
  correct_answer?:
    | { id: string | number; text: string }
    | string[]
    | { left: string; right: string }[];
  explanation?: string | null;
};
