import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { Feather } from '@expo/vector-icons';
import { Panel } from '../components/Panel';
import { DailyGoalCard } from '../components/DailyGoalCard';
import { LessonPath } from '../components/LessonPath';
import { LoadingView } from '../components/LoadingView';
import { Screen } from '../components/Screen';
import { StatPill } from '../components/StatPill';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../store/AuthContext';
import { typography, useTheme, useThemedStyles } from '../theme';
import { Course, CourseProgress, DailyGoalProgress, ProgressStats } from '../types/api';
import { AppTabParamList, RootStackParamList } from '../navigation/types';
import { Mascot } from '../components/Mascot';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { getCelebratedDate, getLocalDateKey, saveCelebratedDate } from '../utils/dailyGoalCelebration';

type LearnNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, 'Learn'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export default function LearnScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { user } = useAuth();
  const navigation = useNavigation<LearnNavigation>();
  const selectedCourseRef = useRef<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [dailyProgress, setDailyProgress] = useState<DailyGoalProgress | null>(null);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [dailyError, setDailyError] = useState<string | null>(null);
  const [goalSaveError, setGoalSaveError] = useState<string | null>(null);
  const [savingGoal, setSavingGoal] = useState(false);
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [reviewLoading, setReviewLoading] = useState(true);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [courseError, setCourseError] = useState<string | null>(null);
  const [questionCounts, setQuestionCounts] = useState<Record<string, number | null>>({});
  const [questionCountError, setQuestionCountError] = useState<string | null>(null);
  const questionCountsRef = useRef<Record<string, number | null>>({});
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const celebrationCheckedDate = useRef<string | null>(null);

  const loadActivitySummary = useCallback(async () => {
    setDailyLoading(true);
    setReviewLoading(true);
    const [dailyResult, reviewResult] = await Promise.allSettled([
      api.get('/api/progress/me/daily'),
      api.get('/api/learning/review/count'),
    ]);
    if (dailyResult.status === 'fulfilled') {
      setDailyProgress(dailyResult.value.data.data as DailyGoalProgress);
      setDailyError(null);
    } else {
      setDailyError(getErrorMessage(dailyResult.reason));
    }
    if (reviewResult.status === 'fulfilled') {
      setReviewCount(Number(reviewResult.value.data.data.count));
      setReviewError(null);
    } else {
      setReviewError(getErrorMessage(reviewResult.reason));
    }
    setDailyLoading(false);
    setReviewLoading(false);
  }, []);

  async function loadQuestionCounts(lessons: { id: string | number }[]) {
    const pending = lessons.filter((lesson) =>
      !Object.prototype.hasOwnProperty.call(questionCountsRef.current, String(lesson.id)) ||
      questionCountsRef.current[String(lesson.id)] === null,
    );
    if (pending.length > 0) setQuestionCountError(null);
    let firstError: string | null = null;
    for (let index = 0; index < pending.length; index += 4) {
      const batch = pending.slice(index, index + 4);
      const results = await Promise.allSettled(batch.map(async (lesson) => {
        const response = await api.get(`/api/learning/lessons/${lesson.id}/questions`);
        return [String(lesson.id), (response.data.data.questions || []).length] as const;
      }));
      for (let resultIndex = 0; resultIndex < results.length; resultIndex += 1) {
        const result = results[resultIndex];
        const lessonId = String(batch[resultIndex].id);
        if (result.status === 'fulfilled') {
          questionCountsRef.current[lessonId] = result.value[1];
        } else {
          questionCountsRef.current[lessonId] = null;
          firstError ||= getErrorMessage(result.reason);
        }
      }
      setQuestionCounts({ ...questionCountsRef.current });
    }
    if (firstError) setQuestionCountError(firstError);
  }

  const loadCourse = useCallback(async (courseId: string) => {
    setCourseError(null);
    try {
      const [courseResponse, progressResponse] = await Promise.all([
        api.get(`/api/courses/${courseId}`),
        api.get(`/api/progress/me/courses/${courseId}`),
      ]);
      const courseDetail = courseResponse.data.data;
      const courseProgress = progressResponse.data.data as CourseProgress;
      const courseLessons = (courseDetail.units || []).flatMap((unit: { lessons?: { id: string | number }[] }) => unit.lessons || []);
      void loadQuestionCounts(courseLessons);
      const detailsByUnit = new Map<string, { title: string; lessons: Map<string, string> }>(
        (courseDetail.units || []).map((unit: { id: string | number; title: string; lessons?: { id: string | number; title: string }[] }) => [
          String(unit.id),
          {
            title: unit.title,
            lessons: new Map((unit.lessons || []).map((lesson) => [String(lesson.id), lesson.title])),
          },
        ]),
      );
      setProgress({
        ...courseProgress,
        units: courseProgress.units.map((unit) => {
          const details = detailsByUnit.get(String(unit.id));
          return {
            ...unit,
            title: details?.title || unit.title,
            lessons: unit.lessons.map((lesson) => ({
              ...lesson,
              title: details?.lessons.get(String(lesson.id)) || lesson.title,
            })),
          };
        }),
      });
    } catch (requestError) {
      setCourseError(getErrorMessage(requestError));
      setProgress(null);
    }
  }, []);

  const loadHome = useCallback(async (isPullRefresh = false) => {
    if (isPullRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [courseResponse, statsResponse] = await Promise.all([
        api.get('/api/courses'),
        api.get('/api/progress/me'),
      ]);
      const courseList = courseResponse.data.data as Course[];
      const currentStats = statsResponse.data.data as ProgressStats;
      setCourses(courseList);
      setStats(currentStats);
      void loadActivitySummary();

      const requestedId = selectedCourseRef.current;
      const selected = courseList.find((item) => String(item.id) === requestedId) || courseList[0];
      const nextId = selected ? String(selected.id) : null;
      selectedCourseRef.current = nextId;
      setSelectedCourseId(nextId);
      if (nextId) await loadCourse(nextId);
      else setProgress(null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadActivitySummary, loadCourse]);

  const saveDailyGoal = useCallback(async (goal: number) => {
    setSavingGoal(true);
    setGoalSaveError(null);
    try {
      await api.put('/api/progress/me/goal', { daily_goal_xp: goal });
      setDailyProgress((current) => current && ({
        ...current,
        goal,
        percent: Math.min(100, Math.round((current.xp_today / goal) * 100)),
        completed: current.xp_today >= goal,
      }));
    } catch (requestError) {
      setGoalSaveError(getErrorMessage(requestError));
    } finally {
      setSavingGoal(false);
    }
  }, []);

  const todayKey = getLocalDateKey();
  useEffect(() => {
    if (!dailyProgress) return;
    if (!dailyProgress.completed) {
      setCelebrating(false);
      return;
    }
    if (celebrationCheckedDate.current === todayKey) return;
    celebrationCheckedDate.current = todayKey;
    let active = true;
    getCelebratedDate()
      .then((savedDate) => {
        if (!active || savedDate === todayKey) return;
        setCelebrating(true);
        return saveCelebratedDate(todayKey);
      })
      .catch((storageError: unknown) => {
        console.warn('Unable to persist daily goal celebration:', storageError);
        if (active) setCelebrating(true);
      });
    return () => { active = false; };
  }, [dailyProgress, todayKey]);

  useFocusEffect(useCallback(() => {
    void loadHome();
  }, [loadHome]));

  function chooseCourse(courseId: string) {
    selectedCourseRef.current = courseId;
    setSelectedCourseId(courseId);
    void loadCourse(courseId);
  }

  function startLesson(lessonId: string | number, lessonTitle: string) {
    if ((stats?.hearts ?? 0) <= 0) {
      navigation.navigate('Hearts');
      return;
    }
    if (!selectedCourseId) return;
    navigation.navigate('Lesson', {
      courseId: selectedCourseId,
      lessonId: String(lessonId),
      lessonTitle,
    });
  }

  function startReview() {
    navigation.navigate('Lesson', {
      courseId: 'review',
      lessonId: 'review',
      lessonTitle: 'Ôn tập câu sai',
      isReview: true,
    });
  }

  if (loading && !stats) {
    return <Screen><LoadingView message="Đang mở lộ trình học…" /></Screen>;
  }

  if (error && !stats) {
    return <Screen><LoadingView error={error} onRetry={() => loadHome()} /></Screen>;
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadHome(true)} tintColor={colors.green} />}
      >
        <View style={styles.topBar}>
          <View style={styles.stats}>
            <StatPill icon="zap" value={stats?.streak ?? 0} color={colors.orange} />
            <StatPill icon="star" value={stats?.xp ?? 0} color={colors.yellow} />
            <StatPill icon="heart" value={stats?.hearts ?? 0} color={colors.red} onPress={() => navigation.navigate('Hearts')} />
            <StatPill icon="hexagon" value={stats?.gems ?? 0} color={colors.blue} onPress={() => navigation.navigate('Shop')} />
          </View>
        </View>

        <View style={styles.welcome}>
          <View style={styles.welcomeText}>
            <Text style={styles.eyebrow}>MỖI NGÀY MỘT CHÚT</Text>
            <Text style={styles.heading}>{greeting}{user?.display_name ? `, ${user.display_name}` : ''}!</Text>
            <Text style={styles.subheading}>Hành trình nhỏ, tiến bộ lớn.</Text>
          </View>
          <Mascot mood="default" size={76} />
        </View>

        <View style={styles.quickCards}>
          <DailyGoalCard
            compact
            progress={dailyProgress}
            loading={dailyLoading}
            error={dailyError}
            goalError={goalSaveError}
            saving={savingGoal}
            celebrating={celebrating}
            onRetry={() => { void loadActivitySummary(); }}
            onSelectGoal={(goal) => { void saveDailyGoal(goal); }}
            onDismissCelebration={() => setCelebrating(false)}
          />
          <Pressable
            style={styles.quickCardPressable}
            disabled={reviewLoading || reviewCount === 0 || reviewCount === null}
            onPress={() => { if (!reviewError) startReview(); }}
          >
            <Panel style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewTitleRow}>
                  <Feather name="rotate-ccw" size={18} color={colors.blue} />
                  <Text style={styles.reviewTitle}>Ôn tập</Text>
                </View>
                {reviewCount !== null && <View style={styles.reviewBadge}><Text style={styles.reviewBadgeText}>{reviewCount}</Text></View>}
              </View>
              {reviewLoading
                ? <ActivityIndicator color={colors.green} style={styles.reviewLoading} />
                : reviewError
                  ? <View style={styles.reviewMessageRow}>
                      <Text style={styles.reviewError}>{reviewError}</Text>
                      <Pressable onPress={() => { void loadActivitySummary(); }}><Text style={styles.retry}>Thử lại</Text></Pressable>
                    </View>
                  : reviewCount === 0
                    ? <View style={styles.reviewEmpty}>
                        <Mascot mood="happy" size={34} />
                        <Text style={styles.reviewEmptyText}>Không còn câu sai</Text>
                      </View>
                    : <View style={styles.reviewMessageRow}>
                        <Text style={styles.reviewDescription}>{reviewCount} câu cần ôn</Text>
                        <Feather name="arrow-right-circle" size={21} color={colors.greenDark} />
                      </View>}
            </Panel>
          </Pressable>
        </View>

        {courses.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.coursePicker}>
            {courses.map((course) => {
              const selected = String(course.id) === selectedCourseId;
              return (
                <Pressable key={String(course.id)} onPress={() => chooseCourse(String(course.id))} style={[styles.courseChip, selected && styles.selectedCourseChip]}>
                  <Text style={[styles.courseChipText, selected && styles.selectedCourseText]}>{course.title}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.courseHeading}>
          <View style={styles.courseHeadingText}>
            <Text style={styles.eyebrow}>LỘ TRÌNH CỦA BẠN</Text>
            <Text style={styles.courseTitle}>{progress?.course.title || courses[0]?.title || 'Chưa có khóa học'}</Text>
          </View>
          {!!progress && <Text style={styles.progressLabel}>{progress.progress.progress_percent}%</Text>}
        </View>
        {!!progress && (
          <View style={styles.courseProgressTrack}>
            <Animated.View layout={LinearTransition.duration(360)} style={[styles.courseProgressFill, { width: `${progress.progress.progress_percent}%` }]} />
          </View>
        )}
        {!!questionCountError && <Text style={styles.questionCountError}>Không tải được một số thông tin bài học: {questionCountError}</Text>}
        {courseError
          ? <View style={styles.errorCard}><Feather name="cloud-off" size={18} color={colors.red} /><Text style={styles.errorText}>{courseError}</Text><Pressable onPress={() => selectedCourseId && loadCourse(selectedCourseId)}><Text style={styles.retry}>Thử lại</Text></Pressable></View>
          : courses.length === 0
            ? <View style={styles.emptyCard}><Mascot mood="default" size={92} /><Text style={styles.emptyTitle}>Chưa có khóa học</Text><Text style={styles.emptyText}>Các khóa học mới sẽ xuất hiện tại đây.</Text></View>
            : progress
              ? <LessonPath units={progress.units} questionCounts={questionCounts} onPressLesson={(lesson) => startLesson(lesson.id, lesson.title)} />
              : <LoadingView message="Đang tải bài học…" />}
      </ScrollView>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 25 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 16 },
  stats: { width: '100%', flexDirection: 'row', gap: 6 },
  welcome: { minHeight: 128, marginBottom: 16, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, overflow: 'hidden', borderRadius: 20, backgroundColor: colors.greenPale },
  welcomeText: { flex: 1, maxWidth: '68%' },
  eyebrow: { color: colors.greenDark, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  heading: { marginTop: 7, color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900', lineHeight: 27 },
  subheading: { marginTop: 6, color: colors.muted, fontSize: typography.secondary },
  quickCards: { flexDirection: 'row', alignItems: 'stretch', gap: 12, marginBottom: 18 },
  quickCardPressable: { flex: 1, minWidth: 0 },
  coursePicker: { gap: 8, paddingBottom: 16 },
  courseChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 17, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  selectedCourseChip: { backgroundColor: colors.ink, borderColor: colors.ink },
  courseChipText: { color: colors.muted, fontSize: 14, fontWeight: '800' },
  selectedCourseText: { color: colors.white },
  courseHeading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 9 },
  courseHeadingText: { flex: 1 },
  courseTitle: { marginTop: 6, color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900' },
  progressLabel: { color: colors.greenDark, fontWeight: '900', fontSize: 16 },
  courseProgressTrack: { height: 8, marginBottom: 15, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.line },
  courseProgressFill: { height: '100%', borderRadius: 5, backgroundColor: colors.green },
  reviewCard: { flex: 1, minHeight: 155, padding: 12, justifyContent: 'space-between' },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reviewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewTitle: { color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900' },
  reviewBadge: { minWidth: 28, height: 28, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.bluePale },
  reviewBadgeText: { color: colors.blue, fontSize: 15, fontWeight: '900' },
  reviewLoading: { marginVertical: 12 },
  reviewMessageRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 7 },
  reviewDescription: { flex: 1, color: colors.muted, fontSize: 16, fontWeight: '700' },
  reviewError: { flex: 1, color: colors.red, fontSize: 14 },
  reviewEmpty: { flex: 1, flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-end', gap: 5 },
  reviewEmptyText: { flex: 1, color: colors.greenDark, fontSize: 14, fontWeight: '800' },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 13, borderRadius: 20, backgroundColor: colors.redPale },
  errorText: { flex: 1, color: colors.red, fontSize: 14 },
  retry: { color: colors.greenDark, fontWeight: '900', fontSize: 14 },
  emptyCard: { alignItems: 'center', padding: 28, borderRadius: 20, backgroundColor: colors.white },
  emptyTitle: { marginTop: 9, color: colors.ink, fontSize: 20, fontWeight: '900' },
  emptyText: { marginTop: 5, color: colors.muted, fontSize: 14, textAlign: 'center' },
  questionCountError: { marginBottom: 10, color: colors.red, fontSize: 14 },
}));
