import React, { useEffect } from 'react';
import { Text, TextStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
} from 'react-native-reanimated';

const AnimatedText = Animated.createAnimatedComponent(Text);

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  style?: TextStyle;
  formatter?: (val: number) => string;
  decimals?: number;
}

/**
 * AnimatedNumber - Smoothly animates number changes
 * Perfect for counters, study time, rank points, etc.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 800,
  style,
  formatter,
  decimals = 0,
}) => {
  const animatedValue = useSharedValue(0);

  useEffect(() => {
    animatedValue.value = withTiming(value, {
      duration,
      easing: Easing.out(Easing.cubic),
    });
  }, [value]);

  const animatedProps = useAnimatedProps(() => {
    const currentValue = animatedValue.value;
    const formattedValue = formatter
      ? formatter(currentValue)
      : currentValue.toFixed(decimals);
    
    return {
      text: formattedValue,
    } as any;
  });

  return (
    <AnimatedText
      style={style}
      animatedProps={animatedProps}
    />
  );
};
