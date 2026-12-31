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
import { typography, useTheme, useThemedStyles } from '../theme';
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
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}><Feather name="arrow-left" size={22} color={colors.ink} /></Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>ĐỔI QUÀ HỌC TẬP</Text>
            <Text style={styles.title}>Cửa hàng</Text>
          </View>
          <View style={styles.gemPill}><Feather name="hexagon" size={18} color={colors.greenDark} /><Text style={styles.gemText}>{gems ?? '—'}</Text></View>
        </View>
        {notice && <Pressable onPress={() => setNotice(null)} style={styles.successBanner}><Feather name="check-circle" size={17} color={colors.greenDark} /><Text style={styles.successText}>{notice}</Text><Feather name="x" size={16} color={colors.muted} /></Pressable>}
        {error && <View style={styles.errorBanner}><Feather name="alert-circle" size={17} color={colors.red} /><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { void loadShop(); }}><Text style={styles.retry}>Thử lại</Text></Pressable></View>}
        {loading && gems === null
          ? <LoadingView message="Đang tải cửa hàng…" />
          : (
            <>
              {[
                { title: 'Hồi tim', values: items.filter((item) => item.code !== 'streak_freeze') },
                { title: 'Bảo vệ streak', values: items.filter((item) => item.code === 'streak_freeze') },
              ].map((group) => group.values.length > 0 && (
                <View key={group.title} style={styles.itemGroup}>
                  <Text style={styles.groupTitle}>{group.title}</Text>
                  {group.values.map((item) => {
                    const missingGems = Math.max(0, item.cost_gems - (gems ?? 0));
                    const canBuy = item.available && missingGems === 0;
                    return (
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
                          accessibilityRole="button"
                          accessibilityLabel={canBuy ? `Mua với ${item.cost_gems} kim cương` : !item.available ? 'Đã đạt giới hạn' : `Thiếu ${missingGems} kim cương`}
                          onPress={() => setSelectedItem(item)}
                          disabled={!canBuy || loading}
                          style={[styles.buyButton, !canBuy && styles.disabledButton]}
                        >
                          {canBuy
                            ? <><Feather name="hexagon" size={16} color="#FFFFFF" /><Text style={styles.buyText}>{item.cost_gems}</Text></>
                            : <Text style={styles.disabledBuyText}>{!item.available ? 'Đã tối đa' : `Thiếu ${missingGems}`}</Text>}
                        </Pressable>
                      </Panel>
                    );
                  })}
                </View>
              ))}
              <Text style={styles.footnote}>Kiếm kim cương khi hoàn thành bài học và mở rương nhiệm vụ.</Text>
            </>
          )}
      </ScrollView>

      <Modal visible={selectedItem !== null} transparent animationType="fade" onRequestClose={() => setSelectedItem(null)}>
        <View style={styles.modalBackdrop}>
          <Panel style={styles.modalCard}>
            <Text style={styles.modalTitle}>Xác nhận mua?</Text>
            <Text style={styles.modalDescription}>{selectedItem?.title} sẽ tốn {selectedItem?.cost_gems} kim cương. Xác nhận để hoàn tất giao dịch.</Text>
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
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 30, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  backButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.soft },
  headerCopy: { flex: 1 },
  eyebrow: { color: colors.purple, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  title: { marginTop: 2, color: colors.ink, fontSize: typography.pageTitle, fontWeight: '900' },
  gemPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.greenPale },
  gemText: { color: colors.greenDark, fontSize: 16, fontWeight: '900' },
  successBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 13, borderRadius: 16, backgroundColor: colors.greenPale },
  successText: { flex: 1, color: colors.greenDark, fontSize: 14, fontWeight: '800' },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 13, borderRadius: 16, backgroundColor: colors.redPale },
  errorText: { flex: 1, color: colors.red, fontSize: 14 },
  retry: { color: colors.greenDark, fontSize: 14, fontWeight: '900' },
  itemGroup: { gap: 10 },
  groupTitle: { color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900' },
  itemCard: { minHeight: 90, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13 },
  itemIcon: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  itemCopy: { flex: 1, minWidth: 0 },
  itemTitle: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  itemDescription: { marginTop: 4, color: colors.muted, fontSize: 14, lineHeight: 19 },
  ownedText: { marginTop: 4, color: colors.blue, fontSize: 14, fontWeight: '800' },
  buyButton: { minWidth: 72, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 9, borderRadius: 16, backgroundColor: colors.green },
  disabledButton: { backgroundColor: colors.soft },
  buyText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  disabledBuyText: { color: colors.muted, fontSize: 14, fontWeight: '900', textAlign: 'center' },
  footnote: { marginTop: 2, color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: colors.overlay },
  modalCard: { width: '100%', maxWidth: 380, padding: 20 },
  modalTitle: { color: colors.ink, fontSize: 22, fontWeight: '900' },
  modalDescription: { marginTop: 8, color: colors.muted, fontSize: 16, lineHeight: 23 },
  modalError: { marginTop: 11, color: colors.red, fontSize: 14, lineHeight: 20 },
  modalActions: { flexDirection: 'row', gap: 9, marginTop: 20 },
  cancelButton: { flex: 1 },
}));
