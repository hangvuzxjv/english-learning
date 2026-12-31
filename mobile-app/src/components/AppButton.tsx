import { ActivityIndicator, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Text } from './AppText';
import { radii, typography, useTheme, useThemedStyles } from '../theme';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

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
  const { colors } = useTheme();
  const styles = useStyles();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const isPrimary = variant === 'primary';
  const backgroundColor = {
    primary: '#58CC02',
    secondary: colors.blue,
    outline: colors.white,
    danger: colors.red,
  }[variant];
  const foregroundColor = variant === 'outline' ? colors.ink : colors.white;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      onPressIn={() => {
        scale.value = withSpring(0.96, { damping: 14, stiffness: 280 });
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch((error: unknown) => {
          console.warn('Unable to trigger button haptic feedback:', error);
        });
      }}
      onPressOut={() => { scale.value = withSpring(1, { damping: 14, stiffness: 280 }); }}
      style={[
        styles.button,
        animatedStyle,
        { backgroundColor, opacity: disabled || loading ? 0.55 : 1 },
        variant === 'outline' && styles.outline,
        isPrimary && styles.primary,
        style,
      ]}
    >
      {loading
        ? <ActivityIndicator color={foregroundColor} />
        : <Text style={[styles.label, { color: foregroundColor }]}>{children}</Text>}
    </AnimatedPressable>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control,
  },
  primary: {
    borderBottomWidth: 4,
    borderBottomColor: '#46A302',
  },
  outline: {
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 4,
  },
  label: { fontSize: typography.button, fontWeight: '900', letterSpacing: 0.2 },
}));
