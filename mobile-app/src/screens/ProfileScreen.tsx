import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '../components/AppButton';
import { LoadingView } from '../components/LoadingView';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { useAuth } from '../store/AuthContext';
import { api, getErrorMessage } from '../services/api';
import { Achievement, ProgressStats, User } from '../types/api';
import { AppTabParamList } from '../navigation/types';
import { colors } from '../theme';

type EditMode = 'name' | 'password' | null;

export default function ProfileScreen() {
  const { user, updateUser, signOut } = useAuth();
  const [stats, setStats] = useState<ProgressStats | null>(null);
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

  useFocusEffect(useCallback(() => {
    void loadProfile();
  }, [loadProfile]));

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
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadProfile(true)} tintColor={colors.green} />}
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
                <Ionicons name="pencil" size={13} color={colors.greenDark} />
                <Text style={styles.inlineActionText}>Sửa tên</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.statGrid}>
            <View style={styles.statItem}><Text style={styles.statValue}>{stats?.xp ?? 0}</Text><Text style={styles.statLabel}>Tổng XP</Text></View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}><Text style={styles.statValue}>🔥 {stats?.streak ?? 0}</Text><Text style={styles.statLabel}>Ngày liên tục</Text></View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}><Text style={styles.statValue}>Cấp {stats?.level ?? 1}</Text><Text style={styles.statLabel}>Trình độ</Text></View>
          </View>
        </Panel>

        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>Thành tựu</Text>
          <Text style={styles.sectionCount}>{stats?.achievements?.length ?? 0} đã đạt</Text>
        </View>
        {(stats?.achievements || []).length === 0
          ? <Panel style={styles.emptyAchievements}><Text style={styles.emptyIcon}>🏅</Text><Text style={styles.emptyText}>Hoàn thành bài học để mở khóa thành tựu đầu tiên.</Text></Panel>
          : (stats?.achievements || []).map((achievement: Achievement) => (
            <Panel key={String(achievement.id)} style={styles.achievement}>
              <View style={styles.achievementIcon}><Ionicons name="ribbon" size={22} color={colors.orange} /></View>
              <View style={styles.achievementCopy}>
                <Text style={styles.achievementName}>{achievement.title || achievement.name}</Text>
                <Text style={styles.achievementDescription}>{achievement.description}</Text>
              </View>
              <Ionicons name="checkmark-circle" size={19} color={colors.green} />
            </Panel>
          ))}

        <Text style={[styles.sectionTitle, styles.settingsTitle]}>Tài khoản</Text>
        <Panel style={styles.settings}>
          <Pressable onPress={() => setEditMode('password')} style={styles.settingRow}>
            <View style={[styles.settingIcon, { backgroundColor: colors.bluePale }]}><Ionicons name="key-outline" color={colors.blue} size={18} /></View>
            <Text style={styles.settingText}>Đổi mật khẩu</Text>
            <Ionicons name="chevron-forward" color={colors.muted} size={18} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable onPress={confirmSignOut} style={styles.settingRow}>
            <View style={[styles.settingIcon, { backgroundColor: colors.redPale }]}><Ionicons name="log-out-outline" color={colors.red} size={18} /></View>
            <Text style={[styles.settingText, { color: colors.red }]}>Đăng xuất</Text>
            <Ionicons name="chevron-forward" color={colors.muted} size={18} />
          </Pressable>
        </Panel>
        <Text style={styles.version}>English Learning · Học vui mỗi ngày ✨</Text>
      </ScrollView>

      <Modal visible={editMode !== null} transparent animationType="fade" onRequestClose={() => setEditMode(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editMode === 'name' ? 'Đổi tên hiển thị' : 'Đổi mật khẩu'}</Text>
              <Pressable onPress={() => setEditMode(null)}><Ionicons name="close" size={23} color={colors.muted} /></Pressable>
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

const styles = StyleSheet.create({
  content: { paddingHorizontal: 19, paddingTop: 22, paddingBottom: 28 },
  eyebrow: { color: colors.purple, fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  title: { marginTop: 6, marginBottom: 18, color: colors.ink, fontSize: 23, fontWeight: '900' },
  profileCard: { padding: 17 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: { width: 66, height: 66, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 35, backgroundColor: colors.greenPale },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: colors.greenDark, fontSize: 26, fontWeight: '900' },
  nameBlock: { flex: 1 },
  name: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  email: { marginTop: 3, color: colors.muted, fontSize: 11 },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  inlineActionText: { color: colors.greenDark, fontSize: 11, fontWeight: '800' },
  statGrid: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  statLabel: { marginTop: 4, color: colors.muted, fontSize: 9 },
  statDivider: { width: 1, height: 31, backgroundColor: colors.line },
  sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10 },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  sectionCount: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  emptyAchievements: { alignItems: 'center', paddingVertical: 21 },
  emptyIcon: { fontSize: 29 },
  emptyText: { marginTop: 8, color: colors.muted, fontSize: 11, textAlign: 'center', lineHeight: 17 },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 9, padding: 13 },
  achievementIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#FFF4D9' },
  achievementCopy: { flex: 1 },
  achievementName: { color: colors.ink, fontSize: 12, fontWeight: '900' },
  achievementDescription: { marginTop: 3, color: colors.muted, fontSize: 10 },
  settingsTitle: { marginTop: 21, marginBottom: 10 },
  settings: { paddingHorizontal: 14, paddingVertical: 3 },
  settingRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 11 },
  settingIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  settingText: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: '800' },
  divider: { height: 1, marginLeft: 45, backgroundColor: colors.line },
  version: { marginTop: 19, color: colors.muted, fontSize: 10, textAlign: 'center' },
  modalBackdrop: { flex: 1, padding: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(27,38,43,0.42)' },
  modalCard: { width: '100%', padding: 19, borderRadius: 22, backgroundColor: colors.white },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15 },
  modalTitle: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  modalInput: { minHeight: 50, marginBottom: 11, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, color: colors.ink, fontSize: 13 },
});
