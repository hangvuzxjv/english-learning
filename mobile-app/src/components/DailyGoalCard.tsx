import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppButton } from './AppButton';
import { Mascot } from './Mascot';
import { Panel } from './Panel';
import { Text } from './AppText';
import { DailyGoalProgress } from '../types/api';
import { useTheme, useThemedStyles } from '../theme';

type Props = {
  progress: DailyGoalProgress | null;
  loading: boolean;
  error: string | null;
  goalError: string | null;
  saving: boolean;
  celebrating: boolean;
  onRetry: () => void;
  onSelectGoal: (goal: number) => void;
  onDismissCelebration: () => void;
  compact?: boolean;
};

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const goals = [10, 20, 30, 50];

function GoalRing({ percent, size = 84 }: { percent: number; size?: number }) {
  const { colors } = useTheme();
  const themedStyles = useStyles();
  const progress = useSharedValue(0);
  const radius = size * 0.405;
  const circumference = 2 * Math.PI * radius;
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  useEffect(() => {
    progress.value = withTiming(Math.min(100, Math.max(0, percent)) / 100, { duration: 650 });
  }, [percent, progress]);

  return (
    <View style={[themedStyles.ringWrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={colors.line}
            strokeWidth={8}
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={colors.green}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            animatedProps={animatedProps}
          />
        </G>
      </Svg>
      <View style={themedStyles.ringLabel}>
        <Text style={themedStyles.ringPercent}>{Math.round(percent)}%</Text>
      </View>
    </View>
  );
}

export function DailyGoalCard({
  progress,
  loading,
  error,
  goalError,
  saving,
  celebrating,
  onRetry,
  onSelectGoal,
  onDismissCelebration,
  compact = false,
}: Props) {
  const { colors } = useTheme();
  const themedStyles = useStyles();
  const [modalVisible, setModalVisible] = useState(false);

  if (loading && !progress) {
    return (
      <Panel style={[themedStyles.loadingCard, compact && themedStyles.compactLoadingCard]}>
        <ActivityIndicator color={colors.green} />
        <Text style={themedStyles.loadingText}>Đang tải mục tiêu hôm nay…</Text>
      </Panel>
    );
  }

  if (!progress) {
    return (
      <Panel style={[themedStyles.loadingCard, compact && themedStyles.compactLoadingCard]}>
        <Text style={themedStyles.errorText}>{error || 'Chưa tải được mục tiêu hôm nay.'}</Text>
        <Pressable onPress={onRetry} style={themedStyles.retryButton}>
          <Text style={themedStyles.retryText}>Thử lại</Text>
        </Pressable>
      </Panel>
    );
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Mục tiêu hôm nay: ${progress.xp_today} trên ${progress.goal} XP`}
        onPress={() => setModalVisible(true)}
        style={compact && themedStyles.compactPressable}
      >
        <Panel style={[themedStyles.card, compact && themedStyles.compactCard]}>
          {compact ? (
            <>
              <View style={themedStyles.titleRow}>
                <Feather name="target" size={18} color={colors.greenDark} />
                <Text style={themedStyles.title}>Mục tiêu hôm nay</Text>
              </View>
              <View style={themedStyles.compactDetails}>
                <View style={themedStyles.copy}>
                  <Text style={themedStyles.compactXpText}>{progress.xp_today} / {progress.goal} XP</Text>
                  <Text style={themedStyles.compactHint}>
                    {progress.completed ? 'Đã đạt! Chạm để đổi.' : 'Chạm để đổi mục tiêu.'}
                  </Text>
                </View>
                <GoalRing percent={progress.percent} size={56} />
              </View>
              {!!error && <Text style={themedStyles.errorText}>{error}</Text>}
            </>
          ) : (
            <>
              <View style={themedStyles.copy}>
                <View style={themedStyles.titleRow}>
                  <Feather name="target" size={18} color={colors.greenDark} />
                  <Text style={themedStyles.title}>Mục tiêu hôm nay</Text>
                </View>
                <Text style={themedStyles.xpText}>
                  {progress.xp_today} <Text style={themedStyles.xpMuted}>/ {progress.goal} XP</Text>
                </Text>
                <Text style={themedStyles.hint}>
                  {progress.completed ? 'Hoàn thành mục tiêu! Chạm để đổi.' : 'Chạm để đổi mục tiêu XP.'}
                </Text>
                {!!error && <Text style={themedStyles.errorText}>{error}</Text>}
              </View>
              <GoalRing percent={progress.percent} />
            </>
          )}
        </Panel>
      </Pressable>

      {celebrating && (
        <Panel style={themedStyles.celebration}>
          <Mascot mood="happy" size={54} />
          <View style={themedStyles.celebrationCopy}>
            <Text style={themedStyles.celebrationTitle}>Tuyệt vời! Đã đạt mục tiêu hôm nay!</Text>
            <Text style={themedStyles.hint}>Bạn đã tích lũy {progress.xp_today} XP. Hẹn gặp lại ngày mai nhé!</Text>
          </View>
          <Pressable accessibilityLabel="Đóng lời chúc mừng" onPress={onDismissCelebration}>
            <Feather name="x" size={19} color={colors.muted} />
          </Pressable>
        </Panel>
      )}

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={themedStyles.backdrop}>
          <Panel style={themedStyles.goalModal}>
            <View style={themedStyles.modalHeader}>
              <View style={themedStyles.copy}>
                <Text style={themedStyles.modalTitle}>Chọn mục tiêu XP</Text>
                <Text style={themedStyles.hint}>Chọn mức phù hợp với bạn mỗi ngày.</Text>
              </View>
              <Pressable onPress={() => setModalVisible(false)} accessibilityLabel="Đóng">
                <Feather name="x" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <View style={themedStyles.goalOptions}>
              {goals.map((goal) => (
                <Pressable
                  key={goal}
                  disabled={saving}
                  onPress={() => {
                    void Haptics.selectionAsync().catch((hapticError: unknown) => {
                      console.warn('Unable to trigger goal selection haptic:', hapticError);
                    });
                    onSelectGoal(goal);
                  }}
                  style={[themedStyles.goalOption, goal === progress.goal && themedStyles.selectedGoal]}
                >
                  <Text style={[themedStyles.goalLabel, goal === progress.goal && themedStyles.selectedGoalLabel]}>
                    {goal} XP
                  </Text>
                </Pressable>
              ))}
            </View>
            {!!goalError && <Text style={themedStyles.errorText}>{goalError}</Text>}
            {saving && <ActivityIndicator color={colors.green} />}
            <AppButton variant="outline" onPress={() => setModalVisible(false)} disabled={saving}>Đóng</AppButton>
          </Panel>
        </View>
      </Modal>
    </>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  loadingCard: { minHeight: 105, marginBottom: 13, alignItems: 'center', justifyContent: 'center', gap: 8 },
  compactLoadingCard: { flex: 1, minHeight: 155, marginBottom: 0, padding: 12 },
  loadingText: { color: colors.muted, fontSize: 14 },
  errorText: { color: colors.red, fontSize: 14, lineHeight: 20 },
  retryButton: { padding: 6 },
  retryText: { color: colors.greenDark, fontSize: 14, fontWeight: '900' },
  card: { minHeight: 112, marginBottom: 13, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  compactPressable: { flex: 1, minWidth: 0 },
  compactCard: { flex: 1, minWidth: 0, minHeight: 160, marginBottom: 0, padding: 12, flexDirection: 'column', alignItems: 'stretch' },
  copy: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { flex: 1, color: colors.ink, fontSize: 20, fontWeight: '900' },
  xpText: { marginTop: 9, color: colors.ink, fontSize: 19, fontWeight: '900' },
  xpMuted: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  hint: { marginTop: 4, color: colors.muted, fontSize: 14, lineHeight: 19 },
  compactHint: { marginTop: 4, color: colors.muted, fontSize: 14, lineHeight: 18 },
  compactDetails: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  compactXpText: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  ringLabel: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ringPercent: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  celebration: { marginBottom: 13, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.greenPale },
  celebrationCopy: { flex: 1 },
  celebrationTitle: { color: colors.greenDark, fontSize: 20, fontWeight: '900' },
  backdrop: { flex: 1, padding: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
  goalModal: { width: '100%', maxWidth: 380, gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  modalTitle: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  goalOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goalOption: { width: '48%', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.soft },
  selectedGoal: { borderColor: colors.green, backgroundColor: colors.greenPale },
  goalLabel: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  selectedGoalLabel: { color: colors.greenDark },
}));
