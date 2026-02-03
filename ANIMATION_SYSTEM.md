# Animation System - Study Ranked App

## Overview
Comprehensive animation system using React Native Reanimated v3 for smooth, game-like interactions throughout the app.

## New Components Created

### 1. Animation Utilities (`/src/animations/animations.ts`)
- **Spring configurations**: soft, medium, bouncy, snappy
- **Timing configurations**: quick, standard, smooth, slow
- **Easing functions**: videogame, smooth, elastic, back
- **Animation presets**: fadeIn, fadeOut, slideUp, scaleIn, pulse, bounce, shake, barGrowth, etc.
- **Helper functions**: staggerDelay for sequential animations

### 2. AnimatedNumber (`/src/components/AnimatedNumber.tsx`)
- Smoothly animates number changes
- Perfect for counters, study time, rank points
- Configurable duration and decimal places
- Custom formatter support

### 3. FloatingBadge (`/src/components/FloatingBadge.tsx`)
- Floating notification badges for gamification
- Types: study-time, rank-up, rank-down, streak, milestone, points
- Floats up and fades out automatically
- Color-coded based on type

### 4. RankChangeIndicator (`/src/components/RankChangeIndicator.tsx`)
- Shows rank position changes with arrows
- Green for rank up, red for rank down
- Bounce-in animation on appearance
- Compact badge design

### 5. AnimatedLeaderboardItem (`/src/components/AnimatedLeaderboardItem.tsx`)
- **Staggered slide-in** on mount (60ms delay per item)
- **Layout animations** for smooth position changes
- **Pulse highlight** for current user
- **Rank change indicators** with auto-hide
- **Haptic feedback** on interactions
- **"Studying" live indicator** with green dot
- Follow/message action buttons with feedback

### 6. PageTransition (`/src/components/PageTransition.tsx`)
- Smooth wrapper for page/screen transitions
- Types: fade, slide, scale
- 300ms duration with easing
- Pre-configured transition presets

### 7. AnimatedRefreshIndicator (`/src/components/AnimatedRefreshIndicator.tsx`)
- Custom animated refresh spinner
- Continuous rotation + pulse scale
- Replaces default pull-to-refresh
- Themed colors

### 8. AnimatedButton (`/src/components/AnimatedButton.tsx`)
- Scale animation on press (0.95x)
- **Haptic feedback** (light on press-in, medium on press)
- Variants: primary, secondary, outline, danger
- Sizes: small, medium, large
- Icon support with automatic spacing

### 9. Enhanced SchoolBarChart (`/src/components/SchoolBarChart.tsx`)
**New Features:**
- **Staggered bar growth** animation on mount (80ms delay per bar)
- **Glow pulse effect** when bars update (indicates new activity)
- **Smooth height transitions** when data changes
- **Fade-in animations** for logos, names, and student counts
- **Videogame-feel easing** (Bezier curve)
- `updatedSchoolIds` prop to trigger glow on specific bars

### 10. Animated Tab Bar (`/app/(tabs)/_layout.tsx`)
**New Features:**
- **Scale animation** on tab icons when focused (1.15x)
- **Haptic feedback** on tab change
- Smooth transition between tabs
- Icon bounce effect

## Animation Principles

### Timing
- **Quick actions**: 150-200ms (button presses, toggles)
- **Standard transitions**: 300-400ms (page changes, modals)
- **Smooth animations**: 500-600ms (list items, charts)
- **Slow animations**: 800-1000ms (bar growth, counters)

### Staggering
- List items: 60-80ms delay between items
- Bar charts: 80-100ms delay between bars
- Creates waterfall effect

### Easing
- **Videogame feel**: Bezier(0.25, 0.1, 0.25, 1.0) - snappy
- **Standard**: Cubic easing - smooth and natural
- **Elastic/Bouncy**: For playful interactions

### Haptics
- **Light impact**: Button press-in, tab change
- **Medium impact**: Button press (action confirmed)
- **Heavy impact**: Important actions (study start/end)

## Usage Examples

### Bar Chart with Animations
```tsx
<SchoolBarChart
  schools={schoolsData}
  onSchoolPress={handleSchoolPress}
  updatedSchoolIds={['school_1', 'school_2']} // These bars will glow
/>
```

### Animated Leaderboard
```tsx
<AnimatedLeaderboardItem
  user={userData}
  rank={1}
  previousRank={3} // Will show +2 rank change
  index={0}
  isCurrentUser={true}
  onPress={handleUserPress}
  onFollow={handleFollow}
  isFollowing={true}
/>
```

### Floating Badge
```tsx
const [showBadge, setShowBadge] = useState(false);

{showBadge && (
  <FloatingBadge
    type="study-time"
    value={30}
    onComplete={() => setShowBadge(false)}
  />
)}
```

### Animated Button
```tsx
<AnimatedButton
  title="Start Studying"
  icon="play"
  variant="primary"
  size="large"
  onPress={handleStart}
  haptic={true}
/>
```

### Page Transition
```tsx
<PageTransition type="fade">
  <YourScreen />
</PageTransition>
```

## Performance Optimizations

1. **useNativeDriver: true** - All animations run on native thread
2. **Layout animations** use Reanimated's native layout transitions
3. **Memoization** - Components only re-render when necessary
4. **Shared values** - Efficient animation state management
5. **Worklets** - Animation logic runs on UI thread

## Video Game Feel

The app now has a satisfying, responsive feel similar to modern games:

- **Immediate feedback**: Every interaction has visual/haptic response
- **Smooth motion**: No jarring transitions or instant changes
- **Progress indicators**: Bars grow, numbers count up
- **Celebration moments**: Floating badges for achievements
- **Spatial awareness**: Staggered animations show flow direction
- **Intentional design**: Every animation has purpose

## Next Steps (Future Enhancements)

1. **Confetti animation** for milestone achievements
2. **Particle effects** for winner banner
3. **Progress ring animations** around avatars while studying
4. **Streak flame animation** that gets bigger with longer streaks
5. **Shimmer loading states** for data fetching
6. **Pull-to-refresh custom animation** matching app theme
7. **Swipe gestures** for dismissing items
8. **3D card flip** for showing user details

## Testing Recommendations

Test on:
- Different screen sizes
- Both iOS and Android
- Low-end devices (ensure 60fps)
- Dark/light mode transitions
- Slow motion (iOS Accessibility > Slow Animations)

Monitor:
- Frame drops during animations
- Memory usage
- Battery impact
