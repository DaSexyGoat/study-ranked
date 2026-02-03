import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

interface RankChangeIndicatorProps {
  change: number; // Positive for rank up, negative for rank down
  style?: any;
}

/**
 * RankChangeIndicator - Shows rank position changes with animation
 * Displays up/down arrows with color coding
 */
export const RankChangeIndicator: React.FC<RankChangeIndicatorProps> = ({
  change,
  style,
}) => {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Bounce in animation
    scale.value = withSpring(1, {
      damping: 10,
      stiffness: 150,
      mass: 0.8,
    });
    opacity.value = withTiming(1, {
      duration: 300,
      easing: Easing.out(Easing.ease),
    });
  }, [change]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  if (change === 0) return null;

  const isPositive = change > 0;
  const absChange = Math.abs(change);

  return (
    <Animated.View style={[styles.container, animatedStyle, style]}>
      <View
        style={[
          styles.badge,
          { backgroundColor: isPositive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)' },
        ]}
      >
        <Ionicons
          name={isPositive ? 'arrow-up' : 'arrow-down'}
          size={14}
          color={isPositive ? '#10b981' : '#ef4444'}
        />
        <Text
          style={[
            styles.text,
            { color: isPositive ? '#10b981' : '#ef4444' },
          ]}
        >
          {absChange}
        </Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginLeft: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
});
