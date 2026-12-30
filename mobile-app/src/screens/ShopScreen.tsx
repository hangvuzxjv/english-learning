import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { AppButton } from '../components/AppButton';
import { LoadingView } from '../components/LoadingView';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { RootStackParamList } from '../navigation/types';
import { api, getErrorMessage } from '../services/api';
import { useTheme, useThemedStyles } from '../theme';
import { ShopItem } from '../types/api';

type ShopNavigation = NativeStackNavigationProp<RootStackParamList, 'Shop'>;

const itemIcons: Record<ShopItem['code'], keyof typeof Feather.glyphMap> = {
  heart: 'heart',
  heart_full: 'heart',
  streak_freeze: 'shield',
};

export default function ShopScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<ShopNavigation>();
  const [gems, setGems] = useState<number | null>(null);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<ShopItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadShop = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/api/progress/shop');
      setGems(Number(data.data.gems));
      setItems(data.data.items as ShopItem[]);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadShop();
  }, [loadShop]));

  async function buyItem() {
    if (!selectedItem) return;
    setSaving(true);
    setError(null);
    try {
      const { data } = await api.post('/api/progress/shop/buy', { item_code: selectedItem.code });
      setNotice(`Đã mua ${selectedItem.title}!`);
      setSelectedItem(null);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch((hapticError: unknown) => console.warn('Shop purchase haptic failed:', hapticError));
      setGems(Number(data.data.stats.gems));
      await loadShop();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch((hapticError: unknown) => console.warn('Shop error haptic failed:', hapticError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}><Feather name="arrow-left" size={20} color={colors.ink} /></Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>ĐỔI QUÀ HỌC TẬP</Text>
            <Text style={styles.title}>Cửa hàng</Text>
          </View>
          <View style={styles.gemPill}><Feather name="hexagon" size={16} color={colors.blue} /><Text style={styles.gemText}>{gems ?? '—'}</Text></View>
        </View>
        {notice && <Pressable onPress={() => setNotice(null)} style={styles.successBanner}><Feather name="check-circle" size={17} color={colors.greenDark} /><Text style={styles.successText}>{notice}</Text><Feather name="x" size={16} color={colors.muted} /></Pressable>}
        {error && <View style={styles.errorBanner}><Feather name="alert-circle" size={17} color={colors.red} /><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { void loadShop(); }}><Text style={styles.retry}>Thử lại</Text></Pressable></View>}
        {loading && gems === null
          ? <LoadingView message="Đang tải cửa hàng…" />
          : items.map((item) => (
            <Panel key={item.code} style={styles.itemCard}>
              <View style={[styles.itemIcon, { backgroundColor: item.code === 'streak_freeze' ? colors.bluePale : colors.redPale }]}>
                <Feather name={itemIcons[item.code]} size={23} color={item.code === 'streak_freeze' ? colors.blue : colors.red} />
              </View>
              <View style={styles.itemCopy}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemDescription}>{item.description}</Text>
                {item.code === 'streak_freeze' && <Text style={styles.ownedText}>Đang có: {item.owned ?? 0}/2</Text>}
              </View>
              <Pressable
                onPress={() => setSelectedItem(item)}
                disabled={!item.available || loading}
                style={[styles.buyButton, (!item.available || loading) && styles.disabledButton]}
              >
                <Feather name="hexagon" size={14} color="#FFFFFF" />
                <Text style={styles.buyText}>{item.cost_gems}</Text>
              </Pressable>
            </Panel>
          ))}
        <Text style={styles.footnote}>Kiếm kim cương bằng cách hoàn thành bài học và mở rương nhiệm vụ.</Text>
      </ScrollView>

      <Modal visible={selectedItem !== null} transparent animationType="fade" onRequestClose={() => setSelectedItem(null)}>
        <View style={styles.modalBackdrop}>
          <Panel style={styles.modalCard}>
            <Text style={styles.modalTitle}>Xác nhận mua?</Text>
            <Text style={styles.modalDescription}>{selectedItem?.title} sẽ tốn {selectedItem?.cost_gems} kim cương.</Text>
            <View style={styles.modalActions}>
              <AppButton variant="outline" style={styles.cancelButton} onPress={() => setSelectedItem(null)}>Để sau</AppButton>
              <AppButton loading={saving} onPress={() => { void buyItem(); }}>Mua ngay</AppButton>
            </View>
            {!!error && <Text style={styles.modalError}>{error}</Text>}
          </Panel>
        </View>
      </Modal>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 19, paddingTop: 21, paddingBottom: 30, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 7 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.soft },
  headerCopy: { flex: 1 },
  eyebrow: { color: colors.purple, fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  title: { marginTop: 2, color: colors.ink, fontSize: 23, fontWeight: '900' },
  gemPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 15, backgroundColor: colors.bluePale },
  gemText: { color: colors.blue, fontSize: 13, fontWeight: '900' },
  successBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 13, backgroundColor: colors.greenPale },
  successText: { flex: 1, color: colors.greenDark, fontSize: 11, fontWeight: '800' },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 11, borderRadius: 13, backgroundColor: colors.redPale },
  errorText: { flex: 1, color: colors.red, fontSize: 10 },
  retry: { color: colors.greenDark, fontSize: 10, fontWeight: '900' },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13 },
  itemIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  itemCopy: { flex: 1 },
  itemTitle: { color: colors.ink, fontSize: 12, fontWeight: '900' },
  itemDescription: { marginTop: 4, color: colors.muted, fontSize: 10, lineHeight: 15 },
  ownedText: { marginTop: 4, color: colors.blue, fontSize: 9, fontWeight: '800' },
  buyButton: { minWidth: 66, minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 9, borderRadius: 13, backgroundColor: colors.green },
  disabledButton: { opacity: 0.45 },
  buyText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  footnote: { marginTop: 4, color: colors.muted, fontSize: 10, lineHeight: 15, textAlign: 'center' },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: colors.overlay },
  modalCard: { width: '100%', maxWidth: 380, padding: 20 },
  modalTitle: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  modalDescription: { marginTop: 8, color: colors.muted, fontSize: 12, lineHeight: 18 },
  modalError: { marginTop: 11, color: colors.red, fontSize: 11, lineHeight: 16 },
  modalActions: { flexDirection: 'row', gap: 9, marginTop: 20 },
  cancelButton: { flex: 1 },
}));
