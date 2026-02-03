import React, { useEffect } from 'react';
import { ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  FadeIn,
  FadeOut,
  SlideInRight,
  SlideOutLeft,
} from 'react-native-reanimated';

interface PageTransitionProps {
  children: React.ReactNode;
  style?: ViewStyle;
  type?: 'fade' | 'slide' | 'scale';
}

/**
 * PageTransition - Smooth animated wrapper for page/screen transitions
 * Provides natural, app-like transitions between screens
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  style,
  type = 'fade',
}) => {
  const opacity = useSharedValue(0);
  const translateX = useSharedValue(type === 'slide' ? 20 : 0);
  const scale = useSharedValue(type === 'scale' ? 0.95 : 1);

  useEffect(() => {
    // Animate in
    opacity.value = withTiming(1, {
      duration: 300,
      easing: Easing.out(Easing.ease),
    });

    if (type === 'slide') {
      translateX.value = withSpring(0, {
        damping: 20,
        stiffness: 120,
      });
    }

    if (type === 'scale') {
      scale.value = withSpring(1, {
        damping: 15,
        stiffness: 150,
      });
    }
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Animated.View style={[{ flex: 1 }, style, animatedStyle]}>
      {children}
    </Animated.View>
  );
};

/**
 * Pre-configured page transition animations for common use cases
 */
export const pageTransitions = {
  fadeIn: FadeIn.duration(300),
  fadeOut: FadeOut.duration(200),
  slideInRight: SlideInRight.duration(300),
  slideOutLeft: SlideOutLeft.duration(200),
};
