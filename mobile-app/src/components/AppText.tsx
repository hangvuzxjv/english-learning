import { ComponentProps } from 'react';
import { StyleSheet, Text as NativeText, TextStyle } from 'react-native';
import { typography } from '../theme';

type Props = ComponentProps<typeof NativeText>;

function fontForWeight(weight: TextStyle['fontWeight']): string {
  if (weight === '900' || weight === 'bold') return 'Nunito_900Black';
  if (weight === '800') return 'Nunito_800ExtraBold';
  if (weight === '700') return 'Nunito_700Bold';
  if (weight === '600') return 'Nunito_600SemiBold';
  if (weight === '500') return 'Nunito_500Medium';
  return 'Nunito_400Regular';
}

export function Text({ style, ...props }: Props) {
  const flattened = StyleSheet.flatten(style);
  return (
    <NativeText
      {...props}
      style={[
        style,
        {
          fontFamily: fontForWeight(flattened?.fontWeight),
          fontSize: Math.max(flattened?.fontSize ?? typography.content, typography.secondary),
        },
      ]}
    />
  );
}
