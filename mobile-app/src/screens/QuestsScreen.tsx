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
import { useTheme, useThemedStyles } from '../theme';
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
  return (
    <Panel style={localStyles.questCard}>
      <View style={localStyles.questMain}>
        <View style={localStyles.questCopy}>
          <View style={localStyles.questTitleLine}>
            <Text style={localStyles.questTitle}>{quest.title}</Text>
            <View style={localStyles.chestBadge}><Text style={localStyles.chestBadgeText}>{chestNames[quest.chest]}</Text></View>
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
        <Pressable onPress={onClaim} disabled={busy} style={localStyles.claimButton}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <><Feather name="gift" size={16} color="#FFFFFF" /><Text style={localStyles.claimText}>Nhận rương</Text></>}
        </Pressable>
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

const styles = StyleSheet.create({
  track: { height: 8, overflow: 'hidden', borderRadius: 5, backgroundColor: '#E8EEF0' },
  trackFill: { height: '100%', borderRadius: 5, backgroundColor: '#58CC02' },
});

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { paddingHorizontal: 19, paddingTop: 22, paddingBottom: 30, gap: 11 },
  eyebrow: { color: colors.purple, fontSize: 10, fontWeight: '900', letterSpacing: 1.1 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  title: { color: colors.ink, fontSize: 25, fontWeight: '900' },
  timerPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 15, backgroundColor: colors.soft },
  timerText: { color: colors.ink, fontSize: 11, fontWeight: '900', fontVariant: ['tabular-nums'] },
  periodSwitch: { flexDirection: 'row', gap: 8, marginBottom: 5, padding: 4, borderRadius: 15, backgroundColor: colors.soft },
  periodButton: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12 },
  periodButtonSelected: { backgroundColor: colors.white, shadowColor: '#000000', shadowOpacity: 0.06, shadowRadius: 5, elevation: 1 },
  periodButtonText: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  periodButtonTextSelected: { color: colors.greenDark },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 11, borderRadius: 13, backgroundColor: colors.redPale },
  errorText: { flex: 1, color: colors.red, fontSize: 10 },
  retry: { color: colors.greenDark, fontSize: 10, fontWeight: '900' },
  skeletonList: { gap: 11 },
  skeletonCard: { height: 143, borderRadius: 20, backgroundColor: colors.soft },
  questCard: { padding: 14, gap: 9 },
  questMain: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  questCopy: { flex: 1 },
  questTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  questTitle: { flexShrink: 1, color: colors.ink, fontSize: 14, fontWeight: '900' },
  chestBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 9, backgroundColor: colors.soft },
  chestBadgeText: { color: colors.muted, fontSize: 9, fontWeight: '800' },
  questDescription: { marginTop: 5, color: colors.muted, fontSize: 11, lineHeight: 16 },
  progressTextRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressCount: { color: colors.ink, fontSize: 11, fontWeight: '900' },
  progressState: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  completedState: { color: colors.greenDark },
  claimButton: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 2, borderRadius: 14, borderBottomWidth: 3, borderBottomColor: '#C97A13', backgroundColor: '#F4A328' },
  claimText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  bonusCard: { marginTop: 3, padding: 15, borderColor: '#E5B842', backgroundColor: colors.yellow + '15' },
  bonusTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bonusCopy: { flex: 1 },
  bonusTitle: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  bonusDescription: { marginTop: 5, color: colors.muted, fontSize: 10, lineHeight: 15 },
  bonusBottom: { marginTop: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bonusStatus: { flex: 1, color: colors.muted, fontSize: 10, fontWeight: '800' },
  bonusButton: { minHeight: 39, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13, borderRadius: 13, borderBottomWidth: 3, borderBottomColor: '#B88400', backgroundColor: colors.yellow },
  emptyState: { alignItems: 'center', padding: 22 },
  emptyText: { marginTop: 8, color: colors.muted, fontSize: 12, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 10, textAlign: 'center' },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: colors.overlay },
  rewardCard: { width: '100%', maxWidth: 360, alignItems: 'center', overflow: 'hidden', padding: 24 },
  rewardEyebrow: { marginTop: 4, color: colors.greenDark, fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  rewardAmount: { marginTop: 4, color: colors.ink, fontSize: 38, fontWeight: '900' },
  rewardName: { marginTop: 1, color: colors.muted, fontSize: 15, fontWeight: '800' },
  rewardButton: { alignSelf: 'stretch', marginTop: 20, alignItems: 'center', paddingVertical: 14, borderRadius: 15, borderBottomWidth: 3, borderBottomColor: '#46A302', backgroundColor: colors.green },
  rewardButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
}));
