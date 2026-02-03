# Swipeable Immersive Study Mode

## Overview
The immersive study mode now features a swipeable interface with three full-screen views that users can navigate between during their study sessions.

## Features

### 1. Timer View (Default)
- **Full-screen timer** with animated glow effect
- **Progress bar** that fills the screen from left to right (only visible on timer view)
- **Entry animation**: Circle expands to fill entire screen
- **Exit gesture**: Tap anywhere to bring up confirmation dialog
- **Hint text**: "Tap to pause • Swipe for rankings"

### 2. Personal Rankings View
Shows a focused view of the user's position in the monthly leaderboard:
- **User above** current user (if not #1)
- **Current user** (highlighted with accent color)
- **User below** current user
- **Live indicator**: Shows if a user is currently studying
- **Real-time updates**: Rankings refresh every 60 seconds
- **Study time display**: Shows monthly study hours in readable format

### 3. School Rankings View
Shows the user's school position in the monthly school competition:
- **School above** current school (if not #1)
- **Current school** (highlighted with accent color and border)
- **School below** current school
- **Active count**: Shows number of currently studying students
- **Live additions**: Displays "+Xm" for recent study time additions
- **Real-time updates**: Rankings refresh every 60 seconds

## User Experience

### Navigation
- **Horizontal swipe**: Navigate between the three views
- **Pagination dots**: Appear when swiping, auto-hide after 3 seconds
- **Seamless gestures**: Works with native swipe feel

### Visual Design
- **Dark theme**: Optimized for focus and reduced eye strain
- **Accent color integration**: Uses school's accent color for highlights
- **Smooth animations**: All transitions are fluid and performant
- **Clear hierarchy**: Current user/school is always visually distinct

### Exit Confirmation
- **Consistent behavior**: Tap gesture works on all three views
- **Solid overlay**: Dark semi-opaque background (not transparent)
- **Clear warning**: "You will lose your streak!"
- **Two options**: 
  - "Never Mind" (continue session)
  - "Quit" (end session)

## Technical Implementation

### Architecture
```
ImmersiveStudyMode Component
├── PagerView (3 pages)
│   ├── Page 1: Timer View
│   ├── Page 2: Personal Rankings
│   └── Page 3: School Rankings
├── Pagination Dots (auto-hide)
├── Exit Confirmation Modal
└── Celebration Screen (on completion)
```

### Data Sources
- **Personal Rankings**: `/api/leaderboard/global?period=month`
- **School Rankings**: `/api/leaderboard/schools/monthly`
- **Update Frequency**: Every 60 seconds while visible

### Key Technologies
- `react-native-pager-view`: Horizontal swipeable pages
- `react-native-reanimated`: Smooth animations
- `react-native-gesture-handler`: Tap gestures
- Real-time data fetching with auto-refresh

### Props Interface
```typescript
interface ImmersiveStudyModeProps {
  isVisible: boolean;
  elapsedTime: number;
  totalTime?: number;
  accentColor: string;
  studyMode: 'free' | 'pomodoro' | 'lockin';
  onExit: () => void;
  onComplete?: () => void;
  userId: string;           // NEW: User ID for rankings
  userSchoolId?: string;    // NEW: School ID for school rankings
}
```

## Rankings Display Logic

### Personal Rankings
1. Fetch global leaderboard (monthly period)
2. Find current user's position
3. Display:
   - User at position N-1 (if exists)
   - Current user at position N (highlighted)
   - User at position N+1 (if exists)

### School Rankings
1. Fetch school leaderboard (monthly period)
2. Find user's school position
3. Display:
   - School at position N-1 (if exists)
   - User's school at position N (highlighted)
   - School at position N+1 (if exists)
4. Handle edge case: If user has no school, show friendly message

## Styling Highlights

### Current User/School Indicators
- **Background**: Darker shade (#2a2a2a)
- **Border**: 2px solid accent color
- **Text color**: Accent color (#6366f1 by default)

### Live Study Indicators
- **Green dot**: Pulsing indicator
- **Text**: "Studying now" in green (#10b981)

### Pagination Dots
- **Inactive**: Small gray dots
- **Active**: Elongated dot in accent color
- **Animation**: Fade in on swipe, fade out after 3s

## Performance Considerations
- **Lazy data loading**: Rankings only fetch when visible
- **Optimized re-renders**: Using React.memo patterns
- **Efficient updates**: Only refresh data every 60s
- **Smooth animations**: Using native driver where possible

## Future Enhancements
- [ ] Pull-to-refresh on rankings views
- [ ] Tap on user/school to view profile
- [ ] Historical ranking trends (weekly view)
- [ ] Achievements and badges display
- [ ] Custom swipe animations per page
