# Timer Border Progress Visualization

## How the Border Animation Works

### Border Fill Pattern (Clockwise from Top-Left)

```
START →→→→→→→→→→→→→→→→→→→→→ (Top Edge)
↓                                    ↓
↓                                    ↓
↓         TIMER DISPLAY              ↓
↓         HH:MM:SS                   ↓ (Right Edge)
↓                                    ↓
↓                                    ↓
↓←←←←←←←←←←←←←←←←←←←←←←←←←←←← END
        (Bottom Edge)         (Left Edge)
```

### Progress Examples:

#### 25% Progress (First Quarter):
```
███████████████████████████████████
█                                 █
█         00:15:00                █
█                                 █
█                                 █
█                                 █
█                                 █
███                               █
```

#### 50% Progress (Halfway):
```
███████████████████████████████████
█                                 █
█         00:30:00                █
█                                 █
█                                 █
█                                 █
█                                 █
███████████████████████████████████
```

#### 75% Progress (Three Quarters):
```
███████████████████████████████████
█                                 █
█         00:45:00                █
█                                 █
█                                 █
█                                 █
█                                 █
███████████████████████████████████
███████████████████████████████   █
```

#### 100% Progress (Complete):
```
███████████████████████████████████
█                                 █
█         01:00:00                █
█                                 █
█                                 █
█                                 █
█                                 █
███████████████████████████████████
███████████████████████████████████
```

## Mode-Specific Behaviors

### 🍅 Pomodoro Mode
**Duration**: 45 minutes study / 15 minutes break
**Border Behavior**: 
- Study phase: Border fills from 0% → 100% over 45 minutes
- Border color: Primary theme color (blue/purple)
- Break phase: Border is green and indicates break time remaining
- After break: Resets to 0% for next pomodoro cycle

**Example Timeline**:
```
0:00  → Border: 0%   [Empty]
11:15 → Border: 25%  [Top edge filled]
22:30 → Border: 50%  [Top + Right edges filled]
33:45 → Border: 75%  [Top + Right + Bottom edges filled]
45:00 → Border: 100% [Complete! Break starts]
```

### 🔒 Lock-In Mode
**Duration**: User-defined (e.g., 2 hours)
**Border Behavior**:
- Border fills from 0% → 100% over entire session duration
- No breaks - continuous study
- Border color: Primary theme color
- Shows percentage of total session

**Example Timeline (2 hour session)**:
```
0:00  → Border: 0%   [Empty]           "0% of 2h session"
0:30  → Border: 25%  [Quarter filled]  "25% of 2h session"
1:00  → Border: 50%  [Half filled]     "50% of 2h session"
1:30  → Border: 75%  [Three-quarters]  "75% of 2h session"
2:00  → Border: 100% [Complete!]       "100% of 2h session"
```

### ⏱️ Free Mode (Stopwatch)
**Duration**: Unlimited
**Border Behavior**:
- Border fills from 0% → 100% every hour
- Automatically resets after each hour
- Provides visual feedback without time pressure
- Shows current hour number

**Example Timeline**:
```
0:00  → Border: 0%   [Empty]         "Hour 1"
0:15  → Border: 25%  [Quarter]       "Hour 1"
0:30  → Border: 50%  [Half]          "Hour 1"
0:45  → Border: 75%  [Three-quarter] "Hour 1"
1:00  → Border: 100% → RESET → 0%    "Hour 2" ← Resets here!
1:15  → Border: 25%  [Quarter]       "Hour 2"
2:00  → Border: 100% → RESET → 0%    "Hour 3" ← Resets again!
```

## Visual Feedback Psychology

### Why This Works:

1. **Peripheral Awareness**: 
   - Border is visible in peripheral vision without demanding focus
   - User knows progress without checking the time constantly

2. **Gamification**:
   - Watching the border fill creates a sense of progress
   - Completing the border loop provides satisfaction

3. **Time Perception**:
   - Visual progress makes time feel more tangible
   - Reduces anxiety about how long you've been studying

4. **Minimal Distraction**:
   - Border is subtle (8px thick)
   - Doesn't interfere with the main timer display
   - Color provides information at a glance

## Color Coding

```
🟦 Primary (Blue/Purple) → Studying
🟢 Green               → Break Time
🔴 Red                 → End Session Button
```

## Implementation Technical Details

### Border Calculation Algorithm:
```typescript
const perimeter = 2 * (SCREEN_WIDTH + SCREEN_HEIGHT)
const progressLength = perimeter * progress

// Example with 390x844 screen:
// perimeter = 2 * (390 + 844) = 2468 pixels
// At 50% progress: progressLength = 1234 pixels
// This fills: Top (390px) + Right (844px) = 1234px
```

### Segment Distribution:
1. **Top edge** (0% → ~16%): Left to right across width
2. **Right edge** (~16% → ~50%): Top to bottom along height
3. **Bottom edge** (~50% → ~66%): Right to left across width
4. **Left edge** (~66% → 100%): Bottom to top along height

This creates a smooth, clockwise animation that naturally draws the eye around the screen's perimeter.
