import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';

interface EqualizerProps {
  size?: number;
  color?: string;
  barCount?: number;
}

export const Equalizer: React.FC<EqualizerProps> = ({
  size = 16,
  color = '#3b82f6',
  barCount = 3
}) => {
  const animations = useRef(
    Array.from({ length: barCount }, () => new Animated.Value(0.3))
  ).current;

  useEffect(() => {
    const animateBar = (index: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(animations[index], {
            toValue: 1,
            duration: 300 + Math.random() * 200,
            useNativeDriver: true,
          }),
          Animated.timing(animations[index], {
            toValue: 0.3,
            duration: 300 + Math.random() * 200,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };

    // Stagger the start of each bar animation
    animations.forEach((_, index) => {
      setTimeout(() => animateBar(index), index * 100);
    });
  }, []);

  return (
    <View style={[styles.container, { height: size }]}>
      {animations.map((anim, index) => (
        <Animated.View
          key={index}
          style={[
            styles.bar,
            {
              width: size / 5,
              backgroundColor: color,
              transform: [
                {
                  scaleY: anim,
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: 20,
  },
  bar: {
    height: '100%',
    borderRadius: 2,
  },
});
