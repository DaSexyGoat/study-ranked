import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';

interface LiveIndicatorProps {
  text?: string;
  color?: string;
  size?: 'small' | 'medium' | 'large';
}

export const LiveIndicator: React.FC<LiveIndicatorProps> = ({ 
  text = 'LIVE', 
  color = '#10b981',
  size = 'medium' 
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const dotSize = size === 'small' ? 6 : size === 'large' ? 10 : 8;
  const fontSize = size === 'small' ? 10 : size === 'large' ? 14 : 12;

  return (
    <View style={styles.container}>
      <Animated.View 
        style={[
          styles.dot, 
          { 
            backgroundColor: color,
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            transform: [{ scale: pulseAnim }] 
          }
        ]} 
      />
      <Text style={[styles.text, { color, fontSize }]}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 12,
  },
  dot: {
    marginRight: 6,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
