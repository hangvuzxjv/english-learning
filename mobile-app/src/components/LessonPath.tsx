import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { Mascot } from './Mascot';
import { CourseUnitProgress, LessonProgress } from '../types/api';
import { useTheme, useThemedStyles } from '../theme';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { PropsWithChildren, useEffect } from 'react';

type Props = {
  units: CourseUnitProgress[];
  questionCounts?: Record<string, number | null>;
  onPressLesson: (lesson: LessonProgress) => void;
};

function BreathingCard({ active, children }: PropsWithChildren<{ active: boolean }>) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  useEffect(() => {
    scale.value = active
      ? withRepeat(withSequence(withTiming(1.015, { duration: 850 }), withTiming(1, { duration: 850 })), -1, false)
      : withTiming(1, { duration: 150 });
    return () => { scale.value = 1; };
  }, [active, scale]);

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}

export function LessonPath({ units, questionCounts = {}, onPressLesson }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  if (!units.length) {
    return (
      <View style={styles.empty}>
        <Mascot mood="default" size={104} />
        <Text style={styles.emptyTitle}>Bài học đang được chuẩn bị</Text>
        <Text style={styles.emptyText}>Quay lại sau để tiếp tục hành trình nhé!</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {units.map((unit, unitIndex) => (
        <Animated.View key={String(unit.id)} entering={FadeInDown.delay(unitIndex * 100).duration(360)} style={styles.unit}>
          <View style={styles.unitHeader}>
            <View style={styles.unitNumber}><Text style={styles.unitNumberText}>{unitIndex + 1}</Text></View>
            <View style={styles.unitInfo}>
              <Text style={styles.unitTitle}>{unit.title}</Text>
              <Text style={styles.unitMeta}>{unit.completed_lessons}/{unit.total_lessons} bài học</Text>
            </View>
            <View style={styles.progressTrack}>
              <Animated.View layout={LinearTransition.duration(350)} style={[styles.progressFill, { width: `${unit.progress_percent}%` }]} />
            </View>
          </View>
          {unit.lessons.map((lesson, lessonIndex) => {
            const completed = lesson.is_completed;
            const unlocked = lesson.is_unlocked;
            const current = unlocked && !completed;
            const nodeColor = completed ? colors.green : current ? colors.green : colors.locked;
            const questionCount = questionCounts[String(lesson.id)];
            return (
              <Animated.View key={String(lesson.id)} entering={FadeInDown.delay(unitIndex * 100 + lessonIndex * 55).duration(300)} style={styles.lessonRow}>
                <BreathingCard active={current}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${lessonIndex + 1}. ${lesson.title}, ${completed ? 'đã hoàn thành' : unlocked ? 'bắt đầu bài học' : 'đang khóa'}`}
                    disabled={!unlocked}
                    onPress={() => {
                      void Haptics.selectionAsync().catch((error: unknown) => console.warn('Unable to trigger lesson haptic feedback:', error));
                      onPressLesson(lesson);
                    }}
                    style={({ pressed }) => [
                      styles.lessonCard,
                      completed && styles.completedCard,
                      current && styles.openCard,
                      !unlocked && styles.lockedCard,
                      pressed && unlocked && styles.pressedCard,
                    ]}
                  >
                    <View style={[styles.lessonNumber, completed && styles.completedNumber, current && styles.currentNumber]}>
                      {completed
                        ? <Feather name="check" size={16} color={colors.white} />
                        : !unlocked
                          ? <Feather name="lock" size={14} color={colors.locked} />
                          : <Text style={[styles.lessonNumberText, current && styles.currentNumberText]}>{lessonIndex + 1}</Text>}
                    </View>
                    <View style={styles.lessonCopy}>
                      <Text style={[styles.lessonTitle, !unlocked && styles.lockedText]}>{lesson.title}</Text>
                      <View style={styles.lessonMeta}>
                        <Text style={styles.lessonSubtitle}>{questionCount === null || questionCount === undefined ? 'Câu hỏi —' : `${questionCount} câu`}</Text>
                        <Text style={styles.metaDot}>·</Text>
                        <Text style={styles.lessonSubtitle}>Tối đa 15 XP</Text>
                      </View>
                    </View>
                    <View style={styles.lessonAction}>
                      <Text style={[styles.lessonActionText, { color: nodeColor }]}>
                        {completed ? 'Xong' : !unlocked ? 'Đang khóa' : lesson.attempt_count > 0 ? 'Tiếp tục' : 'Bắt đầu'}
                      </Text>
                      {unlocked && !completed && <Feather name="arrow-right" size={16} color={nodeColor} />}
                    </View>
                  </Pressable>
                </BreathingCard>
              </Animated.View>
            );
          })}
        </Animated.View>
      ))}
    </View>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  container: { gap: 16, paddingBottom: 14 },
  unit: { padding: 14, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  unitHeader: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingBottom: 14, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  unitNumber: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenPale },
  unitNumberText: { color: colors.greenDark, fontWeight: '900', fontSize: 16 },
  unitInfo: { flex: 1 },
  unitTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  unitMeta: { color: colors.muted, fontSize: 14, marginTop: 3 },
  progressTrack: { width: 55, height: 7, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.soft },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: colors.green },
  lessonRow: { marginTop: 10 },
  lessonCard: { minHeight: 84, paddingHorizontal: 12, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 20, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white },
  completedCard: { borderColor: colors.greenPale },
  openCard: { borderColor: colors.green, backgroundColor: colors.greenPale },
  lockedCard: { opacity: 0.58, backgroundColor: colors.soft },
  pressedCard: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  lessonNumber: { width: 34, height: 34, flex: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.soft },
  completedNumber: { backgroundColor: colors.green },
  currentNumber: { backgroundColor: colors.green },
  lessonNumberText: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  currentNumberText: { color: colors.white },
  lessonCopy: { flex: 1, minWidth: 0, gap: 5 },
  lessonTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  lockedText: { color: colors.locked },
  lessonMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  lessonSubtitle: { color: colors.muted, fontSize: 14 },
  metaDot: { color: colors.muted, fontSize: 14 },
  lessonAction: { minWidth: 67, alignItems: 'flex-end', justifyContent: 'center', gap: 3 },
  lessonActionText: { fontSize: 14, fontWeight: '900' },
  empty: { alignItems: 'center', paddingVertical: 38 },
  emptyTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  emptyText: { color: colors.muted, fontSize: 14, marginTop: 6, textAlign: 'center' },
}));
