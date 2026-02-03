// Native version - uses PagerView
import React from 'react';
import { View, StyleSheet } from 'react-native';
import PagerView from 'react-native-pager-view';

interface SwipeablePagerProps {
  children: React.ReactNode[];
  onPageSelected: (index: number) => void;
  initialPage?: number;
}

export function SwipeablePager({ children, onPageSelected, initialPage = 0 }: SwipeablePagerProps) {
  return (
    <PagerView
      style={{ flex: 1 }}
      initialPage={initialPage}
      onPageSelected={(e: any) => {
        onPageSelected(e.nativeEvent.position);
      }}
    >
      {React.Children.map(children, (child, index) => (
        <View key={index} style={StyleSheet.absoluteFillObject} collapsable={false}>
          {child}
        </View>
      ))}
    </PagerView>
  );
}
