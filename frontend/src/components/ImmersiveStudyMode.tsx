import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  StatusBar,
  TouchableOpacity,
  Modal,
  Image,
  ActivityIndicator,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  interpolate,
  Extrapolate,
  runOnJS,
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { api } from '../services/api';
import { SwipeablePager } from './SwipeablePager';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ImmersiveStudyModeProps {
  isVisible: boolean;
  elapsedTime: number;
  totalTime?: number; // For pomodoro/lockin modes
  accentColor: string;
  studyMode: 'free' | 'pomodoro' | 'lockin';
  onExit: () => void;
  onComplete?: () => void;
  userId: string;
  userSchoolId?: string;
}

export function ImmersiveStudyMode({
  isVisible,
  elapsedTime,
  totalTime,
  accentColor,
  studyMode,
  onExit,
  onComplete,
  userId,
  userSchoolId,
}: ImmersiveStudyModeProps) {
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [showDots, setShowDots] = useState(false);
  const [personalRankings, setPersonalRankings] = useState<any[]>([]);
  const [schoolRankings, setSchoolRankings] = useState<any[]>([]);
  const [loadingRankings, setLoadingRankings] = useState(false);
  
  const pagerRef = useRef<any>(null);
  const dotsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Animation values
  const circleScale = useSharedValue(0);
  const overlayOpacity = useSharedValue(0);
  const progressValue = useSharedValue(0);
  const glowIntensity = useSharedValue(1);
  const celebrationScale = useSharedValue(0);
  const dotsOpacity = useSharedValue(0);

  // Fetch rankings data
  const fetchRankings = async () => {
    if (!isVisible || loadingRankings) return;
    
    setLoadingRankings(true);
    try {
      // Fetch personal rankings (DAILY leaderboard for personal)
      const globalResponse = await api.get('/leaderboard/global', {
        params: { period: 'day', limit: 100 }
      });
      
      const globalUsers = globalResponse.data;
      const currentUserIndex = globalUsers.findIndex((u: any) => u.user_id === userId);
      
      // Get user above, current user, and user below
      const personalData = [];
      if (currentUserIndex > 0) {
        personalData.push({ ...globalUsers[currentUserIndex - 1], rank: currentUserIndex });
      }
      personalData.push({ ...globalUsers[currentUserIndex], rank: currentUserIndex + 1, isCurrentUser: true });
      if (currentUserIndex < globalUsers.length - 1) {
        personalData.push({ ...globalUsers[currentUserIndex + 1], rank: currentUserIndex + 2 });
      }
      
      setPersonalRankings(personalData);
      
      // Fetch school rankings if user has a school (MONTHLY for schools)
      if (userSchoolId) {
        const schoolResponse = await api.get('/leaderboard/schools/monthly');
        const schools = schoolResponse.data;
        const currentSchoolIndex = schools.findIndex((s: any) => s.school_id === userSchoolId);
        
        // Get school above, current school, and school below
        const schoolData = [];
        if (currentSchoolIndex > 0) {
          schoolData.push({ ...schools[currentSchoolIndex - 1], rank: currentSchoolIndex });
        }
        schoolData.push({ ...schools[currentSchoolIndex], rank: currentSchoolIndex + 1, isCurrentSchool: true });
        if (currentSchoolIndex < schools.length - 1) {
          schoolData.push({ ...schools[currentSchoolIndex + 1], rank: currentSchoolIndex + 2 });
        }
        
        setSchoolRankings(schoolData);
      }
    } catch (error) {
      console.error('Failed to fetch rankings:', error);
    } finally {
      setLoadingRankings(false);
    }
  };

  // Show/hide dots with timeout
  const handlePageSwipe = () => {
    setShowDots(true);
    dotsOpacity.value = withTiming(1, { duration: 200 });
    
    // Clear existing timeout
    if (dotsTimeoutRef.current) {
      clearTimeout(dotsTimeoutRef.current);
    }
    
    // Hide dots after 3 seconds of inactivity
    dotsTimeoutRef.current = setTimeout(() => {
      dotsOpacity.value = withTiming(0, { duration: 400 }, () => {
        runOnJS(setShowDots)(false);
      });
    }, 3000);
  };

  // Fetch rankings on mount and every minute for real-time updates
  useEffect(() => {
    if (isVisible) {
      fetchRankings();
      
      const interval = setInterval(() => {
        fetchRankings();
      }, 60000); // Update every minute
      
      return () => clearInterval(interval);
    }
  }, [isVisible, userId, userSchoolId]);

  // Calculate progress (0 to 1)
  const getProgress = () => {
    if (!totalTime) {
      // Free mode: cycle every hour
      return (elapsedTime % 3600) / 3600;
    }
    return Math.min(elapsedTime / totalTime, 1);
  };

  // Check for completion
  useEffect(() => {
    if (totalTime && elapsedTime >= totalTime && !isCompleted) {
      setIsCompleted(true);
      if (onComplete) {
        onComplete();
      }
    }
  }, [elapsedTime, totalTime, isCompleted]);

  // Entry animation
  useEffect(() => {
    if (isVisible) {
      // Expand circle from small to full screen
      circleScale.value = withSpring(1, {
        damping: 20,
        stiffness: 90,
      });
      
      overlayOpacity.value = withTiming(1, { duration: 600 });
    } else {
      circleScale.value = withTiming(0, { duration: 400 });
      overlayOpacity.value = withTiming(0, { duration: 400 });
    }
  }, [isVisible]);

  // Update progress animation
  useEffect(() => {
    progressValue.value = withTiming(getProgress(), { duration: 1000 });
  }, [elapsedTime]);

  // Glow pulse effect
  useEffect(() => {
    if (isVisible) {
      const interval = setInterval(() => {
        glowIntensity.value = withTiming(
          glowIntensity.value === 1 ? 1.3 : 1,
          { duration: 1500 }
        );
      }, 1500);
      return () => clearInterval(interval);
    }
  }, [isVisible]);

  // Celebration animation
  useEffect(() => {
    if (isCompleted) {
      celebrationScale.value = withSpring(1, {
        damping: 10,
        stiffness: 100,
      });
    }
  }, [isCompleted]);

  // Circle expansion style
  const circleStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      circleScale.value,
      [0, 1],
      [0.3, Math.max(SCREEN_WIDTH, SCREEN_HEIGHT) * 2 / 280],
      Extrapolate.CLAMP
    );

    return {
      transform: [{ scale }],
      opacity: overlayOpacity.value,
    };
  });

  // Progress bar style (left-to-right fill)
  const progressBarStyle = useAnimatedStyle(() => {
    return {
      width: `${progressValue.value * 100}%`,
      backgroundColor: accentColor,
    };
  });

  // Timer glow effect
  const timerGlowStyle = useAnimatedStyle(() => {
    return {
      textShadowColor: accentColor,
      textShadowRadius: 40 * glowIntensity.value,
      shadowOpacity: 0.8 * glowIntensity.value,
    };
  });

  // Celebration animation style
  const celebrationStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: celebrationScale.value }],
      opacity: celebrationScale.value,
    };
  });

  // Dots opacity animation
  const dotsStyle = useAnimatedStyle(() => {
    return {
      opacity: dotsOpacity.value,
    };
  });

  // Tap gesture for exit - works on all screens
  const tapGesture = Gesture.Tap()
    .onEnd(() => {
      runOnJS(setShowExitDialog)(true);
    });

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatHours = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const formatDaysHoursMinutes = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const handleContinue = () => {
    setShowExitDialog(false);
  };

  const handleQuit = () => {
    setShowExitDialog(false);
    onExit();
  };

  // Render Timer View (Page 1)
  const renderTimerView = () => (
    <View style={{
      ...StyleSheet.absoluteFillObject,
      backgroundColor: '#000',
      borderWidth: 5,
      borderColor: '#00ff00',
    }}>
      {/* DEBUG: Hard-coded 50% red fill from bottom */}
      <View 
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: SCREEN_HEIGHT * 0.5,
          backgroundColor: '#ff0000',
          opacity: 0.8,
          zIndex: 1,
        }}
        pointerEvents="none"
      />
      
      {/* Background circle expansion */}
      <Animated.View 
        style={[styles.expandingCircle, circleStyle]} 
        pointerEvents="none"
      />

      {/* DEBUG LABEL */}
      <View style={{ position: 'absolute', top: 40, left: 20, zIndex: 999 }} pointerEvents="none">
        <Text style={{ color: '#00ff00', fontSize: 18, fontWeight: 'bold', backgroundColor: '#000' }}>
          DEBUG: CLOCK VIEW ACTIVE
        </Text>
        <Text style={{ color: '#ffffff', fontSize: 14, backgroundColor: '#000' }}>
          Screen: {SCREEN_WIDTH}x{SCREEN_HEIGHT}
        </Text>
        <Text style={{ color: '#ffff00', fontSize: 14, backgroundColor: '#000' }}>
          Red height: {SCREEN_HEIGHT * 0.5}
        </Text>
      </View>

      {/* Main content - centered */}
      <GestureDetector gesture={tapGesture}>
        <View style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: 'rgba(0,255,0,0.2)',
          zIndex: 3,
        }}>
          {/* Timer with glow */}
          <View style={styles.timerWrapper}>
            <Animated.Text style={[styles.timer, timerGlowStyle, { color: '#fff' }]}>
              {formatTime(elapsedTime)}
            </Animated.Text>
            
            {/* Subtle hint */}
            <Text style={styles.hintText}>Tap to pause • Swipe for rankings</Text>
          </View>
        </View>
      </GestureDetector>
    </View>
  );
            
            {/* Subtle hint */}
            <Text style={styles.hintText}>Tap to pause • Swipe for rankings</Text>
          </View>
        </View>
      </GestureDetector>
    </View>
  );

  // Render Personal Rankings View (Page 2)
  const renderPersonalRankingsView = () => {
    // Find the leader's study time for progress bar calculation
    const leaderStudyTime = personalRankings.length > 0 ? 
      Math.max(...personalRankings.map(u => u.period_study_time || u.total_study_time || 0)) : 1;
    
    return (
      <View style={styles.pageContainer}>
        <GestureDetector gesture={tapGesture}>
          <View style={styles.rankingsContainer}>
            <Text style={styles.rankingsTitle}>Daily Rankings</Text>
            <Text style={styles.rankingsSubtitle}>Today's Leaderboard</Text>
            
            {loadingRankings && personalRankings.length === 0 ? (
              <ActivityIndicator size="large" color={accentColor} style={styles.loader} />
            ) : (
              <View style={styles.rankingsList}>
                {personalRankings.map((user, index) => {
                  const studyTime = user.period_study_time || user.total_study_time || 0;
                  const progressPercent = leaderStudyTime > 0 ? (studyTime / leaderStudyTime) * 100 : 0;
                  
                  return (
                    <View
                      key={user.user_id}
                      style={[
                        styles.rankingItemWithProgress,
                        user.isCurrentUser && styles.currentUserItem,
                      ]}
                    >
                      {/* Background progress bar */}
                      <View style={[
                        styles.progressBarBackground,
                        { 
                          width: `${progressPercent}%`,
                          backgroundColor: user.isCurrentUser ? accentColor : '#333',
                          opacity: user.isCurrentUser ? 0.3 : 0.2,
                        }
                      ]} />
                      
                      {/* Content on top of progress bar */}
                      <View style={styles.rankingContent}>
                        <View style={styles.rankingLeft}>
                          <Text style={[styles.rankNumber, user.isCurrentUser && styles.currentUserText]}>
                            #{user.rank}
                          </Text>
                          {user.picture ? (
                            <Image source={{ uri: user.picture }} style={styles.userAvatar} />
                          ) : (
                            <View style={[styles.userAvatarPlaceholder, user.isCurrentUser && { backgroundColor: accentColor }]}>
                              <Text style={styles.avatarInitial}>{user.name?.charAt(0) || '?'}</Text>
                            </View>
                          )}
                          <View style={styles.userInfo}>
                            <Text style={[styles.userName, user.isCurrentUser && styles.currentUserText]}>
                              {user.name}
                            </Text>
                            {user.is_studying && (
                              <View style={styles.liveIndicator}>
                                <View style={styles.liveDot} />
                                <Text style={styles.liveText}>Studying now</Text>
                              </View>
                            )}
                          </View>
                        </View>
                        <View style={styles.rankingRight}>
                          <Text style={[styles.studyTime, user.isCurrentUser && styles.currentUserText]}>
                            {formatHours(studyTime)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
            
            <Text style={styles.swipeHint}>Swipe to see school rankings</Text>
          </View>
        </GestureDetector>
      </View>
    );
  };

  // Render School Rankings View (Page 3)
  const renderSchoolRankingsView = () => {
    // Find the max study time for bar chart scaling
    const maxStudyTime = schoolRankings.length > 0 ? 
      Math.max(...schoolRankings.map(s => s.monthly_study_seconds || 0)) : 1;
    
    return (
      <View style={styles.pageContainer}>
        <GestureDetector gesture={tapGesture}>
          <View style={styles.rankingsContainer}>
            <Text style={styles.rankingsTitle}>School Rankings</Text>
            <Text style={styles.rankingsSubtitle}>Monthly Competition</Text>
            
            {!userSchoolId ? (
              <View style={styles.noSchoolContainer}>
                <Ionicons name="school-outline" size={60} color="#666" />
                <Text style={styles.noSchoolText}>Join a school to see rankings</Text>
              </View>
            ) : loadingRankings && schoolRankings.length === 0 ? (
              <ActivityIndicator size="large" color={accentColor} style={styles.loader} />
            ) : (
              <View style={styles.barChartContainer}>
                {schoolRankings.map((school, index) => {
                  const studyTime = school.monthly_study_seconds || 0;
                  const barHeight = maxStudyTime > 0 ? (studyTime / maxStudyTime) * 200 : 0;
                  
                  return (
                    <View key={school.school_id} style={styles.barColumn}>
                      {/* Bar */}
                      <View style={styles.barWrapper}>
                        <View 
                          style={[
                            styles.bar,
                            { 
                              height: barHeight,
                              backgroundColor: school.isCurrentSchool ? accentColor : '#333',
                            }
                          ]}
                        >
                          {/* Active students indicator */}
                          <View style={styles.activeStudentsIndicator}>
                            <Ionicons name="people" size={12} color="#fff" />
                            <Text style={styles.activeStudentsText}>{school.active_students_count}</Text>
                          </View>
                        </View>
                      </View>
                      
                      {/* School info below bar */}
                      <View style={styles.barLabelContainer}>
                        <View style={[
                          styles.schoolCrestSmall,
                          school.isCurrentSchool && { borderColor: accentColor, borderWidth: 2 }
                        ]}>
                          <Text style={styles.schoolLogoSmall}>{school.logo || '🎓'}</Text>
                        </View>
                        <Text 
                          style={[
                            styles.schoolNameSmall, 
                            school.isCurrentSchool && { color: accentColor, fontWeight: 'bold' }
                          ]}
                          numberOfLines={1}
                        >
                          {school.name}
                        </Text>
                        <Text style={[
                          styles.barTimeLabel,
                          school.isCurrentSchool && { color: accentColor }
                        ]}>
                          {formatDaysHoursMinutes(studyTime)}
                        </Text>
                        <Text style={styles.rankBadge}>#{school.rank}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
            
            <Text style={styles.swipeHint}>Swipe left to return to timer</Text>
          </View>
        </GestureDetector>
      </View>
    );
  };

  return (
    <Modal
      visible={isVisible}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
    >
      <View style={[styles.container, { borderWidth: 5, borderColor: '#ff00ff' }]}>
        <StatusBar hidden />
        
        {/* Platform-agnostic swipeable pager */}
        <SwipeablePager
          initialPage={0}
          onPageSelected={(index) => {
            setCurrentPage(index);
            handlePageSwipe();
          }}
        >
          {/* Page 1: Timer View */}
          {renderTimerView()}
          
          {/* Page 2: Personal Rankings */}
          {renderPersonalRankingsView()}
          
          {/* Page 3: School Rankings */}
          {renderSchoolRankingsView()}
        </SwipeablePager>

        {/* Pagination Dots */}
        {showDots && (
          <Animated.View style={[styles.dotsContainer, dotsStyle]}>
            {[0, 1, 2].map((index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  currentPage === index && [styles.dotActive, { backgroundColor: accentColor }],
                ]}
              />
            ))}
          </Animated.View>
        )}

        {/* Exit confirmation dialog */}
        <Modal
          visible={showExitDialog}
          transparent
          animationType="fade"
          onRequestClose={handleContinue}
        >
          <View style={styles.dialogOverlay}>
            <View style={styles.dialogContent}>
              <Ionicons name="warning-outline" size={60} color="#f59e0b" />
              <Text style={styles.dialogTitle}>Are you sure you want to quit?</Text>
              <Text style={styles.dialogMessage}>You will lose your streak!</Text>
              
              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={[styles.dialogButton, styles.cancelButton]}
                  onPress={handleContinue}
                >
                  <Text style={styles.cancelButtonText}>Never Mind</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.dialogButton, styles.confirmButton]}
                  onPress={handleQuit}
                >
                  <Text style={styles.confirmButtonText}>Quit</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Celebration screen */}
        {isCompleted && (
          <Animated.View style={[styles.celebrationContainer, celebrationStyle]}>
            <View style={styles.celebrationContent}>
              <Ionicons name="trophy" size={80} color="#fbbf24" />
              <Text style={styles.celebrationTitle}>You earned a streak!</Text>
              <Text style={styles.celebrationSubtitle}>
                Great focus session! 🎉
              </Text>
              
              <TouchableOpacity
                style={[styles.celebrationButton, { backgroundColor: accentColor }]}
                onPress={onExit}
              >
                <Text style={styles.celebrationButtonText}>Awesome!</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  pagerView: {
    flex: 1,
  },
  pageContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  progressFillLeftToRight: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.3,
  },
  expandingCircle: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 280,
    backgroundColor: '#0a0a0a',
    alignSelf: 'center',
    top: '50%',
    marginTop: -140,
    zIndex: 2,
  },
  timerContentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  timerWrapper: {
    alignItems: 'center',
  },
  timer: {
    fontSize: 72,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
  },
  hintText: {
    marginTop: 40,
    fontSize: 13,
    color: '#666',
    opacity: 0.5,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  // Rankings Views
  rankingsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  rankingsTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  rankingsSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 40,
  },
  loader: {
    marginTop: 40,
  },
  rankingsList: {
    width: '100%',
    gap: 16,
  },
  rankingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 16,
  },
  rankingItemWithProgress: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 12,
    backgroundColor: '#1a1a1a',
  },
  progressBarBackground: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 16,
  },
  rankingContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  currentUserItem: {
    backgroundColor: '#2a2a2a',
    borderWidth: 2,
    borderColor: '#6366f1',
  },
  rankingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rankNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
    width: 40,
  },
  currentUserText: {
    color: '#6366f1',
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  userAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarInitial: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 6,
  },
  liveText: {
    fontSize: 12,
    color: '#10b981',
  },
  rankingRight: {
    alignItems: 'flex-end',
  },
  studyTime: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  // Bar Chart for Schools
  barChartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    width: '100%',
    height: 300,
    paddingHorizontal: 20,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 8,
  },
  barWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  bar: {
    width: '100%',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 8,
    minHeight: 40,
  },
  activeStudentsIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  activeStudentsText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  barLabelContainer: {
    alignItems: 'center',
    width: '100%',
  },
  schoolCrestSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  schoolLogoSmall: {
    fontSize: 16,
  },
  schoolNameSmall: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
    marginBottom: 4,
  },
  barTimeLabel: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  rankBadge: {
    fontSize: 10,
    color: '#666',
    fontWeight: 'bold',
  },
  noSchoolContainer: {
    alignItems: 'center',
    marginTop: 40,
  },
  noSchoolText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
  },
  swipeHint: {
    fontSize: 12,
    color: '#444',
    marginTop: 32,
    textAlign: 'center',
  },
  // Pagination Dots
  dotsContainer: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 8,
    zIndex: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#333',
  },
  dotActive: {
    width: 24,
    backgroundColor: '#6366f1',
  },
  // Dialog styles
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialogContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    width: '90%',
    maxWidth: 400,
  },
  dialogTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 20,
    textAlign: 'center',
  },
  dialogMessage: {
    fontSize: 16,
    color: '#f59e0b',
    marginTop: 8,
    marginBottom: 32,
    textAlign: 'center',
  },
  dialogButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  dialogButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#6366f1',
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  confirmButton: {
    backgroundColor: '#333',
    borderWidth: 1,
    borderColor: '#444',
  },
  confirmButtonText: {
    color: '#999',
    fontSize: 16,
    fontWeight: '600',
  },
  // Celebration styles
  celebrationContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  celebrationContent: {
    alignItems: 'center',
    padding: 32,
  },
  celebrationTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 24,
    textAlign: 'center',
  },
  celebrationSubtitle: {
    fontSize: 18,
    color: '#9ca3af',
    marginTop: 12,
    marginBottom: 40,
    textAlign: 'center',
  },
  celebrationButton: {
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 30,
  },
  celebrationButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
