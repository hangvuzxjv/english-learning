import { useEffect, useRef, useState } from 'react';
import { TextStyle } from 'react-native';
import { Text } from './AppText';

type Props = {
  value: number;
  style?: TextStyle;
  suffix?: string;
  prefix?: string;
  initialValue?: number;
};

export function AnimatedNumber({ value, style, suffix = '', prefix = '', initialValue }: Props) {
  const [shown, setShown] = useState(initialValue ?? value);
  const displayedValue = useRef(initialValue ?? value);

  useEffect(() => {
    const start = displayedValue.current;
    const difference = value - start;
    if (!difference) return undefined;
    const steps = Math.min(20, Math.max(1, Math.abs(difference)));
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      const next = Math.round(start + difference * (step / steps));
      displayedValue.current = next;
      setShown(next);
      if (step >= steps) clearInterval(timer);
    }, 24);
    return () => clearInterval(timer);
  }, [value]);

  return <Text style={style}>{prefix}{shown.toLocaleString('vi-VN')}{suffix}</Text>;
}
