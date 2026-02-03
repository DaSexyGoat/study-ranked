import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Image,
  Alert,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { api } from '../../src/services/api';
import socketService from '../../src/services/socketService';
import { getCountryFlag } from '../../src/utils/countryFlags';
import { Equalizer } from '../../src/components/Equalizer';

type TimePeriod = 'day' | 'week' | 'month';

interface LeaderUser {
  user_id: string;
  name: string;
  picture?: string;
  country?: string;
  rank_points: number;
  total_study_time: number;
  period_study_time?: number;
  school_name?: string;
  current_music?: string;
  current_subject?: string;
  is_studying: boolean;
  music_listening: boolean;
  current_session_start?: string;
  followers?: string[];
  following?: string[];
}

export default function LeaderboardScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('day');
  const [users, setUsers] = useState<LeaderUser[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [followStatus, setFollowStatus] = useState<{ [key: string]: boolean }>({});
  const [messageModal, setMessageModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<LeaderUser | null>(null);
  const [messageText, setMessageText] = useState('');

  const fetchLeaderboard = useCallback(async () => {
    try {
      const response = await api.get(`/leaderboard/global?period=${timePeriod}&limit=50`);
      setUsers(response.data);
      
      // Fetch follow status for each user
      if (user) {
        const currentUser = await api.get(`/users/${user.user_id}`);
        const following = currentUser.data.following || [];
        const statusMap: { [key: string]: boolean } = {};
        following.forEach((userId: string) => {
          statusMap[userId] = true;
        });
        setFollowStatus(statusMap);
      }
    } catch (error) {
      console.error('Failed to fetch leaderboard:', error);
    }
  }, [timePeriod, user]);

  useEffect(() => {
    fetchLeaderboard();
    
    // Connect to WebSocket for real-time updates
    if (user) {
      socketService.connect(user.user_id);
      
      // Listen for study updates
      const handleStudyStarted = () => {
        fetchLeaderboard();
      };
      
      const handleStudyEnded = () => {
        fetchLeaderboard();
      };
      
      socketService.on('study_started', handleStudyStarted);
      socketService.on('study_ended', handleStudyEnded);
      socketService.on('leaderboard_update', handleStudyStarted);
      
      return () => {
        socketService.off('study_started', handleStudyStarted);
        socketService.off('study_ended', handleStudyEnded);
        socketService.off('leaderboard_update', handleStudyStarted);
      };
    }
  }, [fetchLeaderboard, user]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchLeaderboard();
    setRefreshing(false);
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hrs}h ${mins}m`;
  };

  const getLiveTimer = (sessionStart?: string) => {
    if (!sessionStart) return '0h 0m';
    const start = new Date(sessionStart);
    const now = new Date();
    const diffSeconds = Math.floor((now.getTime() - start.getTime()) / 1000);
    return formatTime(diffSeconds);
  };

  const getRankColor = (index: number) => {
    if (index === 0) return '#ffd700';
    if (index === 1) return '#c0c0c0';
    if (index === 2) return '#cd7f32';
    return '#6b7280';
  };

  const handleFollow = async (targetUser: LeaderUser) => {
    try {
      const isFollowing = followStatus[targetUser.user_id];
      
      if (isFollowing) {
        await api.post(`/users/${targetUser.user_id}/unfollow`);
        setFollowStatus(prev => ({ ...prev, [targetUser.user_id]: false }));
      } else {
        await api.post(`/users/${targetUser.user_id}/follow`);
        setFollowStatus(prev => ({ ...prev, [targetUser.user_id]: true }));
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update follow status');
    }
  };

  const handleMessage = (targetUser: LeaderUser) => {
    setSelectedUser(targetUser);
    setMessageModal(true);
  };

  const sendMessage = async () => {
    if (!messageText.trim() || !selectedUser) return;
    
    try {
      await api.post('/messages', {
        receiver_id: selectedUser.user_id,
        content: messageText.trim(),
      });
      Alert.alert('Success', 'Message sent!');
      setMessageModal(false);
      setMessageText('');
      setSelectedUser(null);
    } catch (error) {
      Alert.alert('Error', 'Failed to send message');
    }
  };

  const getProgressPercentage = (studyTime: number, maxTime: number) => {
    if (maxTime === 0) return 0;
    return Math.min((studyTime / maxTime) * 100, 100);
  };

  const renderUser = ({ item, index }: { item: LeaderUser; index: number }) => {
    const maxStudyTime = users[0]?.period_study_time || 1;
    const progress = getProgressPercentage(item.period_study_time || 0, maxStudyTime);
    const isCurrentUser = item.user_id === user?.user_id;
    const displayTime = item.is_studying 
      ? getLiveTimer(item.current_session_start) 
      : formatTime(item.period_study_time || 0);
    
    return (
      <View style={[styles.userCard, isCurrentUser && styles.currentUserCard]}>
        {/* Progress Bar Background - fills entire card */}
        <View style={[styles.progressBarFill, { 
          width: `${progress}%`,
          backgroundColor: colors.primary,
          opacity: 0.15,
        }]} />
        
        {/* Content Layer */}
        <View style={styles.contentLayer}>
          {/* Rank Badge */}
          <View style={[styles.rankBadge, { backgroundColor: getRankColor(index) }]}>
            <Text style={styles.rankText}>{index + 1}</Text>
          </View>
          
          {/* Avatar & Country Flag */}
          <View style={styles.avatarContainer}>
            {item.picture ? (
              <Image source={{ uri: item.picture }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={24} color="#6366f1" />
              </View>
            )}
            <Text style={styles.countryFlag}>{getCountryFlag(item.country)}</Text>
          </View>
          
          {/* User Info */}
          <View style={styles.userInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.userName} numberOfLines={1}>{item.name}</Text>
              {/* Study Status Indicator */}
              <View style={[styles.statusDot, { 
                backgroundColor: item.is_studying ? '#10b981' : '#9ca3af' 
              }]} />
              {/* Music Indicator */}
              {item.music_listening && (
                <View style={styles.musicIndicator}>
                  <Equalizer size={12} color={colors.primary} barCount={3} />
                </View>
              )}
            </View>
            {item.school_name && (
              <Text style={styles.schoolText} numberOfLines={1}>{item.school_name}</Text>
            )}
          </View>
          
          {/* Time Display */}
          <View style={styles.timeContainer}>
            <Text style={[styles.timeText, { color: colors.primary }]}>
              {displayTime}
            </Text>
          </View>
          
          {/* Action Buttons */}
          {!isCurrentUser && (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  followStatus[item.user_id] && styles.actionButtonFollowing
                ]}
                onPress={() => handleFollow(item)}
              >
                <Ionicons 
                  name={followStatus[item.user_id] ? "checkmark" : "person-add"} 
                  size={16} 
                  color={followStatus[item.user_id] ? "#10b981" : "#6366f1"} 
                />
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleMessage(item)}
              >
                <Ionicons name="mail-outline" size={16} color="#6366f1" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Global Rankings</Text>
      </View>
      
      {/* Time Period Filters */}
      <View style={styles.filterContainer}>
        {(['day', 'week', 'month'] as TimePeriod[]).map((period) => (
          <TouchableOpacity
            key={period}
            style={[
              styles.filterButton,
              timePeriod === period && styles.filterButtonActive,
              timePeriod === period && { borderBottomColor: colors.primary }
            ]}
            onPress={() => setTimePeriod(period)}
          >
            <Text
              style={[
                styles.filterText,
                timePeriod === period && styles.filterTextActive,
                timePeriod === period && { color: colors.primary }
              ]}
            >
              {period.charAt(0).toUpperCase() + period.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      
      {/* Leaderboard List */}
      <FlatList
        data={users}
        renderItem={renderUser}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="trophy-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyText}>No rankings yet</Text>
          </View>
        }
      />
      
      {/* Message Modal */}
      <Modal
        visible={messageModal}
        transparent
        animationType="slide"
        onRequestClose={() => setMessageModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Message {selectedUser?.name}
              </Text>
              <TouchableOpacity onPress={() => setMessageModal(false)}>
                <Ionicons name="close" size={24} color="#1f2937" />
              </TouchableOpacity>
            </View>
            
            <TextInput
              style={styles.messageInput}
              placeholder="Type your message..."
              value={messageText}
              onChangeText={setMessageText}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
            
            <TouchableOpacity
              style={[styles.sendButton, { backgroundColor: colors.primary }]}
              onPress={sendMessage}
            >
              <Text style={styles.sendButtonText}>Send Message</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  filterButtonActive: {
    borderBottomWidth: 2,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  filterTextActive: {
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  currentUserCard: {
    borderWidth: 2,
    borderColor: '#6366f1',
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rankText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryFlag: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    fontSize: 16,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 2,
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
    color: '#1f2937',
    flex: 1,
    marginRight: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  userMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: '#6b7280',
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
    minWidth: 50,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonFollowing: {
    backgroundColor: '#d1fae5',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 16,
    color: '#9ca3af',
    marginTop: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    minHeight: 300,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  messageInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
    marginBottom: 16,
  },
  sendButton: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
