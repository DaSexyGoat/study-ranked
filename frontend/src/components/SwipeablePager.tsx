// Web version - uses ScrollView
import React from 'react';
import { View, ScrollView, Dimensions } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface SwipeablePagerProps {
  children: React.ReactNode[];
  onPageSelected: (index: number) => void;
  initialPage?: number;
}

export function SwipeablePager({ children, onPageSelected, initialPage = 0 }: SwipeablePagerProps) {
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
