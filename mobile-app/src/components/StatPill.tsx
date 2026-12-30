import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useThemedStyles } from '../theme';
import { AnimatedNumber } from './AnimatedNumber';

type Props = {
  icon: keyof typeof Feather.glyphMap;
  value: string | number;
  color: string;
  onPress?: () => void;
};

export function StatPill({ icon, value, color, onPress }: Props) {
  const styles = useStyles();
  const content = (
    <>
      <Feather name={icon} size={18} color={color} />
      <AnimatedNumber value={Number(value)} style={{ ...styles.value, color }} />
    </>
  );
  return (
    <View style={styles.pill}>
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button" style={styles.row}>{content}</Pressable>
      ) : <View style={styles.row}>{content}</View>}
    </View>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  pill: { paddingHorizontal: 12, height: 38, justifyContent: 'center', borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { fontWeight: '900', fontSize: 13 },
}));
