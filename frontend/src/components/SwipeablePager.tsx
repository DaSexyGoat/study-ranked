import React from 'react';
import { View, ScrollView, Dimensions, Platform } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface SwipeablePagerProps {
  children: React.ReactNode[];
  onPageSelected: (index: number) => void;
  initialPage?: number;
}

// Web-compatible swipeable pager using ScrollView
export function SwipeablePager({ children, onPageSelected, initialPage = 0 }: SwipeablePagerProps) {
  if (Platform.OS === 'web') {
    return (
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const page = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          onPageSelected(page);
        }}
        style={{ flex: 1 }}
      >
        {children.map((child, index) => (
          <View key={index} style={{ width: SCREEN_WIDTH }}>
            {child}
          </View>
        ))}
      </ScrollView>
    );
  }

  // For native platforms, dynamically require PagerView
  // This prevents web from trying to import native modules
  try {
    const PagerView = require('react-native-pager-view').default;
    
    return (
      <PagerView
        style={{ flex: 1 }}
        initialPage={initialPage}
        onPageSelected={(e: any) => {
          onPageSelected(e.nativeEvent.position);
        }}
      >
        {children}
      </PagerView>
    );
  } catch (error) {
    // Fallback to ScrollView if PagerView fails to load
    return (
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const page = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          onPageSelected(page);
        }}
        style={{ flex: 1 }}
      >
        {children.map((child, index) => (
          <View key={index} style={{ width: SCREEN_WIDTH }}>
            {child}
          </View>
        ))}
      </ScrollView>
    );
  }
}
