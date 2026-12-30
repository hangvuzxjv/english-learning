import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { useThemedStyles } from '../theme';
import { AppButton } from './AppButton';
import { Mascot } from './Mascot';

type Props = {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
};

export function LoadingView({ message = 'Đang tải…', error, onRetry }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      {error
        ? <>
            <Mascot mood="sad" size={88} />
            <Text style={styles.errorTitle}>Không thể tải dữ liệu</Text>
            <Text style={styles.errorText}>{error}</Text>
            {onRetry && <AppButton onPress={onRetry}>Thử lại</AppButton>}
          </>
        : <>
            <Mascot mood="default" size={78} />
            <View style={styles.skeletonGroup}>
              <View style={[styles.skeletonLine, styles.skeletonWide]} />
              <View style={[styles.skeletonLine, styles.skeletonMedium]} />
              <View style={[styles.skeletonLine, styles.skeletonShort]} />
            </View>
            <Text style={styles.loadingText}>{message}</Text>
          </>}
    </View>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  container: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', padding: 26 },
  skeletonGroup: { width: '100%', maxWidth: 250, gap: 8, marginTop: 4, marginBottom: 4 },
  skeletonLine: { height: 9, borderRadius: 6, backgroundColor: colors.soft },
  skeletonWide: { width: '100%' },
  skeletonMedium: { width: '78%' },
  skeletonShort: { width: '54%' },
  errorTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 7 },
  errorText: { color: colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 19, marginBottom: 18 },
  loadingText: { color: colors.muted, marginTop: 12, fontWeight: '600' },
}));
