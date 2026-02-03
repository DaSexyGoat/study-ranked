import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { api } from '../../src/services/api';

type LeaderboardType = 'global' | 'school' | 'study-time';

interface LeaderUser {
  user_id: string;
  name: string;
  picture?: string;
  rank_points: number;
  total_study_time: number;
  school_name?: string;
  current_music?: string;
  current_subject?: string;
}

export default function LeaderboardScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [leaderboardType, setLeaderboardType] = useState<LeaderboardType>('global');
  const [users, setUsers] = useState<LeaderUser[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [schoolLeaderboard, setSchoolLeaderboard] = useState<any[]>([]);

  const fetchLeaderboard = useCallback(async () => {
    try {
      let response;
      if (leaderboardType === 'global') {
        response = await api.get('/leaderboard/global');
        setUsers(response.data);
      } else if (leaderboardType === 'school' && user?.school_id) {
        response = await api.get(`/leaderboard/school/${user.school_id}`);
        setUsers(response.data);
        const schoolsResponse = await api.get('/schools/leaderboard');
        setSchoolLeaderboard(schoolsResponse.data);
      } else if (leaderboardType === 'study-time') {
        response = await api.get('/leaderboard/study-time');
        setUsers(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch leaderboard:', error);
    }
  }, [leaderboardType, user?.school_id]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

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

  const getRankColor = (index: number) => {
    if (index === 0) return '#ffd700';
    if (index === 1) return '#c0c0c0';
    if (index === 2) return '#cd7f32';
    return '#6b7280';
  };

  const renderUser = ({ item, index }: { item: LeaderUser; index: number }) => (
    <View style={[styles.userCard, item.user_id === user?.user_id && styles.currentUserCard]}>
      <View style={[styles.rankBadge, { backgroundColor: getRankColor(index) }]}>
        <Text style={styles.rankText}>{index + 1}</Text>
      </View>
      
      <View style={styles.avatar}>
        {item.picture ? (
          <Image source={{ uri: item.picture }} style={styles.avatarImage} />
        ) : (
          <Ionicons name="person-circle" size={44} color="#6366f1" />
        )}
      </View>
      
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.name}</Text>
        <View style={styles.userMeta}>
          {item.current_subject && (
            <View style={styles.metaItem}>
              <Ionicons name="book" size={12} color="#9ca3af" />
              <Text style={styles.metaText}>{item.current_subject}</Text>
            </View>
          )}
          {item.current_music && (
            <View style={styles.metaItem}>
              <Ionicons name="musical-notes" size={12} color="#9ca3af" />
              <Text style={styles.metaText}>{item.current_music}</Text>
            </View>
          )}
        </View>
      </View>
      
      <View style={styles.stats}>
        <Text style={[styles.points, { color: colors.primary }]}>
          {leaderboardType === 'study-time' 
            ? formatTime(item.total_study_time)
            : `${item.rank_points} pts`
          }
        </Text>
        <Text style={styles.totalTime}>{formatTime(item.total_study_time)}</Text>
      </View>
    </View>
  );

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
        <Text style={styles.title}>Leaderboard</Text>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, leaderboardType === 'global' && styles.activeTab]}
          onPress={() => setLeaderboardType('global')}
        >
          <Ionicons 
            name="globe" 
            size={18} 
            color={leaderboardType === 'global' ? '#6366f1' : '#6b7280'} 
          />
          <Text style={[styles.tabText, leaderboardType === 'global' && styles.activeTabText]}>
            Global
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, leaderboardType === 'school' && styles.activeTab]}
          onPress={() => setLeaderboardType('school')}
        >
          <Ionicons 
            name="school" 
            size={18} 
            color={leaderboardType === 'school' ? '#6366f1' : '#6b7280'} 
          />
          <Text style={[styles.tabText, leaderboardType === 'school' && styles.activeTabText]}>
            School
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, leaderboardType === 'study-time' && styles.activeTab]}
          onPress={() => setLeaderboardType('study-time')}
        >
          <Ionicons 
            name="time" 
            size={18} 
            color={leaderboardType === 'study-time' ? '#6366f1' : '#6b7280'} 
          />
          <Text style={[styles.tabText, leaderboardType === 'study-time' && styles.activeTabText]}>
            Time
          </Text>
        </TouchableOpacity>
      </View>

      {leaderboardType === 'school' && schoolLeaderboard.length > 0 && (
        <View style={styles.schoolSection}>
          <Text style={styles.sectionTitle}>School Rankings</Text>
          <FlatList
            data={schoolLeaderboard.slice(0, 3)}
            renderItem={renderSchool}
            keyExtractor={(item) => item.school_id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.schoolList}
          />
        </View>
      )}

      <FlatList
        data={users}
        renderItem={renderUser}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="trophy-outline" size={60} color="#6b7280" />
            <Text style={styles.emptyText}>No rankings yet</Text>
          </View>
        }
      />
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
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    marginRight: 10,
  },
  activeTab: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
  },
  tabText: {
    color: '#6b7280',
    marginLeft: 6,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#6366f1',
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
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  currentUserCard: {
    borderWidth: 2,
    borderColor: '#6366f1',
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 12,
  },
  avatar: {
    marginLeft: 12,
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  userMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  metaText: {
    fontSize: 11,
    color: '#9ca3af',
    marginLeft: 4,
  },
  stats: {
    alignItems: 'flex-end',
  },
  points: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  totalTime: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 12,
  },
});
