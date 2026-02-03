import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  AppState,
  AppStateStatus,
  TextInput,
  ScrollView,
  Modal,
  Dimensions,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { api } from '../../src/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Rect } from 'react-native-svg';
import { useMusicDetection } from '../../src/hooks/useMusicDetection';
import { ImmersiveStudyMode } from '../../src/components/ImmersiveStudyMode';

type StudyMode = 'free' | 'pomodoro' | 'lockin';

interface StudySession {
  session_id: string;
  start_time: string;
  study_mode: string;
  duration_seconds: number;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Progress Border Component with Glow Effect
function ProgressBorder({ progress, color }: { progress: number; color: string }) {
  const borderThickness = 16; // Increased from 8 to 16
  const glowThickness = 8; // Additional glow layer
  const perimeter = 2 * (SCREEN_WIDTH + SCREEN_HEIGHT);
  const progressLength = perimeter * progress;

  const renderBorder = (thickness: number, opacity: number = 1) => {
    const segments: React.ReactNode[] = [];
    let remainingLength = progressLength;

    // Top border
    if (remainingLength > 0) {
      const topLength = Math.min(remainingLength, SCREEN_WIDTH);
      segments.push(
        <Rect
          key={`top-${thickness}`}
          x={0}
          y={0}
          width={topLength}
          height={thickness}
          fill={color}
          opacity={opacity}
        />
      );
      remainingLength -= topLength;
    }

    // Right border
    if (remainingLength > 0) {
      const rightLength = Math.min(remainingLength, SCREEN_HEIGHT);
      segments.push(
        <Rect
          key={`right-${thickness}`}
          x={SCREEN_WIDTH - thickness}
          y={0}
          width={thickness}
          height={rightLength}
          fill={color}
          opacity={opacity}
        />
      );
      remainingLength -= rightLength;
    }

    // Bottom border
    if (remainingLength > 0) {
      const bottomLength = Math.min(remainingLength, SCREEN_WIDTH);
      segments.push(
        <Rect
          key={`bottom-${thickness}`}
          x={SCREEN_WIDTH - bottomLength}
          y={SCREEN_HEIGHT - thickness}
          width={bottomLength}
          height={thickness}
          fill={color}
          opacity={opacity}
        />
      );
      remainingLength -= bottomLength;
    }

    // Left border
    if (remainingLength > 0) {
      const leftLength = Math.min(remainingLength, SCREEN_HEIGHT);
      segments.push(
        <Rect
          key={`left-${thickness}`}
          x={0}
          y={SCREEN_HEIGHT - leftLength}
          width={thickness}
          height={leftLength}
          fill={color}
          opacity={opacity}
        />
      );
    }

    return segments;
  };

  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width={SCREEN_WIDTH}
      height={SCREEN_HEIGHT}
      pointerEvents="none"
    >
      {/* Outer glow layers for soft effect */}
      {renderBorder(borderThickness + glowThickness * 2, 0.15)}
      {renderBorder(borderThickness + glowThickness, 0.3)}
      {/* Main border */}
      {renderBorder(borderThickness, 1)}
    </Svg>
  );
}

export default function StudyScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [isStudying, setIsStudying] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [studyMode, setStudyMode] = useState<StudyMode>('free');
  const [currentSession, setCurrentSession] = useState<StudySession | null>(null);
  const [showAdModal, setShowAdModal] = useState(false);
  const [adCountdown, setAdCountdown] = useState(15);
  const [currentMusic, setCurrentMusic] = useState('');
  const [currentSubject, setCurrentSubject] = useState('');
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [pomodoroStudyMins, setPomodoroStudyMins] = useState(45);
  const [pomodoroBreakMins, setPomodoroBreakMins] = useState(15);
  const [lockinHours, setLockinHours] = useState(2);
  const [isOnBreak, setIsOnBreak] = useState(false);
  const [breakTimeLeft, setBreakTimeLeft] = useState(0);
  const [showImmersive, setShowImmersive] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  
  // Enable music detection when studying
  const { isMusicPlaying } = useMusicDetection(isStudying);
  
  // Calculate total time for progress bar
  const getTotalTime = () => {
    if (studyMode === 'pomodoro' && !isOnBreak) {
      return pomodoroStudyMins * 60;
    } else if (studyMode === 'lockin') {
      return lockinHours * 3600;
    }
    return undefined; // Free mode has no fixed duration
  };
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const appStateRef = useRef(AppState.currentState);
  const leftAppTimeRef = useRef<number | null>(null);

  // Calculate progress for the border animation
  const getProgress = () => {
    if (studyMode === 'pomodoro' && !isOnBreak) {
      return Math.min(elapsedTime / (pomodoroStudyMins * 60), 1);
    } else if (studyMode === 'lockin') {
      return Math.min(elapsedTime / (lockinHours * 3600), 1);
    } else {
      // Free mode: progress resets every hour
      const hourProgress = (elapsedTime % 3600) / 3600;
      return hourProgress;
    }
  };

  const getBorderColor = () => {
    if (isOnBreak) return '#10b981'; // Green for break
    return colors.primary; // Primary color for studying
  };

  // App state handling for punishment ad
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, [isStudying, isOnBreak]);

  const handleAppStateChange = useCallback(async (nextAppState: AppStateStatus) => {
    if (isStudying && !isOnBreak) {
      if (appStateRef.current === 'active' && nextAppState.match(/inactive|background/)) {
        // User left the app while studying
        leftAppTimeRef.current = Date.now();
        if (currentSession) {
          await api.post(`/study/early-exit/${currentSession.session_id}`);
        }
      } else if (appStateRef.current.match(/inactive|background/) && nextAppState === 'active') {
        // User returned to app - show punishment ad
        if (leftAppTimeRef.current) {
          setShowAdModal(true);
          setAdCountdown(15);
        }
      }
    }
    appStateRef.current = nextAppState;
  }, [isStudying, isOnBreak, currentSession]);

  // Ad countdown
  useEffect(() => {
    if (showAdModal && adCountdown > 0) {
      const timer = setTimeout(() => setAdCountdown(adCountdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (adCountdown === 0) {
      setShowAdModal(false);
      leftAppTimeRef.current = null;
    }
  }, [showAdModal, adCountdown]);

  // Main timer
  useEffect(() => {
    if (isStudying && !showAdModal) {
      timerRef.current = setInterval(() => {
        setElapsedTime((prev) => {
          const newTime = prev + 1;
          
          // Check pomodoro break
          if (studyMode === 'pomodoro' && !isOnBreak) {
            if (newTime >= pomodoroStudyMins * 60) {
              startBreak();
            }
          }
          
          // Check lockin completion
          if (studyMode === 'lockin') {
            if (newTime >= lockinHours * 3600) {
              endSession();
            }
          }
          
          return newTime;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isStudying, showAdModal, studyMode, isOnBreak]);

  // Break timer
  useEffect(() => {
    if (isOnBreak && breakTimeLeft > 0) {
      const timer = setTimeout(() => setBreakTimeLeft(breakTimeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else if (isOnBreak && breakTimeLeft === 0) {
      endBreak();
    }
  }, [isOnBreak, breakTimeLeft]);

  const startBreak = () => {
    setIsOnBreak(true);
    setBreakTimeLeft(pomodoroBreakMins * 60);
  };

  const endBreak = () => {
    setIsOnBreak(false);
    setElapsedTime(0); // Reset for next pomodoro cycle
  };

  const startSession = async () => {
    try {
      const response = await api.post('/study/start', null, {
        params: { study_mode: studyMode }
      });
      setCurrentSession(response.data);
      setIsStudying(true);
      setElapsedTime(0);
      setShowImmersive(true); // Auto-enter immersive mode
      
      // Update music and subject
      if (currentMusic || currentSubject) {
        await api.put('/users/me', {
          current_music: currentMusic || null,
          current_subject: currentSubject || null,
        });
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to start session');
    }
  };

  const endSession = async () => {
    if (!currentSession) return;
    
    try {
      const response = await api.post(`/study/end/${currentSession.session_id}`, null, {
        params: { duration_seconds: elapsedTime }
      });
      
      setIsStudying(false);
      setCurrentSession(null);
      setElapsedTime(0);
      setIsOnBreak(false);
      setShowImmersive(false); // Exit immersive mode
      
      if (response.data.new_milestones?.length > 0) {
        Alert.alert(
          'Milestone Achieved!',
          'Congratulations! You reached a new milestone. Check your profile for details!'
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to end session');
    }
  };

  const handleStudyCompletion = () => {
    // Automatically end the session when time is up
    setShowCelebration(true);
    setTimeout(() => {
      endSession();
      setShowCelebration(false);
    }, 3000);
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getModeIcon = (mode: StudyMode) => {
    switch (mode) {
      case 'free': return 'infinite';
      case 'pomodoro': return 'timer';
      case 'lockin': return 'lock-closed';
    }
  };

  // Fullscreen Timer View
  if (showFullscreen && isStudying) {
    return (
      <View style={[styles.fullscreenContainer, { backgroundColor: colors.background }]}>
        <StatusBar hidden />
        <ProgressBorder progress={getProgress()} color={getBorderColor()} />
        
        <View style={styles.fullscreenContent}>
          {/* Header with minimize button */}
          <View style={styles.fullscreenHeader}>
            <TouchableOpacity
              style={styles.minimizeButton}
              onPress={() => setShowFullscreen(false)}
            >
              <Ionicons name="chevron-down" size={24} color="#666" />
            </TouchableOpacity>
            <Text style={[styles.fullscreenMode, { color: '#666' }]}>
              {studyMode === 'free' ? 'Free Study' : studyMode === 'pomodoro' ? 'Pomodoro' : 'Lock In Mode'}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          {/* Main Timer - Very Prominent */}
          <View style={styles.fullscreenTimerWrapper}>
            {isOnBreak && (
              <View style={styles.fullscreenBreakBadge}>
                <Ionicons name="cafe" size={24} color="#10b981" />
                <Text style={styles.fullscreenBreakText}>Break Time</Text>
              </View>
            )}
            
            <Text style={[styles.fullscreenTimer, { color: isOnBreak ? '#10b981' : colors.primary }]}>
              {formatTime(isOnBreak ? breakTimeLeft : elapsedTime)}
            </Text>

            {/* Progress indicator text */}
            <View style={styles.progressIndicator}>
              {studyMode === 'pomodoro' && !isOnBreak && (
                <Text style={styles.progressText}>
                  {Math.round(getProgress() * 100)}% Complete
                </Text>
              )}
              {studyMode === 'lockin' && (
                <Text style={styles.progressText}>
                  {Math.round(getProgress() * 100)}% of {lockinHours}h session
                </Text>
              )}
              {studyMode === 'free' && (
                <Text style={styles.progressText}>
                  Hour {Math.floor(elapsedTime / 3600) + 1}
                </Text>
              )}
            </View>

            {/* Subject and Music info */}
            <View style={styles.fullscreenInfo}>
              {currentSubject && (
                <View style={styles.fullscreenInfoRow}>
                  <Ionicons name="book" size={18} color="#666" />
                  <Text style={styles.fullscreenInfoText}>{currentSubject}</Text>
                </View>
              )}
              {currentMusic && (
                <View style={styles.fullscreenInfoRow}>
                  <Ionicons name="musical-notes" size={18} color="#666" />
                  <Text style={styles.fullscreenInfoText}>{currentMusic}</Text>
                </View>
              )}
            </View>
          </View>

          {/* End Session Button - Less Prominent */}
          <TouchableOpacity
            style={styles.fullscreenEndButton}
            onPress={endSession}
          >
            <Text style={styles.fullscreenEndText}>End Session</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: colors.text }]}>Hello, {user?.name?.split(' ')[0] || 'Student'}!</Text>
          <Text style={styles.subtitle}>Ready to study?</Text>
        </View>

        {/* Timer Display */}
        <View style={[styles.timerContainer, { borderColor: isStudying ? colors.primary : '#333' }]}>
          <Text style={[styles.timer, { color: isStudying ? colors.primary : colors.text }]}>
            {formatTime(elapsedTime)}
          </Text>
          {isOnBreak && (
            <View style={styles.breakBadge}>
              <Ionicons name="cafe" size={16} color="#10b981" />
              <Text style={styles.breakText}>Break: {formatTime(breakTimeLeft)}</Text>
            </View>
          )}
          <Text style={styles.modeLabel}>
            {studyMode === 'free' ? 'Free Study' : studyMode === 'pomodoro' ? 'Pomodoro' : 'Lock In Mode'}
          </Text>
        </View>

        {/* Study Controls */}
        {!isStudying ? (
          <View style={styles.controls}>
            {/* Mode Selector */}
            <TouchableOpacity
              style={styles.modeButton}
              onPress={() => setShowModeSelector(true)}
            >
              <Ionicons name={getModeIcon(studyMode)} size={24} color="#6366f1" />
              <Text style={styles.modeButtonText}>Change Mode</Text>
            </TouchableOpacity>

            {/* Music & Subject Input */}
            <View style={styles.inputContainer}>
              <View style={styles.inputRow}>
                <Ionicons name="musical-notes" size={20} color="#9ca3af" />
                <TextInput
                  style={styles.input}
                  placeholder="What are you listening to?"
                  placeholderTextColor="#6b7280"
                  value={currentMusic}
                  onChangeText={setCurrentMusic}
                />
              </View>
              <View style={styles.inputRow}>
                <Ionicons name="book" size={20} color="#9ca3af" />
                <TextInput
                  style={styles.input}
                  placeholder="What subject?"
                  placeholderTextColor="#6b7280"
                  value={currentSubject}
                  onChangeText={setCurrentSubject}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.startButton, { backgroundColor: colors.primary }]}
              onPress={startSession}
            >
              <Ionicons name="play" size={32} color="#fff" />
              <Text style={styles.startButtonText}>Start Studying</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.controls}>
            <TouchableOpacity
              style={[styles.fullscreenToggle, { backgroundColor: colors.primary }]}
              onPress={() => setShowFullscreen(true)}
            >
              <Ionicons name="expand" size={24} color="#fff" />
              <Text style={styles.fullscreenToggleText}>Fullscreen Focus Mode</Text>
            </TouchableOpacity>

            <View style={styles.activeInfo}>
              {currentMusic && (
                <View style={styles.infoRow}>
                  <Ionicons name="musical-notes" size={18} color="#6366f1" />
                  <Text style={styles.infoText}>{currentMusic}</Text>
                </View>
              )}
              {currentSubject && (
                <View style={styles.infoRow}>
                  <Ionicons name="book" size={18} color="#6366f1" />
                  <Text style={styles.infoText}>{currentSubject}</Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={[styles.stopButton, { backgroundColor: '#ef4444' }]}
              onPress={endSession}
            >
              <Ionicons name="stop" size={32} color="#fff" />
              <Text style={styles.stopButtonText}>End Session</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Stats Card */}
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Your Stats</Text>
          <View style={styles.statsRow}>
            <StatItem
              icon="time"
              label="Total Time"
              value={formatTime(user?.total_study_time || 0)}
              color={colors.primary}
            />
            <StatItem
              icon="flame"
              label="Streak"
              value={`${user?.current_streak || 0} days`}
              color="#f59e0b"
            />
            <StatItem
              icon="star"
              label="Rank Points"
              value={`${user?.rank_points || 0}`}
              color="#10b981"
            />
          </View>
        </View>
      </ScrollView>

      {/* Mode Selector Modal */}
      <Modal visible={showModeSelector} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Study Mode</Text>
            
            <TouchableOpacity
              style={[styles.modeOption, studyMode === 'free' && styles.modeOptionActive]}
              onPress={() => { setStudyMode('free'); setShowModeSelector(false); }}
            >
              <Ionicons name="infinite" size={24} color={studyMode === 'free' ? '#6366f1' : '#9ca3af'} />
              <View style={styles.modeOptionText}>
                <Text style={styles.modeOptionTitle}>Free Study</Text>
                <Text style={styles.modeOptionDesc}>Study at your own pace</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeOption, studyMode === 'pomodoro' && styles.modeOptionActive]}
              onPress={() => { setStudyMode('pomodoro'); setShowModeSelector(false); }}
            >
              <Ionicons name="timer" size={24} color={studyMode === 'pomodoro' ? '#6366f1' : '#9ca3af'} />
              <View style={styles.modeOptionText}>
                <Text style={styles.modeOptionTitle}>Pomodoro</Text>
                <Text style={styles.modeOptionDesc}>{pomodoroStudyMins}min study / {pomodoroBreakMins}min break</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeOption, studyMode === 'lockin' && styles.modeOptionActive]}
              onPress={() => { setStudyMode('lockin'); setShowModeSelector(false); }}
            >
              <Ionicons name="lock-closed" size={24} color={studyMode === 'lockin' ? '#6366f1' : '#9ca3af'} />
              <View style={styles.modeOptionText}>
                <Text style={styles.modeOptionTitle}>Lock In Mode</Text>
                <Text style={styles.modeOptionDesc}>{lockinHours} hours, no breaks</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowModeSelector(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Punishment Ad Modal */}
      <Modal visible={showAdModal} transparent animationType="fade">
        <View style={styles.adOverlay}>
          <View style={styles.adContent}>
            <Ionicons name="warning" size={60} color="#f59e0b" />
            <Text style={styles.adTitle}>You Left Early!</Text>
            <Text style={styles.adText}>Focus is key to success. Watch this ad to continue.</Text>
            <View style={styles.adPlaceholder}>
              <Text style={styles.adPlaceholderText}>Ad Space</Text>
              <Text style={styles.adId}>AdMob: ca-app-pub-9835295745392606</Text>
            </View>
            <Text style={styles.countdown}>Closing in {adCountdown}s...</Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function StatItem({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  return (
    <View style={styles.statItem}>
      <Ionicons name={icon as any} size={24} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    marginBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 16,
    color: '#9ca3af',
    marginTop: 4,
  },
  timerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    borderRadius: 150,
    borderWidth: 4,
    alignSelf: 'center',
    width: 280,
    height: 280,
    marginBottom: 24,
  },
  timer: {
    fontSize: 48,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
  },
  modeLabel: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 8,
  },
  breakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
  },
  breakText: {
    color: '#10b981',
    marginLeft: 6,
    fontWeight: '600',
  },
  controls: {
    alignItems: 'center',
    marginBottom: 24,
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    marginBottom: 20,
  },
  modeButtonText: {
    color: '#6366f1',
    marginLeft: 8,
    fontWeight: '600',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 20,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#fff',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 30,
    width: '100%',
  },
  startButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 30,
    width: '100%',
  },
  stopButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  activeInfo: {
    width: '100%',
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  infoText: {
    color: '#fff',
    marginLeft: 10,
    fontSize: 14,
  },
  statsCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
    textAlign: 'center',
  },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#252525',
  },
  modeOptionActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  modeOptionText: {
    marginLeft: 16,
  },
  modeOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  modeOptionDesc: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 2,
  },
  closeButton: {
    backgroundColor: '#333',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  adOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  adContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    width: '100%',
  },
  adTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#f59e0b',
    marginTop: 16,
  },
  adText: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  adPlaceholder: {
    width: '100%',
    height: 200,
    backgroundColor: '#252525',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adPlaceholderText: {
    fontSize: 18,
    color: '#6b7280',
  },
  adId: {
    fontSize: 10,
    color: '#4b5563',
    marginTop: 8,
  },
  countdown: {
    fontSize: 16,
    color: '#9ca3af',
    marginTop: 16,
  },
  fullscreenContainer: {
    flex: 1,
  },
  fullscreenContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 60,
  },
  fullscreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  minimizeButton: {
    padding: 8,
  },
  fullscreenMode: {
    fontSize: 13,
    fontWeight: '500',
    opacity: 0.5,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  fullscreenTimerWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenBreakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
    marginBottom: 40,
  },
  fullscreenBreakText: {
    color: '#10b981',
    marginLeft: 10,
    fontSize: 16,
    fontWeight: '600',
  },
  fullscreenTimer: {
    fontSize: 96,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
    textShadowColor: 'rgba(99, 102, 241, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 30,
  },
  progressIndicator: {
    marginTop: 32,
    alignItems: 'center',
  },
  progressText: {
    fontSize: 20,
    color: '#666',
    fontWeight: '500',
  },
  fullscreenInfo: {
    marginTop: 60,
    alignItems: 'center',
    gap: 12,
  },
  fullscreenInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 180,
    justifyContent: 'center',
  },
  fullscreenInfoText: {
    color: '#888',
    marginLeft: 10,
    fontSize: 14,
    fontWeight: '400',
  },
  fullscreenEndButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
    alignSelf: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#333',
  },
  fullscreenEndText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '500',
  },
  fullscreenToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 25,
    marginBottom: 20,
  },
  fullscreenToggleText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
});
