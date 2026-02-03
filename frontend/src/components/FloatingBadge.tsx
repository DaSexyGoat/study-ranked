import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

export type FloatingBadgeType = 
  | 'study-time' 
  | 'rank-up' 
  | 'rank-down' 
  | 'streak' 
  | 'milestone'
  | 'points';

interface FloatingBadgeProps {
  type: FloatingBadgeType;
  value: string | number;
  onComplete?: () => void;
  duration?: number;
}

/**
 * FloatingBadge - Animated badge that floats up and fades out
 * Perfect for gamification feedback (points gained, rank changes, etc.)
 */
export const FloatingBadge: React.FC<FloatingBadgeProps> = ({
  type,
  value,
  onComplete,
  duration = 2000,
}) => {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.5);

  useEffect(() => {
    // Start animation sequence
    opacity.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.ease) });
    scale.value = withTiming(1, { duration: 300, easing: Easing.elastic(1.2) });
    
    translateY.value = withDelay(
      200,
      withTiming(-80, {
        duration: duration - 400,
        easing: Easing.out(Easing.cubic),
      })
    );

    opacity.value = withDelay(
      duration - 400,
      withTiming(0, {
        duration: 400,
        easing: Easing.in(Easing.ease),
      }, (finished) => {
        if (finished && onComplete) {
          runOnJS(onComplete)();
        }
      })
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  const getBadgeConfig = () => {
    switch (type) {
      case 'study-time':
        return {
          icon: 'time' as const,
          color: '#6366f1',
          backgroundColor: 'rgba(99, 102, 241, 0.15)',
          text: `+${value}m`,
        };
      case 'rank-up':
        return {
          icon: 'arrow-up' as const,
          color: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          text: `↑${value}`,
        };
      case 'rank-down':
        return {
          icon: 'arrow-down' as const,
          color: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.15)',
          text: `↓${value}`,
        };
      case 'streak':
        return {
          icon: 'flame' as const,
          color: '#f59e0b',
          backgroundColor: 'rgba(245, 158, 11, 0.15)',
          text: `${value} day streak!`,
        };
      case 'milestone':
        return {
          icon: 'trophy' as const,
          color: '#f59e0b',
          backgroundColor: 'rgba(245, 158, 11, 0.15)',
          text: `Milestone!`,
        };
      case 'points':
        return {
          icon: 'star' as const,
          color: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          text: `+${value} pts`,
        };
    }
  };

  const config = getBadgeConfig();

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <View style={[styles.badge, { backgroundColor: config.backgroundColor }]}>
        <Ionicons name={config.icon} size={20} color={config.color} />
        <Text style={[styles.text, { color: config.color }]}>
          {config.text}
        </Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 1000,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  text: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
