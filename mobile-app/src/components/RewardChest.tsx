import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { QuestChest } from '../types/api';
import { useTheme } from '../theme';

const colorsByChest: Record<QuestChest, { lid: string; body: string; dark: string; light: string }> = {
  bronze: { lid: '#D68A4A', body: '#A95E2D', dark: '#78401F', light: '#F6C28B' },
  silver: { lid: '#C6D0D8', body: '#8997A2', dark: '#596771', light: '#F1F5F7' },
  gold: { lid: '#FFD34E', body: '#E4A900', dark: '#A97600', light: '#FFF1A8' },
};

export function RewardChest({ chest, opened = false, size = 68 }: {
  chest: QuestChest;
  opened?: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  const tint = colorsByChest[chest];
  return (
    <Svg width={size} height={size * 0.82} viewBox="0 0 80 66" accessibilityLabel={`${chest} chest`}>
      {opened && <Circle cx="40" cy="27" r="24" fill={tint.light} opacity={0.45} />}
      <Path
        d="M12 27 Q14 13 27 13 H53 Q66 13 68 27"
        fill={tint.lid}
        stroke={tint.dark}
        strokeWidth="3"
        transform={opened ? 'rotate(-18 40 26)' : undefined}
      />
      <Rect x="10" y="26" width="60" height="34" rx="8" fill={tint.body} stroke={tint.dark} strokeWidth="3" />
      <Path d="M12 39 H68" stroke={tint.dark} strokeWidth="3" />
      <Rect x="34" y="25" width="12" height="26" rx="4" fill={tint.light} stroke={tint.dark} strokeWidth="2" />
      <Circle cx="40" cy="42" r="3" fill={tint.dark} />
      {opened && (
        <G>
          <Path d="M40 1 L43 10 L52 6 L48 15 L58 17 L48 21" fill="none" stroke={tint.light} strokeWidth="3" strokeLinecap="round" />
          <Path d="M20 5 L24 14 L31 10" fill="none" stroke={colors.yellow} strokeWidth="3" strokeLinecap="round" />
        </G>
      )}
    </Svg>
  );
}
