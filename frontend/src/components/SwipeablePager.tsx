// Native version - uses PagerView
import React from 'react';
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
      {children}
    </PagerView>
  );
}
