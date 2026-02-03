/**
 * Animation Utilities - Reanimated v3
 * 
 * Centralized animation configurations and helper functions
 * for consistent, smooth animations throughout the app
 */

import { withSpring, withTiming, withDelay, withSequence, Easing } from 'react-native-reanimated';

/**
 * Spring Configurations
 */
export const springs = {
  // Gentle, soft spring for subtle movements
  soft: {
    damping: 20,
    stiffness: 90,
    mass: 1,
  },
  // Medium spring for general UI interactions
  medium: {
    damping: 15,
    stiffness: 120,
    mass: 1,
  },
  // Bouncy spring for playful interactions
  bouncy: {
    damping: 10,
    stiffness: 100,
    mass: 0.8,
  },
  // Snappy spring for quick responses
  snappy: {
    damping: 18,
    stiffness: 180,
    mass: 0.5,
  },
};

/**
 * Timing Configurations
 */
export const timings = {
  // Quick transitions (100-200ms)
  quick: {
    duration: 150,
    easing: Easing.out(Easing.ease),
  },
  // Standard transitions (200-400ms)
  standard: {
    duration: 300,
    easing: Easing.out(Easing.cubic),
  },
  // Smooth transitions (400-600ms)
  smooth: {
    duration: 500,
    easing: Easing.inOut(Easing.ease),
  },
  // Slow transitions (600ms+)
  slow: {
    duration: 800,
    easing: Easing.inOut(Easing.cubic),
  },
};

/**
 * Easing Functions
 */
export const easings = {
  // Natural, organic easing
  easeOut: Easing.out(Easing.cubic),
  easeIn: Easing.in(Easing.cubic),
  easeInOut: Easing.inOut(Easing.cubic),
  // Elastic, bouncy easing
  elastic: Easing.elastic(1.2),
  // Back easing (slight overshoot)
  back: Easing.back(1.5),
  // Bezier curves for custom feel
  videogame: Easing.bezier(0.25, 0.1, 0.25, 1.0), // Snappy, game-like
  smooth: Easing.bezier(0.4, 0.0, 0.2, 1.0), // Material Design standard
};

/**
 * Animation Presets
 */

// Fade In Animation
export const fadeIn = (delay = 0) => {
  return withDelay(
    delay,
    withTiming(1, { duration: 400, easing: easings.easeOut })
  );
};

// Fade Out Animation
export const fadeOut = (delay = 0) => {
  return withDelay(
    delay,
    withTiming(0, { duration: 300, easing: easings.easeIn })
  );
};

// Slide Up Animation
export const slideUp = (distance = 20, delay = 0) => {
  return withDelay(
    delay,
    withSpring(-distance, springs.medium)
  );
};

// Scale In Animation
export const scaleIn = (delay = 0) => {
  return withDelay(
    delay,
    withSpring(1, springs.bouncy)
  );
};

// Scale Out Animation
export const scaleOut = (delay = 0) => {
  return withDelay(
    delay,
    withTiming(0, timings.quick)
  );
};

// Pulse Animation (for live indicators, notifications)
export const pulse = () => {
  return withSequence(
    withTiming(1.15, { duration: 600, easing: easings.easeOut }),
    withTiming(1.0, { duration: 600, easing: easings.easeIn })
  );
};

// Bounce Animation (for gamification elements)
export const bounce = () => {
  return withSequence(
    withSpring(1.2, { damping: 8, stiffness: 200 }),
    withSpring(1.0, springs.medium)
  );
};

// Shake Animation (for errors, attention)
export const shake = () => {
  return withSequence(
    withTiming(-10, { duration: 50 }),
    withTiming(10, { duration: 50 }),
    withTiming(-10, { duration: 50 }),
    withTiming(10, { duration: 50 }),
    withTiming(0, { duration: 50 })
  );
};

// Bar Growth Animation (for charts)
export const barGrowth = (targetHeight: number, delay = 0, duration = 800) => {
  return withDelay(
    delay,
    withTiming(targetHeight, {
      duration,
      easing: easings.videogame,
    })
  );
};

// Counter Animation (for animating numbers)
export const counterAnimation = (target: number, duration = 1000) => {
  return withTiming(target, {
    duration,
    easing: Easing.out(Easing.ease),
  });
};

// Glow Pulse (for highlighting new activity)
export const glowPulse = () => {
  return withSequence(
    withTiming(1, { duration: 400, easing: easings.easeOut }),
    withTiming(0.3, { duration: 800, easing: easings.easeIn }),
    withTiming(1, { duration: 400, easing: easings.easeOut })
  );
};

// Float Up Animation (for badges, achievements)
export const floatUp = (distance = 50, duration = 2000) => {
  return withTiming(-distance, {
    duration,
    easing: Easing.out(Easing.cubic),
  });
};

// Staggered List Animation Helper
export const staggerDelay = (index: number, baseDelay = 0, itemDelay = 100) => {
  return baseDelay + index * itemDelay;
};

/**
 * Layout Transition Configs
 */
export const layoutTransitions = {
  spring: springs.medium,
  timing: timings.standard,
};
