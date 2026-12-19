import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  value: string | number;
  color: string;
  onPress?: () => void;
};

export function StatPill({ icon, value, color, onPress }: Props) {
  const content = (
    <>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[styles.value, { color }]}>{value}</Text>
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

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 12, height: 38, justifyContent: 'center', borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { fontWeight: '900', fontSize: 13 },
});
