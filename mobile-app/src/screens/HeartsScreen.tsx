import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { Feather } from '@expo/vector-icons';
import { AppButton } from '../components/AppButton';
import { LoadingView } from '../components/LoadingView';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { api, getErrorMessage } from '../services/api';
import { typography, useTheme, useThemedStyles } from '../theme';
import { ProgressStats } from '../types/api';
import { RootStackParamList } from '../navigation/types';
import { Mascot } from '../components/Mascot';
import { AnimatedNumber } from '../components/AnimatedNumber';

type Props = NativeStackScreenProps<RootStackParamList, 'Hearts'>;

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

export default function HeartsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exchanging, setExchanging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/api/progress/me');
      const next = data.data as ProgressStats;
      setStats(next);
      setSeconds(next.seconds_until_next_heart || 0);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadStats();
  }, [loadStats]));

  useEffect(() => {
    if (!stats || stats.hearts >= 5 || seconds <= 0) return undefined;
    const timer = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [stats, seconds]);

  useEffect(() => {
    if (stats && stats.hearts < 5 && seconds === 0 && !loading) {
      void loadStats(true);
    }
  }, [stats, seconds, loading, loadStats]);

  async function exchangeXp() {
    setExchanging(true);
    try {
      const { data } = await api.post('/api/progress/me/hearts/refill', { method: 'xp' });
      setStats(data.data.stats as ProgressStats);
      setSeconds(data.data.stats.seconds_until_next_heart || 0);
      Alert.alert('Đổi tim thành công', 'Bạn đã dùng 50 XP để hồi thêm 1 tim.');
    } catch (requestError) {
      Alert.alert('Chưa thể đổi tim', getErrorMessage(requestError));
      await loadStats(true);
    } finally {
      setExchanging(false);
    }
  }

  if (loading && !stats) {
    return <Screen><LoadingView message="Đang kiểm tra tim…" /></Screen>;
  }
  if (error && !stats) {
    return <Screen><LoadingView error={error} onRetry={() => loadStats()} /></Screen>;
  }

  const missingHearts = Math.max(0, 5 - (stats?.hearts || 0));
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadStats(true)} tintColor={colors.green} />}
      >
        <View style={styles.backRow}>
          <Text onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('MainTabs')} style={styles.backText}>‹  Quay lại</Text>
        </View>
        <View style={styles.hero}>
          <Mascot mood={stats?.hearts === 0 ? 'sad' : 'default'} size={106} />
          <Text style={styles.title}>{stats?.hearts === 0 ? 'Ôi, hết tim rồi!' : 'Hồi phục năng lượng'}</Text>
          <Text style={styles.subtitle}>Tim giúp bạn tiếp tục luyện tập và tiến bộ mỗi ngày.</Text>
        </View>

        <Panel style={styles.heartPanel}>
          <View style={styles.heartsRow}>
            {Array.from({ length: 5 }, (_, index) => (
              <Feather key={index} name="heart" size={34} color={index < (stats?.hearts || 0) ? colors.red : colors.line} />
            ))}
          </View>
          <View style={styles.heartCountRow}><AnimatedNumber value={stats?.hearts ?? 0} style={styles.heartCount} /><Text style={styles.heartMax}> / 5 tim</Text></View>
          {missingHearts > 0
            ? <Text style={styles.timerLabel}>Tim tiếp theo sau</Text>
            : <Text style={styles.timerLabel}>Bạn đã đầy tim, sẵn sàng học rồi!</Text>}
          {missingHearts > 0 && (seconds > 0
            ? <Text style={styles.timer}>{formatTime(seconds)}</Text>
            : <ActivityIndicator color={colors.red} style={styles.timerLoader} />)}
          {missingHearts > 0 && <Text style={styles.regenText}>Mỗi tim hồi phục sau 30 phút.</Text>}
        </Panel>

        <View style={styles.options}>
          <Panel style={styles.optionCard}>
            <View style={[styles.optionIcon, { backgroundColor: colors.redPale }]}><Feather name="clock" size={23} color={colors.red} /></View>
            <Text style={styles.optionTitle}>Chờ hồi tim</Text>
            <Text style={styles.optionText}>Tim sẽ tự hồi phục theo thời gian. Bạn có thể quay lại sau nhé.</Text>
            <AppButton variant="outline" onPress={() => loadStats(true)} disabled={missingHearts === 0}>Kiểm tra tim</AppButton>
          </Panel>
          <Panel style={styles.optionCard}>
            <View style={[styles.optionIcon, { backgroundColor: colors.soft }]}><Feather name="star" size={23} color={colors.yellow} /></View>
            <Text style={styles.optionTitle}>Đổi XP lấy tim</Text>
            <Text style={styles.optionText}>Dùng 50 XP để hồi ngay 1 tim. Bạn đang có {stats?.xp ?? 0} XP.</Text>
            <AppButton
              onPress={exchangeXp}
              loading={exchanging}
              disabled={missingHearts === 0 || (stats?.xp ?? 0) < 50}
            >
              Đổi 50 XP
            </AppButton>
          </Panel>
        </View>
      </ScrollView>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 25, gap: 16 },
  backRow: { minHeight: 52, justifyContent: 'center' },
  backText: { color: colors.muted, fontSize: 14, fontWeight: '800' },
  hero: { alignItems: 'center', paddingTop: 13, paddingBottom: 20 },
  title: { marginTop: 8, color: colors.ink, fontSize: typography.pageTitle, fontWeight: '900', textAlign: 'center' },
  subtitle: { maxWidth: 310, marginTop: 7, color: colors.muted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  heartPanel: { alignItems: 'center', paddingVertical: 22 },
  heartsRow: { flexDirection: 'row', gap: 8 },
  heartCountRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 12 },
  heartCount: { color: colors.ink, fontSize: 24, fontWeight: '900' },
  heartMax: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  timerLabel: { marginTop: 9, color: colors.muted, fontSize: 14, fontWeight: '700' },
  timer: { minHeight: 39, marginTop: 4, color: colors.red, fontSize: 27, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timerLoader: { height: 39, marginTop: 4 },
  regenText: { color: colors.muted, fontSize: 14 },
  options: { gap: 16 },
  optionCard: { alignItems: 'flex-start', padding: 16 },
  optionIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  optionTitle: { marginTop: 11, color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900' },
  optionText: { minHeight: 35, marginTop: 5, marginBottom: 13, color: colors.muted, fontSize: 16, lineHeight: 23 },
}));
