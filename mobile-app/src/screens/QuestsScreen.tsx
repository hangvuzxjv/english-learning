import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Text } from '../components/AppText';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Mascot } from '../components/Mascot';
import { Panel } from '../components/Panel';
import { RewardChest } from '../components/RewardChest';
import { Screen } from '../components/Screen';
import { api, getErrorMessage } from '../services/api';
import { AppTabParamList } from '../navigation/types';
import { typography, useTheme, useThemedStyles } from '../theme';
import { Quest, QuestList, QuestPeriod, QuestReward } from '../types/api';

type QuestsNavigation = BottomTabNavigationProp<AppTabParamList, 'Quests'>;

const periodLabels: Record<QuestPeriod, string> = { weekly: 'Tuần này', monthly: 'Tháng này' };
const chestNames = { bronze: 'Đồng', silver: 'Bạc', gold: 'Vàng' } as const;
const rewardNames: Record<QuestReward['type'], string> = {
  gems: 'kim cương',
  xp: 'XP',
  hearts: 'trái tim',
  streak_freeze: 'băng bảo vệ streak',
};

function formatTime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return `${days ? `${days} ngày ` : ''}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

function ProgressTrack({ progress, target }: { progress: number; target: number }) {
  const styles = useStyles();
  const percent = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({ width: `${percent.value}%` }));
  useEffect(() => {
    percent.value = withTiming(Math.min(100, Math.round((progress / target) * 100)), { duration: 650 });
  }, [percent, progress, target]);
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.trackFill, animatedStyle]} />
    </View>
  );
}

function QuestCard({ quest, onClaim, busy }: { quest: Quest; onClaim: () => void; busy: boolean }) {
  const { colors } = useTheme();
  const localStyles = useStyles();
  const rotation = useSharedValue(0);
  const chestStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }, { scale: busy ? 1.05 : 1 }] }));
  useEffect(() => {
    if (busy) {
      rotation.value = withSequence(
        withTiming(-9, { duration: 70 }),
        withTiming(9, { duration: 70 }),
        withTiming(-6, { duration: 70 }),
        withTiming(6, { duration: 70 }),
        withTiming(0, { duration: 100 }),
      );
    }
  }, [busy, rotation]);
  const complete = quest.status !== 'in_progress';
  const chestTint = quest.chest === 'bronze' ? '#9B5B2B' : quest.chest === 'silver' ? '#657681' : '#A87300';
  const chestBackground = quest.chest === 'bronze' ? '#F5E7DA' : quest.chest === 'silver' ? '#E6ECEF' : '#FFF0BA';
  return (
    <Panel style={localStyles.questCard}>
      <View style={localStyles.questMain}>
        <View style={localStyles.questCopy}>
          <View style={localStyles.questTitleLine}>
            <Text style={localStyles.questTitle}>{quest.title}</Text>
            <View style={[localStyles.chestBadge, { backgroundColor: chestBackground }]}><Text style={[localStyles.chestBadgeText, { color: chestTint }]}>{chestNames[quest.chest]}</Text></View>
          </View>
          <Text style={localStyles.questDescription}>{quest.description}</Text>
        </View>
        <Animated.View style={chestStyle}>
          <RewardChest chest={quest.chest} opened={quest.status === 'claimed' || busy} size={57} />
        </Animated.View>
      </View>
      <View style={localStyles.progressTextRow}>
        <Text style={localStyles.progressCount}>{Math.min(quest.progress, quest.target)} / {quest.target}</Text>
        <Text style={[localStyles.progressState, complete && localStyles.completedState]}>
          {quest.status === 'claimed' ? 'Đã nhận' : quest.status === 'completed' ? 'Hoàn thành' : 'Đang làm'}
        </Text>
      </View>
      <ProgressTrack progress={quest.progress} target={quest.target} />
      {quest.status === 'completed' && (
        <>
          <Text style={localStyles.rewardHint}>Rương {chestNames[quest.chest]} · phần thưởng ngẫu nhiên</Text>
          <Pressable accessibilityRole="button" onPress={onClaim} disabled={busy} style={localStyles.claimButton}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <><Feather name="gift" size={19} color="#FFFFFF" /><Text style={localStyles.claimText}>Nhận thưởng</Text></>}
          </Pressable>
        </>
      )}
    </Panel>
  );
}

export default function QuestsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<QuestsNavigation>();
  const [period, setPeriod] = useState<QuestPeriod>('weekly');
  const [data, setData] = useState<QuestList | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [reward, setReward] = useState<QuestReward | null>(null);

  const loadQuests = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const current = await api.get('/api/progress/me/quests', { params: { period } });
      const questData = current.data.data as QuestList;
      setData(questData);
      setSecondsRemaining(questData.seconds_remaining);
      const otherPeriod: QuestPeriod = period === 'weekly' ? 'monthly' : 'weekly';
      const other = await api.get('/api/progress/me/quests', { params: { period: otherPeriod } });
      const allPeriods = [questData, other.data.data as QuestList];
      const hasChest = allPeriods.some((item) =>
        item.quests.some((quest) => quest.status === 'completed') ||
        item.bonus_chest.status === 'completed',
      );
      navigation.setOptions({
        tabBarBadge: hasChest ? ' ' : undefined,
        tabBarBadgeStyle: { backgroundColor: colors.red, minWidth: hasChest ? 9 : undefined, height: hasChest ? 9 : undefined },
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [colors.red, navigation, period]);

  useFocusEffect(useCallback(() => {
    void loadQuests();
  }, [loadQuests]));

  useEffect(() => {
    if (secondsRemaining <= 0) return undefined;
    const timer = setInterval(() => setSecondsRemaining((current) => Math.max(0, current - 1)), 1000);
    return () => clearInterval(timer);
  }, [secondsRemaining > 0]);

  const hasUnclaimed = useMemo(() =>
    Boolean(data?.quests.some((quest) => quest.status === 'completed') || data?.bonus_chest.status === 'completed'),
  [data]);
  const periodCompletedCount = data?.quests.filter((quest) => quest.status !== 'in_progress').length ?? 0;

  async function claimQuest(quest: Quest) {
    setOpeningId(String(quest.id));
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch((hapticError: unknown) => console.warn('Quest chest haptic failed:', hapticError));
    try {
      const response = await api.post(
        `/api/progress/me/quests/${quest.id}/claim`,
        null,
        { params: { period, period_key: data?.period_key } },
      );
      setReward(response.data.data.reward as QuestReward);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch((hapticError: unknown) => console.warn('Quest reward haptic failed:', hapticError));
      await loadQuests(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setOpeningId(null);
    }
  }

  async function claimBonus() {
    setOpeningId('bonus');
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch((hapticError: unknown) => console.warn('Bonus chest haptic failed:', hapticError));
    try {
      const response = await api.post('/api/progress/me/quests/bonus/claim', { period });
      setReward(response.data.data.reward as QuestReward);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch((hapticError: unknown) => console.warn('Bonus chest haptic failed:', hapticError));
      await loadQuests(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void loadQuests(true); }} tintColor={colors.green} />}
      >
        <Text style={styles.eyebrow}>CHĂM CHỈ MỖI NGÀY</Text>
        <View style={styles.headingRow}>
          <Text style={styles.title}>Nhiệm vụ</Text>
          <View style={styles.timerPill}><Feather name="clock" size={14} color={colors.orange} /><Text style={styles.timerText}>{formatTime(secondsRemaining)}</Text></View>
        </View>
        <View style={styles.periodSwitch}>
          {(['weekly', 'monthly'] as const).map((value) => (
            <Pressable
              key={value}
              onPress={() => setPeriod(value)}
              style={[styles.periodButton, period === value && styles.periodButtonSelected]}
            >
              <Text style={[styles.periodButtonText, period === value && styles.periodButtonTextSelected]}>{periodLabels[value]}</Text>
            </Pressable>
          ))}
        </View>
        {data && (
          <Panel style={styles.periodProgressCard}>
            <View style={styles.periodProgressHeader}>
              <RewardChest chest="gold" opened={data.bonus_chest.status === 'claimed'} size={52} />
              <View style={styles.periodProgressCopy}>
                <Text style={styles.periodProgressTitle}>Tiến độ rương cả kỳ</Text>
                <Text style={styles.periodProgressSubtitle}>
                  {periodCompletedCount}/{data.quests.length} nhiệm vụ hoàn thành
                </Text>
              </View>
              <Text style={styles.periodProgressCount}>{periodCompletedCount}/{data.quests.length}</Text>
            </View>
            <ProgressTrack progress={periodCompletedCount} target={Math.max(1, data.quests.length)} />
            <Text style={styles.periodProgressHint}>
              {data.bonus_chest.eligible ? 'Rương vàng đã sẵn sàng!' : 'Hoàn thành mọi nhiệm vụ để mở rương vàng.'}
            </Text>
          </Panel>
        )}
        {error && <View style={styles.errorBanner}><Feather name="alert-circle" size={17} color={colors.red} /><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { void loadQuests(); }}><Text style={styles.retry}>Thử lại</Text></Pressable></View>}
        {loading && !data
          ? <View style={styles.skeletonList}>{[1, 2, 3].map((key) => <View key={key} style={styles.skeletonCard} />)}</View>
          : data?.quests.map((quest) => (
            <QuestCard
              key={String(quest.id)}
              quest={quest}
              busy={openingId === String(quest.id)}
              onClaim={() => { void claimQuest(quest); }}
            />
          ))}
        {!!data && (
          <Panel style={styles.bonusCard}>
            <View style={styles.bonusTop}>
              <RewardChest chest="gold" opened={data.bonus_chest.status === 'claimed' || openingId === 'bonus'} size={78} />
              <View style={styles.bonusCopy}>
                <Text style={styles.bonusTitle}>Rương thưởng cả kỳ</Text>
                <Text style={styles.bonusDescription}>Hoàn thành tất cả nhiệm vụ {period === 'weekly' ? 'tuần' : 'tháng'} để mở rương vàng đặc biệt.</Text>
              </View>
            </View>
            <View style={styles.bonusBottom}>
              <Text style={styles.bonusStatus}>
                {data.bonus_chest.status === 'claimed' ? 'Đã nhận thưởng' : data.bonus_chest.eligible ? 'Đã mở khóa!' : 'Còn nhiệm vụ cần hoàn thành'}
              </Text>
              {data.bonus_chest.eligible && data.bonus_chest.status !== 'claimed' && (
                <Pressable onPress={() => { void claimBonus(); }} disabled={openingId === 'bonus'} style={styles.bonusButton}>
                  {openingId === 'bonus' ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.claimText}>Mở rương vàng</Text>}
                </Pressable>
              )}
            </View>
          </Panel>
        )}
        {!loading && data?.quests.length === 0 && (
          <Panel style={styles.emptyState}><Mascot mood="default" size={82} /><Text style={styles.emptyText}>Chưa có nhiệm vụ trong kỳ này.</Text></Panel>
        )}
        {hasUnclaimed && <Text style={styles.hint}>Hoàn thành nhiệm vụ để mở rương và nhận quà nhé!</Text>}
      </ScrollView>

      <Modal visible={reward !== null} transparent animationType="fade" onRequestClose={() => setReward(null)}>
        <View style={styles.modalBackdrop}>
          <Panel style={styles.rewardCard}>
            <ConfettiBurst />
            <Mascot mood="happy" size={104} />
            <Text style={styles.rewardEyebrow}>RƯƠNG ĐÃ MỞ!</Text>
            <AnimatedNumber value={reward?.amount ?? 0} initialValue={0} prefix="+" style={styles.rewardAmount} />
            <Text style={styles.rewardName}>{reward ? rewardNames[reward.type] : ''}</Text>
            <Pressable onPress={() => setReward(null)} style={styles.rewardButton}><Text style={styles.rewardButtonText}>Tuyệt vời!</Text></Pressable>
          </Panel>
        </View>
      </Modal>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 30, gap: 16 },
  eyebrow: { color: colors.purple, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  title: { color: colors.ink, fontSize: typography.pageTitle, fontWeight: '900' },
  timerPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 11, borderRadius: 16, backgroundColor: colors.soft },
  timerText: { color: colors.ink, fontSize: 14, fontWeight: '900', fontVariant: ['tabular-nums'] },
  periodSwitch: { flexDirection: 'row', gap: 8, padding: 4, borderRadius: 16, backgroundColor: colors.soft },
  periodButton: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 14 },
  periodButtonSelected: { backgroundColor: colors.white, shadowColor: '#000000', shadowOpacity: 0.06, shadowRadius: 5, elevation: 1 },
  periodButtonText: { color: colors.muted, fontSize: 15, fontWeight: '800' },
  periodButtonTextSelected: { color: colors.greenDark },
  periodProgressCard: { padding: 14, gap: 10, borderColor: '#E5B842', backgroundColor: colors.yellow + '15' },
  periodProgressHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  periodProgressCopy: { flex: 1, minWidth: 0 },
  periodProgressTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  periodProgressSubtitle: { marginTop: 3, color: colors.muted, fontSize: 14 },
  periodProgressCount: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  periodProgressHint: { color: colors.muted, fontSize: 14 },
  track: { height: 10, overflow: 'hidden', borderRadius: 8, backgroundColor: colors.soft },
  trackFill: { height: '100%', borderRadius: 8, backgroundColor: colors.green },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 13, borderRadius: 16, backgroundColor: colors.redPale },
  errorText: { flex: 1, color: colors.red, fontSize: 14 },
  retry: { color: colors.greenDark, fontSize: 14, fontWeight: '900' },
  skeletonList: { gap: 12 },
  skeletonCard: { height: 143, borderRadius: 20, backgroundColor: colors.soft },
  questCard: { padding: 15, gap: 10 },
  questMain: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  questCopy: { flex: 1 },
  questTitleLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  questTitle: { flexShrink: 1, color: colors.ink, fontSize: 20, fontWeight: '900' },
  chestBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10 },
  chestBadgeText: { fontSize: 14, fontWeight: '900' },
  questDescription: { marginTop: 5, color: colors.muted, fontSize: 14, lineHeight: 20 },
  progressTextRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressCount: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  progressState: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  completedState: { color: colors.greenDark },
  rewardHint: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  claimButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 2, borderRadius: 16, borderBottomWidth: 4, borderBottomColor: '#46A302', backgroundColor: colors.green },
  claimText: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  bonusCard: { padding: 15, borderColor: '#E5B842', backgroundColor: colors.yellow + '15' },
  bonusTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bonusCopy: { flex: 1 },
  bonusTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  bonusDescription: { marginTop: 5, color: colors.muted, fontSize: 14, lineHeight: 20 },
  bonusBottom: { marginTop: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bonusStatus: { flex: 1, color: colors.muted, fontSize: 14, fontWeight: '800' },
  bonusButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13, borderRadius: 16, borderBottomWidth: 3, borderBottomColor: '#B88400', backgroundColor: colors.yellow },
  emptyState: { alignItems: 'center', padding: 22 },
  emptyText: { marginTop: 8, color: colors.muted, fontSize: 16, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: colors.overlay },
  rewardCard: { width: '100%', maxWidth: 360, alignItems: 'center', overflow: 'hidden', padding: 24 },
  rewardEyebrow: { marginTop: 4, color: colors.greenDark, fontSize: 14, fontWeight: '900', letterSpacing: 1.4 },
  rewardAmount: { marginTop: 4, color: colors.ink, fontSize: 38, fontWeight: '900' },
  rewardName: { marginTop: 1, color: colors.muted, fontSize: 16, fontWeight: '800' },
  rewardButton: { alignSelf: 'stretch', minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 16, borderBottomWidth: 3, borderBottomColor: '#46A302', backgroundColor: colors.green },
  rewardButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
}));
