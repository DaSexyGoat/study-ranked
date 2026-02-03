import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  Easing,
  FadeInUp,
  Layout,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { RankChangeIndicator } from './RankChangeIndicator';
import * as Haptics from 'expo-haptics';

interface LeaderboardItemProps {
  user: {
    user_id: string;
    name: string;
    picture?: string;
    rank_points: number;
    total_study_time: number;
    is_studying?: boolean;
  };
  rank: number;
  previousRank?: number;
  index: number;
  isCurrentUser?: boolean;
  onPress?: () => void;
  onFollow?: () => void;
  onMessage?: () => void;
  isFollowing?: boolean;
}

/**
 * AnimatedLeaderboardItem - Smooth animated leaderboard entry
 * Features:
 * - Staggered slide-in on mount
 * - Rank change indicators
 * - Highlight pulse for current user
 * - Smooth position transitions
 */
export const AnimatedLeaderboardItem: React.FC<LeaderboardItemProps> = ({
  user,
  rank,
  previousRank,
  index,
  isCurrentUser = false,
  onPress,
  onFollow,
  onMessage,
  isFollowing = false,
}) => {
  const highlightOpacity = useSharedValue(0);
  const scale = useSharedValue(1);
  const [showRankChange, setShowRankChange] = useState(false);

  // Calculate rank change
  const rankChange = previousRank ? previousRank - rank : 0;

  useEffect(() => {
    // Show rank change indicator briefly
    if (rankChange !== 0) {
      setShowRankChange(true);
      setTimeout(() => setShowRankChange(false), 3000);
    }
  }, [rankChange]);

  useEffect(() => {
    // Pulse highlight for current user
    if (isCurrentUser) {
      const pulse = () => {
        highlightOpacity.value = withTiming(0.15, {
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
        });
        setTimeout(() => {
          highlightOpacity.value = withTiming(0.05, {
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
          });
        }, 1000);
      };

      pulse();
      const interval = setInterval(pulse, 2000);
      return () => clearInterval(interval);
    }
  }, [isCurrentUser]);

  const handlePress = () => {
    // Haptic feedback on press
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scale.value = withSpring(0.98, {
      damping: 10,
      stiffness: 200,
    });
    setTimeout(() => {
      scale.value = withSpring(1, {
        damping: 10,
        stiffness: 200,
      });
    }, 100);

    if (onPress) onPress();
  };

  const highlightStyle = useAnimatedStyle(() => ({
    opacity: highlightOpacity.value,
  }));

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const getRankBadgeColor = () => {
    if (rank === 1) return '#FFD700'; // Gold
    if (rank === 2) return '#C0C0C0'; // Silver
    if (rank === 3) return '#CD7F32'; // Bronze
    return '#4b5563';
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  return (
    <Animated.View
      entering={FadeInUp.delay(index * 60).duration(400)}
      layout={Layout.springify().damping(15).stiffness(120)}
    >
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handlePress}
        style={styles.container}
      >
        <Animated.View style={[styles.item, scaleStyle]}>
          {/* Highlight overlay for current user */}
          {isCurrentUser && (
            <Animated.View style={[styles.highlightOverlay, highlightStyle]} />
          )}

          {/* Rank Badge */}
          <View style={[styles.rankBadge, { backgroundColor: getRankBadgeColor() }]}>
            <Text style={styles.rankText}>#{rank}</Text>
          </View>

          {/* User Avatar */}
          <View style={styles.avatarContainer}>
            {user.picture ? (
              <Image
                source={{ uri: user.picture }}
                style={styles.avatar}
              />
            ) : (
              <View style={[styles.avatar, { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }]}>
                <Ionicons name="person" size={24} color="#6366f1" />
              </View>
            )}
            {user.is_studying && (
              <View style={styles.studyingIndicator}>
                <View style={styles.studyingDot} />
              </View>
            )}
          </View>

          {/* User Info */}
          <View style={styles.userInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.userName} numberOfLines={1}>
                {user.name}
                {isCurrentUser && (
                  <Text style={styles.youBadge}> (You)</Text>
                )}
              </Text>
              {showRankChange && <RankChangeIndicator change={rankChange} />}
            </View>
            <Text style={styles.studyTime}>
              {formatTime(user.total_study_time)} • {user.rank_points} pts
            </Text>
          </View>

          {/* Action Buttons (if not current user) */}
          {!isCurrentUser && (onFollow || onMessage) && (
            <View style={styles.actions}>
              {onFollow && (
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    isFollowing && styles.actionButtonActive,
                  ]}
                  onPress={(e) => {
                    e.stopPropagation();
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onFollow();
                  }}
                >
                  <Ionicons
                    name={isFollowing ? 'checkmark' : 'person-add'}
                    size={16}
                    color={isFollowing ? '#10b981' : '#9ca3af'}
                  />
                </TouchableOpacity>
              )}
              {onMessage && (
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onMessage();
                  }}
                >
                  <Ionicons name="chatbubble" size={16} color="#9ca3af" />
                </TouchableOpacity>
              )}
            </View>
          )}
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  highlightOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#6366f1',
    borderRadius: 16,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#333',
  },
  studyingIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 2,
  },
  studyingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  youBadge: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6366f1',
  },
  studyTime: {
    fontSize: 13,
    color: '#9ca3af',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
});
