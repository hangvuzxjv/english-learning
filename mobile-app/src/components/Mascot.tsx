import { useEffect } from 'react';
import { ImageStyle, StyleProp } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

export type MascotMood = 'default' | 'happy' | 'sad';

const mascotSources = {
  default: require('../../assets/mascot-default.png'),
  happy: require('../../assets/mascot-happy.png'),
  sad: require('../../assets/mascot-sad.png'),
};

type Props = {
  mood?: MascotMood;
  size?: number;
  style?: StyleProp<ImageStyle>;
  animated?: boolean;
};

export function Mascot({ mood = 'default', size = 112, style, animated = true }: Props) {
  const bounce = useSharedValue(0);
  const animationStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounce.value }, { scale: 1 + Math.max(0, -bounce.value) / 160 }],
  }));

  useEffect(() => {
    if (!animated) {
      bounce.value = 0;
      return;
    }
    bounce.value = withRepeat(
      withSequence(withTiming(-4, { duration: 720 }), withTiming(0, { duration: 720 })),
      -1,
      false,
    );
    return () => { bounce.value = 0; };
  }, [animated, bounce]);

  return (
    <Animated.Image
      accessibilityLabel="Linh vật voi English Learning"
      source={mascotSources[mood]}
      resizeMode="contain"
      style={[{ width: size, height: size }, animationStyle, style]}
    />
  );
}
