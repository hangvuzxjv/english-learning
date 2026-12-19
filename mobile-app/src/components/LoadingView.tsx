import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { AppButton } from './AppButton';

type Props = {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
};

export function LoadingView({ message = 'Đang tải…', error, onRetry }: Props) {
  return (
    <View style={styles.container}>
      {error
        ? <>
            <Text style={styles.emoji}>🌐</Text>
            <Text style={styles.errorTitle}>Không thể tải dữ liệu</Text>
            <Text style={styles.errorText}>{error}</Text>
            {onRetry && <AppButton onPress={onRetry}>Thử lại</AppButton>}
          </>
        : <>
            <ActivityIndicator size="large" color={colors.green} />
            <Text style={styles.loadingText}>{message}</Text>
          </>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', padding: 26 },
  emoji: { fontSize: 34, marginBottom: 10 },
  errorTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 7 },
  errorText: { color: colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 19, marginBottom: 18 },
  loadingText: { color: colors.muted, marginTop: 12, fontWeight: '600' },
});
