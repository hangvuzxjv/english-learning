import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../components/AppText';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { AppButton } from '../components/AppButton';
import { LoadingView } from '../components/LoadingView';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { useAuth } from '../store/AuthContext';
import { api, getErrorMessage } from '../services/api';
import { Achievement, MonthlyActivity, ProgressStats, User } from '../types/api';
import { AppTabParamList, RootStackParamList } from '../navigation/types';
import { typography, useTheme, useThemedStyles } from '../theme';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Mascot } from '../components/Mascot';
import * as Haptics from 'expo-haptics';

type EditMode = 'name' | 'password' | null;
type ProfileNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, 'Profile'>,
  NativeStackNavigationProp<RootStackParamList>
>;

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function getLongestActivityStreak(month: Date, activityDates: Set<string>): number {
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  let longest = 0;
  let current = 0;
  for (let day = 1; day <= dayCount; day += 1) {
    const key = `${getMonthKey(month)}-${String(day).padStart(2, '0')}`;
    if (activityDates.has(key)) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  return longest;
}

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
  const styles = useStyles();
  const { user, updateUser, signOut } = useAuth();
  const navigation = useNavigation<ProfileNavigation>();
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [activity, setActivity] = useState<MonthlyActivity | null>(null);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<EditMode>(null);
  const [name, setName] = useState(user?.display_name || '');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/api/progress/me');
      setStats(data.data as ProgressStats);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadActivity = useCallback(async (month: Date) => {
    setActivityLoading(true);
    setActivityError(null);
    try {
      const { data } = await api.get('/api/progress/me/activity', {
        params: { month: getMonthKey(month) },
      });
      setActivity(data.data as MonthlyActivity);
    } catch (requestError) {
      setActivityError(getErrorMessage(requestError));
    } finally {
      setActivityLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    await Promise.all([loadProfile(true), loadActivity(viewMonth)]);
  }, [loadActivity, loadProfile, viewMonth]);

  useFocusEffect(useCallback(() => {
    void loadProfile();
  }, [loadProfile]));

  useFocusEffect(useCallback(() => {
    void loadActivity(viewMonth);
  }, [loadActivity, viewMonth]));

  async function saveName() {
    if (!name.trim()) {
      Alert.alert('Thiếu tên', 'Vui lòng nhập tên hiển thị.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put('/api/auth/me', { name: name.trim() });
      updateUser(data.data.user as User);
      setEditMode(null);
      Alert.alert('Đã lưu', 'Tên hiển thị đã được cập nhật.');
    } catch (requestError) {
      Alert.alert('Không thể cập nhật', getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function savePassword() {
    if (!oldPassword || newPassword.length < 8) {
      Alert.alert('Kiểm tra mật khẩu', 'Nhập mật khẩu hiện tại và mật khẩu mới ít nhất 8 ký tự.');
      return;
    }
    setSaving(true);
    try {
      await api.put('/api/auth/change-password', { oldPassword, newPassword });
      setEditMode(null);
      setOldPassword('');
      setNewPassword('');
      Alert.alert('Đã đổi mật khẩu', 'Mật khẩu mới đã được lưu.');
    } catch (requestError) {
      Alert.alert('Không thể đổi mật khẩu', getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  function confirmSignOut() {
    Alert.alert('Đăng xuất?', 'Bạn có thể đăng nhập lại bất cứ lúc nào.', [
      { text: 'Ở lại', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => { void signOut(); } },
    ]);
  }

  if (loading && !stats) {
    return <Screen><LoadingView message="Đang tải hồ sơ…" /></Screen>;
  }
  if (error && !stats) {
    return <Screen><LoadingView error={error} onRetry={() => loadProfile()} /></Screen>;
  }

  const displayName = user?.display_name || stats?.name || 'Người học';
  const activityDates = new Set((activity?.activities || []).map((item) => item.date.slice(0, 10)));
  const longestMonthlyStreak = getLongestActivityStreak(viewMonth, activityDates);
  const levelProgress = (stats?.xp ?? 0) % 100;
  const dayCount = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();
  const firstWeekday = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1).getDay();
  const calendarDays: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ];
  while (calendarDays.length % 7 !== 0) calendarDays.push(null);
  const todayKey = getMonthKey(new Date()) + `-${String(new Date().getDate()).padStart(2, '0')}`;
  const viewingCurrentMonth = getMonthKey(viewMonth) === getMonthKey(new Date());
  const monthLabel = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(viewMonth);
  const weekdayLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void refreshProfile(); }} tintColor={colors.green} />}
      >
        <Text style={styles.eyebrow}>KHÔNG NGỪNG TIẾN BỘ</Text>
        <Text style={styles.title}>Hồ sơ của bạn</Text>
        <Panel style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              {user?.avatar
                ? <Image source={{ uri: user.avatar }} style={styles.avatarImage} />
                : <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>}
            </View>
            <View style={styles.nameBlock}>
              <Text style={styles.name}>{displayName}</Text>
              <Text style={styles.email}>{user?.email}</Text>
              <Pressable onPress={() => { setName(displayName); setEditMode('name'); }} style={styles.inlineAction}>
                <Feather name="edit-2" size={13} color={colors.greenDark} />
                <Text style={styles.inlineActionText}>Sửa tên</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.statGrid}>
            <View style={styles.statItem}><AnimatedNumber value={stats?.xp ?? 0} style={styles.statValue} /><Text style={styles.statLabel}>Tổng XP</Text></View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}><View style={styles.streakValue}><Feather name="zap" size={16} color={colors.orange} /><AnimatedNumber value={stats?.streak ?? 0} style={styles.statValue} /></View><Text style={styles.statLabel}>Ngày liên tục</Text></View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}><Text style={styles.statValue}>Cấp {stats?.level ?? 1}</Text><Text style={styles.statLabel}>Trình độ</Text></View>
          </View>
          <View style={styles.levelProgress}>
            <View style={styles.levelProgressHeading}>
              <Text style={styles.levelProgressLabel}>Tiến độ lên cấp</Text>
              <Text style={styles.levelProgressValue}>{levelProgress}/100 XP</Text>
            </View>
            <View style={styles.levelTrack}>
              <View style={[styles.levelFill, { width: `${levelProgress}%` }]} />
            </View>
          </View>
        </Panel>
        <Pressable onPress={() => navigation.navigate('Shop')}>
          <Panel style={styles.walletCard}>
            <View style={styles.walletIcon}><Feather name="shopping-bag" size={22} color={colors.greenDark} /></View>
            <View style={styles.walletCopy}>
              <Text style={styles.walletTitle}>Cửa hàng</Text>
              <Text style={styles.walletDescription}>{stats?.gems ?? 0} kim cương · {stats?.streak_freezes ?? 0}/2 băng streak</Text>
            </View>
            <Feather name="arrow-right" size={20} color={colors.greenDark} />
          </Panel>
        </Pressable>

        <View style={styles.calendarHeading}>
          <Text style={styles.sectionTitle}>Lịch học</Text>
          <Text style={styles.sectionCount}>Mỗi ngày một chút</Text>
        </View>
        <Panel style={styles.calendarPanel}>
          <View style={styles.monthNavigation}>
            <Pressable
              accessibilityLabel="Tháng trước"
              onPress={() => setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}
              style={styles.monthButton}
            >
              <Feather name="chevron-left" size={20} color={colors.muted} />
            </Pressable>
            <Text style={styles.monthTitle}>{monthLabel}</Text>
            <Pressable
              accessibilityLabel="Tháng sau"
              disabled={viewingCurrentMonth}
              onPress={() => setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}
              style={[styles.monthButton, viewingCurrentMonth && styles.disabledMonthButton]}
            >
              <Feather name="chevron-right" size={20} color={viewingCurrentMonth ? colors.line : colors.muted} />
            </Pressable>
          </View>
          <View style={styles.streakSummary}>
            <View style={styles.streakSummaryItem}>
              <MaterialCommunityIcons name="fire" size={20} color={colors.orange} />
              <Text style={styles.streakSummaryValue}>{activity?.current_streak ?? stats?.streak ?? 0}</Text>
              <Text style={styles.streakSummaryLabel}>ngày liên tục</Text>
            </View>
            <View style={styles.streakSummaryDivider} />
            <View style={styles.streakSummaryItem}>
              <MaterialCommunityIcons name="fire" size={20} color={colors.greenDark} />
              <Text style={styles.streakSummaryValue}>{longestMonthlyStreak}</Text>
              <Text style={styles.streakSummaryLabel}>dài nhất tháng</Text>
            </View>
          </View>
          <View style={styles.freezeHint}>
            <Feather name="shield" size={14} color={colors.blue} />
            <Text style={styles.freezeHintText}>Băng bảo vệ streak: {stats?.streak_freezes ?? 0}/2</Text>
          </View>
          <View style={styles.calendarGrid}>
            {weekdayLabels.map((label) => <Text key={label} style={styles.weekday}>{label}</Text>)}
          </View>
          {activityLoading
            ? <View style={styles.calendarGrid}>
                {calendarDays.map((day, index) => (
                  <View key={`skeleton-${index}`} style={[styles.calendarDay, day === null && styles.blankDay, styles.calendarSkeleton]} />
                ))}
              </View>
            : activityError
              ? <View style={styles.calendarError}>
                  <Text style={styles.calendarErrorText}>{activityError}</Text>
                  <Pressable onPress={() => { void loadActivity(viewMonth); }}><Text style={styles.inlineActionText}>Thử lại</Text></Pressable>
                </View>
              : <View style={styles.calendarGrid}>
                  {calendarDays.map((day, index) => {
                    if (day === null) return <View key={`blank-${index}`} style={[styles.calendarDay, styles.blankDay]} />;
                    const date = `${getMonthKey(viewMonth)}-${String(day).padStart(2, '0')}`;
                    const learned = activityDates.has(date);
                    const today = date === todayKey;
                    return (
                      <View
                        key={date}
                        accessibilityLabel={`${day}, ${learned ? 'đã học' : 'chưa học'}${today ? ', hôm nay' : ''}`}
                        style={[
                          styles.calendarDay,
                          today && styles.todayDay,
                        ]}
                      >
                        <Text style={styles.dayNumber}>{day}</Text>
                        {learned && <MaterialCommunityIcons style={styles.calendarFlame} name="fire" size={11} color={colors.green} />}
                      </View>
                    );
                  })}
                </View>}
          {!activityLoading && !activityError && activity?.activities.length === 0 && (
            <Text style={styles.noActivityText}>Chưa có ngày học nào trong tháng này.</Text>
          )}
        </Panel>

        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>Thành tựu</Text>
          <Text style={styles.sectionCount}>{stats?.achievements?.length ?? 0} đã đạt</Text>
        </View>
        {(stats?.achievements || []).length === 0
          ? <Panel style={styles.emptyAchievements}><Mascot mood="default" size={72} /><Text style={styles.emptyText}>Hoàn thành bài học để mở khóa thành tựu đầu tiên.</Text></Panel>
          : (stats?.achievements || []).map((achievement: Achievement) => (
            <Panel key={String(achievement.id)} style={styles.achievement}>
              <View style={styles.achievementIcon}><Feather name="award" size={22} color={colors.orange} /></View>
              <View style={styles.achievementCopy}>
                <Text style={styles.achievementName}>{achievement.title || achievement.name}</Text>
                <Text style={styles.achievementDescription}>{achievement.description}</Text>
              </View>
              <Feather name="check-circle" size={19} color={colors.green} />
            </Panel>
          ))}

        <Text style={[styles.sectionTitle, styles.settingsTitle]}>Giao diện</Text>
        <Panel style={styles.settings}>
          <View style={styles.themeOptions}>
            {([
              ['light', 'sun', 'Sáng'],
              ['dark', 'moon', 'Tối'],
              ['system', 'smartphone', 'Theo máy'],
            ] as const).map(([value, icon, label]) => {
              const selected = mode === value;
              return (
                <Pressable key={value} onPress={() => {
                  void Haptics.selectionAsync().catch((hapticError: unknown) => console.warn('Unable to trigger theme selection haptic:', hapticError));
                  setMode(value);
                }} style={[styles.themeOption, selected && styles.selectedThemeOption]}>
                  <Feather name={icon} size={17} color={selected ? colors.greenDark : colors.muted} />
                  <Text style={[styles.themeLabel, selected && styles.selectedThemeLabel]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Panel>

        <Text style={[styles.sectionTitle, styles.settingsTitle]}>Tài khoản</Text>
        <Panel style={styles.settings}>
          <Pressable onPress={() => setEditMode('password')} style={styles.settingRow}>
            <View style={[styles.settingIcon, { backgroundColor: colors.bluePale }]}><Feather name="key" color={colors.blue} size={18} /></View>
            <Text style={styles.settingText}>Đổi mật khẩu</Text>
            <Feather name="chevron-right" color={colors.muted} size={18} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable onPress={confirmSignOut} style={styles.settingRow}>
            <View style={[styles.settingIcon, { backgroundColor: colors.redPale }]}><Feather name="log-out" color={colors.red} size={18} /></View>
            <Text style={[styles.settingText, { color: colors.red }]}>Đăng xuất</Text>
            <Feather name="chevron-right" color={colors.muted} size={18} />
          </Pressable>
        </Panel>
        <Text style={styles.version}>English Learning · Học vui mỗi ngày</Text>
      </ScrollView>

      <Modal visible={editMode !== null} transparent animationType="fade" onRequestClose={() => setEditMode(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editMode === 'name' ? 'Đổi tên hiển thị' : 'Đổi mật khẩu'}</Text>
              <Pressable onPress={() => setEditMode(null)}><Feather name="x" size={23} color={colors.muted} /></Pressable>
            </View>
            {editMode === 'name' ? (
              <TextInput value={name} onChangeText={setName} placeholder="Tên của bạn" style={styles.modalInput} maxLength={100} />
            ) : (
              <>
                <TextInput value={oldPassword} onChangeText={setOldPassword} placeholder="Mật khẩu hiện tại" style={styles.modalInput} secureTextEntry />
                <TextInput value={newPassword} onChangeText={setNewPassword} placeholder="Mật khẩu mới (ít nhất 8 ký tự)" style={styles.modalInput} secureTextEntry />
              </>
            )}
            <AppButton loading={saving} onPress={() => { if (editMode === 'name') void saveName(); else void savePassword(); }}>Lưu thay đổi</AppButton>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 28, gap: 16 },
  eyebrow: { color: colors.purple, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  title: { marginTop: 4, marginBottom: 4, color: colors.ink, fontSize: typography.pageTitle, fontWeight: '900' },
  profileCard: { padding: 17 },
  walletCard: { minHeight: 64, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: colors.green, backgroundColor: colors.greenPale },
  walletIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  walletCopy: { flex: 1 },
  walletTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  walletDescription: { marginTop: 3, color: colors.muted, fontSize: 14 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: { width: 66, height: 66, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 35, backgroundColor: colors.greenPale },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: colors.greenDark, fontSize: 26, fontWeight: '900' },
  nameBlock: { flex: 1 },
  name: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  email: { marginTop: 3, color: colors.muted, fontSize: 14 },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  inlineActionText: { color: colors.greenDark, fontSize: 14, fontWeight: '800' },
  statGrid: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.ink, fontSize: 24, fontWeight: '900' },
  streakValue: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statLabel: { marginTop: 4, color: colors.muted, fontSize: 14, textAlign: 'center' },
  levelProgress: { marginTop: 15, gap: 7 },
  levelProgressHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  levelProgressLabel: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  levelProgressValue: { color: colors.muted, fontSize: 14 },
  levelTrack: { height: 10, overflow: 'hidden', borderRadius: 8, backgroundColor: colors.soft },
  levelFill: { height: '100%', borderRadius: 8, backgroundColor: colors.green },
  statDivider: { width: 1, height: 31, backgroundColor: colors.line },
  sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10 },
  sectionTitle: { color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900' },
  sectionCount: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  calendarHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 10 },
  calendarPanel: { padding: 14 },
  monthNavigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  monthButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.soft },
  disabledMonthButton: { opacity: 0.5 },
  monthTitle: { color: colors.ink, fontSize: 16, fontWeight: '900', textTransform: 'capitalize' },
  streakSummary: { minHeight: 65, marginBottom: 10, flexDirection: 'row', alignItems: 'center', borderRadius: 14, backgroundColor: colors.soft },
  streakSummaryItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', columnGap: 5, rowGap: 0, paddingHorizontal: 5 },
  streakSummaryValue: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  streakSummaryLabel: { width: '100%', color: colors.muted, fontSize: 14, textAlign: 'center' },
  streakSummaryDivider: { width: 1, height: 36, backgroundColor: colors.line },
  freezeHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 8 },
  freezeHintText: { color: colors.blue, fontSize: 14, fontWeight: '800' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.2857%', paddingVertical: 7, color: colors.muted, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  calendarDay: { width: '14.2857%', aspectRatio: 1, position: 'relative', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent', borderRadius: 10 },
  blankDay: { opacity: 0 },
  calendarFlame: { position: 'absolute', bottom: 1 },
  todayDay: { borderWidth: 2, borderColor: colors.green },
  calendarSkeleton: { margin: 0, borderColor: colors.background, backgroundColor: colors.soft },
  dayNumber: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  calendarError: { minHeight: 75, alignItems: 'center', justifyContent: 'center', gap: 7 },
  calendarErrorText: { color: colors.red, fontSize: 14, textAlign: 'center' },
  noActivityText: { marginTop: 9, color: colors.muted, fontSize: 14, textAlign: 'center' },
  emptyAchievements: { alignItems: 'center', paddingVertical: 21 },
  emptyText: { marginTop: 8, color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 9, padding: 13 },
  achievementIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.soft },
  achievementCopy: { flex: 1 },
  achievementName: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  achievementDescription: { marginTop: 3, color: colors.muted, fontSize: 14 },
  settingsTitle: { marginTop: 21, marginBottom: 10 },
  settings: { paddingHorizontal: 14, paddingVertical: 3 },
  themeOptions: { flexDirection: 'row', gap: 8, paddingVertical: 9 },
  themeOption: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.soft },
  selectedThemeOption: { borderColor: colors.green, backgroundColor: colors.greenPale },
  themeLabel: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  selectedThemeLabel: { color: colors.greenDark },
  settingRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 11 },
  settingIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  settingText: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: '800' },
  divider: { height: 1, marginLeft: 45, backgroundColor: colors.line },
  version: { marginTop: 19, color: colors.muted, fontSize: 14, textAlign: 'center' },
  modalBackdrop: { flex: 1, padding: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
  modalCard: { width: '100%', padding: 19, borderRadius: 22, backgroundColor: colors.panel },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15 },
  modalTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  modalInput: { minHeight: 52, marginBottom: 11, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.input, color: colors.ink, fontSize: 16, fontFamily: 'Nunito_400Regular' },
}));
