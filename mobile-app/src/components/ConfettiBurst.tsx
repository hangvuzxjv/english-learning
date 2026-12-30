import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const confettiColors = ['#58CC02', '#FFC800', '#1CB0F6', '#FF4B4B', '#8B6CFF'];

function Piece({ index }: { index: number }) {
  const progress = useSharedValue(0);
  const angle = (index / 18) * Math.PI * 2;
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateX: Math.cos(angle) * 112 * progress.value },
      { translateY: Math.sin(angle) * 155 * progress.value },
      { rotate: `${progress.value * 460}deg` },
      { scale: 1 - progress.value * 0.35 },
    ],
  }));

  useEffect(() => {
    progress.value = withDelay(index * 18, withTiming(1, { duration: 980 }));
  }, [index, progress]);

  return (
    <Animated.View
      style={[
        styles.piece,
        { backgroundColor: confettiColors[index % confettiColors.length], left: `${38 + (index % 5) * 5}%` },
        animatedStyle,
      ]}
    />
  );
}

export function ConfettiBurst() {
  return (
    <View pointerEvents="none" style={styles.container}>
      {Array.from({ length: 18 }, (_, index) => <Piece key={index} index={index} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFill, zIndex: 5, overflow: 'hidden' },
  piece: { position: 'absolute', top: '36%', width: 9, height: 13, borderRadius: 3 },
});
