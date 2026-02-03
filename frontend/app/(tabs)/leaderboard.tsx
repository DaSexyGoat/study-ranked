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
import { SchoolBarChart } from '../../src/components/SchoolBarChart';
import { LiveIndicator } from '../../src/components/LiveIndicator';

type LeaderboardType = 'global' | 'school';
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

interface SchoolData {
  school_id: string;
  name: string;
  colors: {
    primary: string;
    secondary: string;
  };
  logo: string;
  monthly_study_seconds: number;
  monthly_study_hours: number;
  active_students_count: number;
  member_count: number;
}

export default function LeaderboardScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [leaderboardType, setLeaderboardType] = useState<LeaderboardType>('global');
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('day');
  const [users, setUsers] = useState<LeaderUser[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [followStatus, setFollowStatus] = useState<{ [key: string]: boolean }>({});
  const [messageModal, setMessageModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<LeaderUser | null>(null);
  const [messageText, setMessageText] = useState('');
  const [schoolLeaderboard, setSchoolLeaderboard] = useState<any[]>([]);
  const [schoolsData, setSchoolsData] = useState<SchoolData[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<SchoolData | null>(null);
  const [monthlyWinner, setMonthlyWinner] = useState<any>(null);
  const [topContributorsFlat, setTopContributorsFlat] = useState<LeaderUser[]>([]);

  const fetchLeaderboard = useCallback(async () => {
    try {
      if (leaderboardType === 'global') {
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
      } else if (leaderboardType === 'school') {
        // Fetch monthly school rankings for bar chart
        const schoolsResponse = await api.get('/leaderboard/schools/monthly');
        setSchoolsData(schoolsResponse.data);
        
        // Fetch monthly winner
        try {
          const winnerResponse = await api.get('/schools/winner');
          setMonthlyWinner(winnerResponse.data);
        } catch (err) {
          setMonthlyWinner(null);
        }
        
        // If a school is selected, fetch its top contributors
        if (selectedSchool) {
          const response = await api.get(`/leaderboard/school/${selectedSchool.school_id}?period=month&limit=50`);
          setUsers(response.data);
        } else {
          // No school selected - fetch top 1 contributor per school and flatten into user list
          try {
            const contributorsResponse = await api.get('/schools/top-contributors?limit_per_school=1');
            console.log('Contributors response:', contributorsResponse.data);
            // Flatten the structure to just get the users
            const flatUsers: LeaderUser[] = contributorsResponse.data
              .map((item: any) => item.top_contributors[0])
              .filter((user: any) => user !== undefined);
            console.log('Flat users:', flatUsers);
            setTopContributorsFlat(flatUsers);
            setUsers(flatUsers);
          } catch (err) {
            console.error('Failed to fetch school contributors:', err);
            setTopContributorsFlat([]);
            setUsers([]);
          }
        }
        
        // Keep old school leaderboard for backwards compatibility
        const oldSchoolsResponse = await api.get('/schools/leaderboard');
        setSchoolLeaderboard(oldSchoolsResponse.data);
      }
    } catch (error) {
      console.error('Failed to fetch leaderboard:', error);
    }
  }, [leaderboardType, timePeriod, user, selectedSchool]);

  useEffect(() => {
    fetchLeaderboard();
    
    // Auto-refresh every 30 seconds for school tab
    let refreshInterval: NodeJS.Timeout;
    if (leaderboardType === 'school' && !selectedSchool) {
      refreshInterval = setInterval(() => {
        fetchLeaderboard();
      }, 30000); // 30 seconds
    }
    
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
      
      const handleSchoolActiveUpdate = (data: { school_id: string; active_count: number }) => {
        // Update the active count for the specific school in real-time
        setSchoolsData(prev => prev.map(school => 
          school.school_id === data.school_id 
            ? { ...school, active_students_count: data.active_count }
            : school
        ));
      };
      
      socketService.on('study_started', handleStudyStarted);
      socketService.on('study_ended', handleStudyEnded);
      socketService.on('leaderboard_update', handleStudyStarted);
      socketService.on('school_active_update', handleSchoolActiveUpdate);
      
      return () => {
        socketService.off('study_started', handleStudyStarted);
        socketService.off('study_ended', handleStudyEnded);
        socketService.off('leaderboard_update', handleStudyStarted);
        socketService.off('school_active_update', handleSchoolActiveUpdate);
        if (refreshInterval) clearInterval(refreshInterval);
      };
    }
    
    return () => {
      if (refreshInterval) clearInterval(refreshInterval);
    };
  }, [fetchLeaderboard, user, leaderboardType, selectedSchool]);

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

  const handleSchoolPress = (school: SchoolData) => {
    setSelectedSchool(school);
    // The fetchLeaderboard will automatically fetch the school's top contributors
    // when selectedSchool changes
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

  const renderSchool = ({ item, index }: { item: any; index: number }) => (
    <View style={[styles.schoolCard, item.is_monthly_winner && styles.winnerCard]}>
      <View style={[styles.rankBadge, { backgroundColor: getRankColor(index) }]}>
        <Text style={styles.rankText}>{index + 1}</Text>
      </View>
      <View style={styles.schoolInfo}>
        <Text style={styles.schoolName}>{item.name}</Text>
        <Text style={styles.schoolMembers}>{item.member_count} members</Text>
      </View>
      <View style={styles.schoolStats}>
        <Text style={styles.schoolHours}>{Math.round(item.monthly_hours)}h</Text>
        <Text style={styles.monthlyLabel}>this month</Text>
      </View>
      {item.is_monthly_winner && (
        <View style={styles.crownBadge}>
          <Ionicons name="trophy" size={20} color="#ffd700" />
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Leaderboard</Text>
          {leaderboardType === 'school' && !selectedSchool && (
            <LiveIndicator text="LIVE" size="medium" />
          )}
        </View>
      </View>

      {/* Main Tabs - Global / School */}
      <View style={styles.mainTabs}>
        <TouchableOpacity
          style={[styles.mainTab, leaderboardType === 'global' && styles.activeMainTab]}
          onPress={() => setLeaderboardType('global')}
        >
          <Ionicons 
            name="globe" 
            size={18} 
            color={leaderboardType === 'global' ? '#6366f1' : '#6b7280'} 
          />
          <Text style={[styles.mainTabText, leaderboardType === 'global' && styles.activeMainTabText]}>
            Global
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.mainTab, leaderboardType === 'school' && styles.activeMainTab]}
          onPress={() => setLeaderboardType('school')}
        >
          <Ionicons 
            name="school" 
            size={18} 
            color={leaderboardType === 'school' ? '#6366f1' : '#6b7280'} 
          />
          <Text style={[styles.mainTabText, leaderboardType === 'school' && styles.activeMainTabText]}>
            School
          </Text>
        </TouchableOpacity>
      </View>
      
      {/* Time Period Filters - Only show for Global */}
      {leaderboardType === 'global' && (
        <View style={styles.filterContainer}>
          {(['day', 'week', 'month'] as TimePeriod[]).map((period) => (
            <TouchableOpacity
              key={period}
              style={[
                styles.filterButton,
                timePeriod === period && styles.filterButtonActive,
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
      )}

      {/* School Tab: Selected School Header */}
      {leaderboardType === 'school' && selectedSchool && (
        <View style={styles.schoolHeader}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => setSelectedSchool(null)}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.schoolHeaderInfo}>
            <Text style={styles.schoolHeaderLogo}>{selectedSchool.logo}</Text>
            <View>
              <Text style={styles.schoolHeaderName}>{selectedSchool.name}</Text>
              <Text style={styles.schoolHeaderSubtext}>
                Top Contributors - {Math.round(selectedSchool.monthly_study_hours)}h this month
              </Text>
            </View>
          </View>
        </View>
      )}
      
      {/* Leaderboard List with Header Components for School Tab */}
      <FlatList
        data={users}
        renderItem={renderUser}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
        }
        ListHeaderComponent={
          leaderboardType === 'school' && !selectedSchool ? (
            <>
              {/* Monthly Winner Banner */}
              {monthlyWinner && (
                <View style={[
                  styles.winnerBanner, 
                  { 
                    borderColor: monthlyWinner.colors.primary,
                    backgroundColor: `${monthlyWinner.colors.primary}20`
                  }
                ]}>
                  <View style={styles.winnerContent}>
                    <View style={styles.winnerLeft}>
                      <Ionicons name="trophy" size={32} color="#ffd700" />
                      <View style={styles.winnerInfo}>
                        <Text style={styles.winnerTitle}>CURRENT MONTH CHAMPION</Text>
                        <View style={styles.winnerSchoolRow}>
                          <Image 
                            source={{ uri: monthlyWinner.logo }}
                            style={styles.winnerLogoImage}
                            resizeMode="contain"
                          />
                          <Text style={styles.winnerName}>{monthlyWinner.name}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.winnerRight}>
                      <Text style={[styles.winnerHours, { color: monthlyWinner.colors.primary }]}>
                        {Math.round(monthlyWinner.monthly_study_hours)}h
                      </Text>
                      <Text style={styles.winnerLabel}>total</Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Bar Chart */}
              {schoolsData.length > 0 && (
                <SchoolBarChart 
                  schools={schoolsData} 
                  onSchoolPress={handleSchoolPress}
                />
              )}
              
              {/* Section Title for Top Contributors */}
              <Text style={styles.topContributorsTitle}>Top Contributors Per School</Text>
            </>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="trophy-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyText}>
              {leaderboardType === 'school' && !selectedSchool 
                ? 'No top contributors yet' 
                : 'No rankings yet'}
            </Text>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  mainTabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  mainTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    marginRight: 10,
  },
  activeMainTab: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
  },
  mainTabText: {
    color: '#6b7280',
    marginLeft: 6,
    fontWeight: '600',
  },
  activeMainTabText: {
    color: '#6366f1',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  filterTextActive: {
    fontWeight: '700',
  },
  schoolSection: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  schoolList: {
    paddingHorizontal: 20,
  },
  schoolCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
    marginRight: 12,
    width: 160,
    position: 'relative',
  },
  winnerCard: {
    borderWidth: 2,
    borderColor: '#ffd700',
  },
  schoolInfo: {
    marginTop: 8,
  },
  schoolName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  schoolMembers: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  schoolStats: {
    marginTop: 12,
  },
  schoolHours: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#6366f1',
  },
  monthlyLabel: {
    fontSize: 10,
    color: '#6b7280',
  },
  crownBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  userCard: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  currentUserCard: {
    borderWidth: 2,
    borderColor: '#6366f1',
  },
  progressBarFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 16,
  },
  contentLayer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    zIndex: 1,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rankText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '700',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2d2d2d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryFlag: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    fontSize: 14,
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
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
    color: '#fff',
    flex: 1,
    marginRight: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 4,
  },
  musicIndicator: {
    marginLeft: 4,
  },
  schoolText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  timeContainer: {
    marginRight: 8,
    minWidth: 60,
    alignItems: 'flex-end',
  },
  timeText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2d2d2d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonFollowing: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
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
    color: '#fff',
  },
  messageInput: {
    backgroundColor: '#2d2d2d',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#fff',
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
  schoolHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#2d2d2d',
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  schoolHeaderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  schoolHeaderLogo: {
    fontSize: 32,
    marginRight: 12,
  },
  schoolHeaderName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  schoolHeaderSubtext: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  winnerBanner: {
    marginHorizontal: 16,
    marginVertical: 16,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    borderWidth: 2,
    overflow: 'hidden',
  },
  winnerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  winnerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  winnerInfo: {
    marginLeft: 12,
    flex: 1,
  },
  winnerTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffd700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  winnerSchoolRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  winnerLogo: {
    fontSize: 24,
    marginRight: 8,
  },
  winnerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    flex: 1,
  },
  winnerRight: {
    alignItems: 'flex-end',
  },
  winnerHours: {
    fontSize: 28,
    fontWeight: '900',
  },
  winnerLabel: {
    fontSize: 11,
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  contributorsScroll: {
    flex: 1,
  },
  topContributorsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
});
