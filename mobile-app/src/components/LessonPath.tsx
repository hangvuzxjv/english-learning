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

export function LessonPath({ units, onPressLesson }: Props) {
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
            const nodeColor = completed ? colors.green : current ? colors.blue : colors.locked;
            return (
              <Animated.View key={String(lesson.id)} entering={FadeInDown.delay(unitIndex * 100 + lessonIndex * 55).duration(300)} style={styles.lessonRow}>
                <View style={styles.nodeColumn}>
                  {lessonIndex > 0 && <View style={[styles.connector, { backgroundColor: completed ? colors.green : colors.line }]} />}
                  <View style={[styles.node, { backgroundColor: completed ? colors.green : colors.white, borderColor: nodeColor }, current && styles.currentNode]}>
                    <Feather
                      name={completed ? 'check' : current ? 'play' : 'lock'}
                      size={17}
                      color={completed || current ? colors.white : colors.locked}
                    />
                  </View>
                  {lessonIndex < unit.lessons.length - 1 && <View style={[styles.connector, { backgroundColor: lesson.is_completed ? colors.green : colors.line }]} />}
                </View>
                <BreathingCard active={current}>
                  <Pressable
                    accessibilityRole="button"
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
                    <View style={styles.lessonCopy}>
                      <Text style={[styles.lessonTitle, !unlocked && styles.lockedText]}>{lesson.title}</Text>
                      <Text style={styles.lessonSubtitle}>
                        {completed ? `Đã hoàn thành · ${lesson.score ?? 0}%` : current ? 'Chạm để bắt đầu học' : 'Hoàn thành bài trước để mở khóa'}
                      </Text>
                    </View>
                    <View style={[styles.actionCircle, { backgroundColor: completed ? colors.greenPale : current ? colors.bluePale : colors.soft }]}>
                      <Feather name={completed ? 'check' : current ? 'arrow-right' : 'lock'} size={17} color={nodeColor} />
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
  container: { gap: 24, paddingBottom: 14 },
  unit: { padding: 16, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  unitHeader: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingBottom: 14, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  unitNumber: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenPale },
  unitNumberText: { color: colors.greenDark, fontWeight: '900', fontSize: 14 },
  unitInfo: { flex: 1 },
  unitTitle: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  unitMeta: { color: colors.muted, fontSize: 11, marginTop: 3 },
  progressTrack: { width: 55, height: 7, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.soft },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: colors.green },
  lessonRow: { minHeight: 76, flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  nodeColumn: { width: 28, alignItems: 'center' },
  connector: { width: 3, minHeight: 17, flex: 1, borderRadius: 3 },
  node: { width: 29, height: 29, marginVertical: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 15, borderWidth: 2 },
  currentNode: { borderWidth: 0, shadowColor: colors.blue, shadowOpacity: 0.27, shadowRadius: 8, elevation: 3 },
  lessonCard: { flex: 1, minHeight: 62, marginVertical: 5, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white },
  completedCard: { borderColor: '#D5EFC1' },
  openCard: { borderColor: colors.blue, backgroundColor: colors.bluePale },
  lockedCard: { backgroundColor: colors.soft },
  pressedCard: { opacity: 0.75, transform: [{ scale: 0.985 }] },
  lessonCopy: { flex: 1 },
  lessonTitle: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  lockedText: { color: colors.locked },
  lessonSubtitle: { color: colors.muted, fontSize: 10, marginTop: 4 },
  actionCircle: { width: 31, height: 31, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingVertical: 38 },
  emptyTitle: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  emptyText: { color: colors.muted, fontSize: 12, marginTop: 6, textAlign: 'center' },
}));
