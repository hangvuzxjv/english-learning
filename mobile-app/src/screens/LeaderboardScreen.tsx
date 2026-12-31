import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import {
  Image, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { Feather } from '@expo/vector-icons';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../store/AuthContext';
import { typography, useTheme, useThemedStyles } from '../theme';
import { LeaderboardEntry } from '../types/api';
import { AppTabParamList } from '../navigation/types';
import { Mascot } from '../components/Mascot';
import Animated, { FadeInUp } from 'react-native-reanimated';

type Period = 'week' | 'all';

export default function LeaderboardScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { user } = useAuth();
  const navigation = useNavigation<BottomTabNavigationProp<AppTabParamList, 'Leaderboard'>>();
  const [period, setPeriod] = useState<Period>('week');
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [currentUser, setCurrentUser] = useState<{ id: string | number; xp: number; rank: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/api/progress/leaderboard', { params: { period } });
      setRows(data.data.top || []);
      setCurrentUser(data.data.current_user || null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period]);

  useFocusEffect(useCallback(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]));

  const title = period === 'week' ? 'Tuần này' : 'Tất cả';
  const podiumEntries = [
    { entry: rows[1], rank: 2, height: 142 },
    { entry: rows[0], rank: 1, height: 170 },
    { entry: rows[2], rank: 3, height: 130 },
  ].filter((item): item is { entry: LeaderboardEntry; rank: number; height: number } => Boolean(item.entry));

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadLeaderboard(true)} tintColor={colors.green} />}
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>CÙNG NHAU TIẾN BỘ</Text>
          <Text style={styles.title}>Bảng xếp hạng</Text>
          <Text style={styles.subtitle}>Tích lũy XP và cổ vũ bạn học nhé!</Text>
        </View>

        <View style={styles.tabs}>
          {(['week', 'all'] as const).map((value) => (
            <Text
              key={value}
              onPress={() => setPeriod(value)}
              style={[styles.tab, period === value && styles.activeTab]}
            >
              {value === 'week' ? 'Tuần' : 'Tất cả'}
            </Text>
          ))}
        </View>

        {!!error && (
          <Panel style={styles.errorPanel}>
            <Feather name="cloud-off" size={20} color={colors.red} />
            <Text style={styles.errorText}>{error}</Text>
            <Text onPress={() => loadLeaderboard()} style={styles.retry}>Thử lại</Text>
          </Panel>
        )}

        {!error && loading && <View style={styles.loading}><Text style={styles.subtitle}>Đang tải bảng xếp hạng…</Text></View>}

        {!loading && !error && rows.length === 0 && (
          <View style={styles.empty}>
            <Mascot mood="default" size={92} />
            <Text style={styles.emptyTitle}>Bắt đầu hành trình XP!</Text>
            <Text style={styles.subtitle}>Hoàn thành bài học để xuất hiện tại đây.</Text>
          </View>
        )}

        {!loading && !error && rows.length > 0 && (
          <>
            <View style={styles.podium}>
              {podiumEntries.map(({ entry, rank, height }, podiumIndex) => {
                const actualRank = entry.rank || rank;
                const isWinner = actualRank === 1;
                const entryName = user && String(entry.id) === String(user.id) && user.display_name
                  ? user.display_name
                  : entry.name;
                return (
                  <Animated.View key={String(entry.id)} entering={FadeInUp.delay(podiumIndex * 130).duration(430)} style={[styles.podiumItem, { height }]}>
                    {isWinner && <Feather name="award" size={21} color="#E6AD17" style={styles.crown} />}
                    <View style={[styles.podiumAvatar, isWinner && styles.winnerAvatar]}>
                      {entry.avatar
                        ? <Image source={{ uri: entry.avatar }} style={styles.avatarImage} />
                        : <Text style={styles.avatarLetter}>{(entryName || '?').charAt(0).toUpperCase()}</Text>}
                    </View>
                    <Text numberOfLines={1} style={styles.podiumName}>{entryName || 'Người học'}</Text>
                    <Text style={styles.podiumXp}>{Number(entry.xp).toLocaleString('vi-VN')} XP</Text>
                    <View style={[styles.podiumBase, isWinner && styles.winnerBase, { backgroundColor: actualRank === 2 ? '#E6EBF0' : actualRank === 3 ? '#F3D0B8' : undefined }]}>
                      <Text style={styles.podiumRank}>{actualRank}</Text>
                    </View>
                  </Animated.View>
                );
              })}
            </View>

            <Panel style={styles.listPanel}>
              <View style={styles.listTitleRow}>
                <Text style={styles.listTitle}>{title}</Text>
                <Text style={styles.listSubtitle}>Người học năng nổ</Text>
              </View>
              {rows.map((entry, index) => {
                const isCurrent = currentUser && String(entry.id) === String(currentUser.id);
                const entryName = isCurrent && user?.display_name ? user.display_name : entry.name;
                return (
                  <View key={String(entry.id)} style={[styles.row, isCurrent && styles.currentRow]}>
                    <Text style={[styles.rank, isCurrent && styles.currentText]}>{entry.rank || index + 1}</Text>
                    <View style={styles.avatar}>
                      {entry.avatar
                        ? <Image source={{ uri: entry.avatar }} style={styles.avatarImage} />
                        : <Text style={styles.avatarLetter}>{(entryName || '?').charAt(0).toUpperCase()}</Text>}
                    </View>
                    <View style={styles.person}>
                      <Text style={[styles.personName, isCurrent && styles.currentText]} numberOfLines={1}>
                        {entryName || 'Người học'}{isCurrent ? ' · Bạn' : ''}
                      </Text>
                      <Text style={styles.personSub}>{period === 'week' ? 'XP tuần này' : 'XP tích lũy'}</Text>
                    </View>
                    <Text style={[styles.xp, isCurrent && styles.currentText]}>{Number(entry.xp).toLocaleString('vi-VN')} XP</Text>
                  </View>
                );
              })}
            </Panel>
          </>
        )}
        {currentUser && (
          <View style={styles.myRank}>
            <Feather name="award" color={colors.purple} size={19} />
            <Text style={styles.myRankText}>Hạng của bạn</Text>
            <Text style={styles.myRankValue}>#{currentUser.rank}</Text>
            <Text style={styles.myXp}>{Number(currentUser.xp).toLocaleString('vi-VN')} XP</Text>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24, gap: 14 },
  header: { marginBottom: 19 },
  eyebrow: { color: colors.purple, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  title: { marginTop: 6, color: colors.ink, fontSize: typography.pageTitle, fontWeight: '900' },
  subtitle: { marginTop: 5, color: colors.muted, fontSize: 16 },
  tabs: { flexDirection: 'row', gap: 8, padding: 5, borderRadius: 16, backgroundColor: colors.soft },
  tab: { flex: 1, minHeight: 52, paddingVertical: 13, borderRadius: 12, color: colors.muted, fontWeight: '800', textAlign: 'center', overflow: 'hidden' },
  activeTab: { color: colors.ink, backgroundColor: colors.white, elevation: 1 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, marginBottom: 19 },
  podiumItem: { width: '30%', alignItems: 'center', justifyContent: 'flex-end' },
  crown: { position: 'absolute', top: 0, zIndex: 1 },
  podiumAvatar: { width: 43, height: 43, marginBottom: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 23, borderWidth: 3, borderColor: '#E7EDF0', backgroundColor: colors.white },
  winnerAvatar: { width: 58, height: 58, borderColor: '#F2BE32', borderWidth: 4, shadowColor: '#E9AF18', shadowOpacity: 0.3, shadowRadius: 7, shadowOffset: { width: 0, height: 2 }, elevation: 5 },
  avatarImage: { width: '100%', height: '100%', borderRadius: 30 },
  avatarLetter: { color: colors.greenDark, fontWeight: '900', fontSize: 16 },
  podiumName: { width: '100%', color: colors.ink, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  podiumXp: { color: colors.muted, fontSize: 14, marginTop: 3, marginBottom: 6 },
  podiumBase: { width: '100%', height: 38, alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  winnerBase: { height: 48, borderWidth: 2, borderBottomWidth: 0, borderColor: '#F2BE32', backgroundColor: '#FFEAA0' },
  podiumRank: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  listPanel: { paddingHorizontal: 13, paddingVertical: 8 },
  listTitleRow: { paddingHorizontal: 4, paddingVertical: 9 },
  listTitle: { color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900' },
  listSubtitle: { color: colors.muted, fontSize: 14, marginTop: 3 },
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: colors.line },
  currentRow: { marginHorizontal: -5, paddingHorizontal: 5, borderRadius: 12, backgroundColor: colors.greenPale },
  rank: { width: 25, color: colors.muted, fontSize: 14, fontWeight: '900', textAlign: 'center' },
  avatar: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 18, backgroundColor: colors.greenPale },
  person: { flex: 1 },
  personName: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  personSub: { marginTop: 3, color: colors.muted, fontSize: 14 },
  xp: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  currentText: { color: colors.greenDark },
  myRank: { marginTop: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, borderWidth: 1, borderColor: '#E6DFFF', backgroundColor: '#F6F2FF' },
  myRankText: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: '800' },
  myRankValue: { color: colors.purple, fontSize: 14, fontWeight: '900' },
  myXp: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  loading: { paddingVertical: 50, alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 42 },
  emptyTitle: { marginTop: 10, color: colors.ink, fontSize: 16, fontWeight: '900' },
  errorPanel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { flex: 1, color: colors.red, fontSize: 14 },
  retry: { color: colors.greenDark, fontWeight: '900', fontSize: 14 },
}));
