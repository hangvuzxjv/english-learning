import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors } from '../theme';

type Props = {
  children: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  style?: ViewStyle;
};

export function AppButton({
  children,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  style,
}: Props) {
  const isPrimary = variant === 'primary';
  const backgroundColor = {
    primary: colors.green,
    secondary: colors.blue,
    outline: colors.white,
    danger: colors.red,
  }[variant];
  const foregroundColor = variant === 'outline' ? colors.ink : colors.white;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, opacity: disabled ? 0.45 : pressed ? 0.82 : 1 },
        variant === 'outline' && styles.outline,
        isPrimary && styles.primary,
        style,
      ]}
    >
      {loading
        ? <ActivityIndicator color={foregroundColor} />
        : <Text style={[styles.label, { color: foregroundColor }]}>{children}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  primary: {
    borderBottomWidth: 4,
    borderBottomColor: colors.greenDark,
  },
  outline: {
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 4,
  },
  label: { fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
});
