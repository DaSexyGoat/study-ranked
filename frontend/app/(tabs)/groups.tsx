import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { api } from '../../src/services/api';

type StudyMode = 'free' | 'pomodoro' | 'lockin';

interface Group {
  group_id: string;
  name: string;
  creator_id: string;
  members: string[];
  study_mode: StudyMode;
  pomodoro_study_mins: number;
  pomodoro_break_mins: number;
  lockin_hours: number;
  is_active_session: boolean;
  session_start_time?: string;
  created_at: string;
}

interface GroupMember {
  user_id: string;
  name: string;
  picture?: string;
  total_study_time: number;
  current_music?: string;
  current_subject?: string;
}

export default function GroupsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [groups, setGroups] = useState<Group[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showGroupDetail, setShowGroupDetail] = useState<Group | null>(null);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  
  // Create group form
  const [newGroupName, setNewGroupName] = useState('');
  const [newStudyMode, setNewStudyMode] = useState<StudyMode>('free');
  const [pomodoroStudy, setPomodoroStudy] = useState('45');
  const [pomodoroBreak, setPomodoroBreak] = useState('15');
  const [lockinHours, setLockinHours] = useState('2');

  const fetchGroups = useCallback(async () => {
    try {
      const response = await api.get('/groups');
      setGroups(response.data);
    } catch (error) {
      console.error('Failed to fetch groups:', error);
    }
  }, []);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchGroups();
    setRefreshing(false);
  };

  const createGroup = async () => {
    if (!newGroupName.trim()) {
      Alert.alert('Error', 'Please enter a group name');
      return;
    }
    try {
      await api.post('/groups', {
        name: newGroupName,
        study_mode: newStudyMode,
        pomodoro_study_mins: parseInt(pomodoroStudy) || 45,
        pomodoro_break_mins: parseInt(pomodoroBreak) || 15,
        lockin_hours: parseFloat(lockinHours) || 2,
      });
      setShowCreateModal(false);
      setNewGroupName('');
      fetchGroups();
      Alert.alert('Success', 'Group created!');
    } catch (error) {
      Alert.alert('Error', 'Failed to create group');
    }
  };

  const viewGroupDetail = async (group: Group) => {
    setShowGroupDetail(group);
    try {
      const response = await api.get(`/groups/${group.group_id}/leaderboard`);
      setGroupMembers(response.data);
    } catch (error) {
      console.error('Failed to fetch group members:', error);
    }
  };

  const startGroupSession = async (groupId: string) => {
    try {
      await api.post(`/groups/${groupId}/start-session`);
      Alert.alert('Session Started', 'The study session has begun!');
      fetchGroups();
      if (showGroupDetail) {
        setShowGroupDetail({ ...showGroupDetail, is_active_session: true });
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to start session');
    }
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hrs}h ${mins}m`;
  };

  const getModeIcon = (mode: StudyMode) => {
    switch (mode) {
      case 'free': return 'infinite';
      case 'pomodoro': return 'timer';
      case 'lockin': return 'lock-closed';
    }
  };

  const getModeLabel = (mode: StudyMode) => {
    switch (mode) {
      case 'free': return 'Free Study';
      case 'pomodoro': return 'Pomodoro';
      case 'lockin': return 'Lock In';
    }
  };

  const renderGroup = ({ item }: { item: Group }) => (
    <TouchableOpacity style={styles.groupCard} onPress={() => viewGroupDetail(item)}>
      <View style={styles.groupHeader}>
        <Text style={styles.groupName}>{item.name}</Text>
        {item.is_active_session && (
          <View style={styles.activeBadge}>
            <View style={styles.activeDot} />
            <Text style={styles.activeText}>Live</Text>
          </View>
        )}
      </View>
      <View style={styles.groupMeta}>
        <View style={styles.metaItem}>
          <Ionicons name="people" size={16} color="#9ca3af" />
          <Text style={styles.metaText}>{item.members.length} members</Text>
        </View>
        <View style={styles.metaItem}>
          <Ionicons name={getModeIcon(item.study_mode)} size={16} color="#9ca3af" />
          <Text style={styles.metaText}>{getModeLabel(item.study_mode)}</Text>
        </View>
      </View>
      {item.creator_id === user?.user_id && (
        <View style={styles.creatorBadge}>
          <Ionicons name="star" size={12} color="#ffd700" />
          <Text style={styles.creatorText}>Creator</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const renderMember = ({ item, index }: { item: GroupMember; index: number }) => (
    <View style={styles.memberCard}>
      <Text style={styles.memberRank}>#{index + 1}</Text>
      <View style={styles.memberAvatar}>
        {item.picture ? (
          <Image source={{ uri: item.picture }} style={styles.avatarImage} />
        ) : (
          <Ionicons name="person-circle" size={40} color="#6366f1" />
        )}
      </View>
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{item.name}</Text>
        {item.current_subject && (
          <Text style={styles.memberSubject}>{item.current_subject}</Text>
        )}
      </View>
      <Text style={styles.memberTime}>{formatTime(item.total_study_time)}</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Study Groups</Text>
        <TouchableOpacity
          style={styles.createButton}
          onPress={() => setShowCreateModal(true)}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={groups}
        renderItem={renderGroup}
        keyExtractor={(item) => item.group_id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={60} color="#6b7280" />
            <Text style={styles.emptyText}>No groups yet</Text>
            <Text style={styles.emptySubtext}>Create a group to study with friends!</Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => setShowCreateModal(true)}
            >
              <Text style={styles.emptyButtonText}>Create Group</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Create Group Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Study Group</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Group name"
              placeholderTextColor="#6b7280"
              value={newGroupName}
              onChangeText={setNewGroupName}
            />

            <Text style={styles.sectionTitle}>Study Mode</Text>
            <View style={styles.modeOptions}>
              <TouchableOpacity
                style={[styles.modeOption, newStudyMode === 'free' && styles.modeOptionActive]}
                onPress={() => setNewStudyMode('free')}
              >
                <Ionicons name="infinite" size={24} color={newStudyMode === 'free' ? '#6366f1' : '#6b7280'} />
                <Text style={[styles.modeOptionText, newStudyMode === 'free' && styles.modeOptionTextActive]}>
                  Free
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeOption, newStudyMode === 'pomodoro' && styles.modeOptionActive]}
                onPress={() => setNewStudyMode('pomodoro')}
              >
                <Ionicons name="timer" size={24} color={newStudyMode === 'pomodoro' ? '#6366f1' : '#6b7280'} />
                <Text style={[styles.modeOptionText, newStudyMode === 'pomodoro' && styles.modeOptionTextActive]}>
                  Pomodoro
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeOption, newStudyMode === 'lockin' && styles.modeOptionActive]}
                onPress={() => setNewStudyMode('lockin')}
              >
                <Ionicons name="lock-closed" size={24} color={newStudyMode === 'lockin' ? '#6366f1' : '#6b7280'} />
                <Text style={[styles.modeOptionText, newStudyMode === 'lockin' && styles.modeOptionTextActive]}>
                  Lock In
                </Text>
              </TouchableOpacity>
            </View>

            {newStudyMode === 'pomodoro' && (
              <View style={styles.pomodoroSettings}>
                <View style={styles.settingRow}>
                  <Text style={styles.settingLabel}>Study (mins)</Text>
                  <TextInput
                    style={styles.settingInput}
                    value={pomodoroStudy}
                    onChangeText={setPomodoroStudy}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.settingRow}>
                  <Text style={styles.settingLabel}>Break (mins)</Text>
                  <TextInput
                    style={styles.settingInput}
                    value={pomodoroBreak}
                    onChangeText={setPomodoroBreak}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            )}

            {newStudyMode === 'lockin' && (
              <View style={styles.lockinSettings}>
                <Text style={styles.settingLabel}>Lock In Duration (hours)</Text>
                <TextInput
                  style={styles.settingInput}
                  value={lockinHours}
                  onChangeText={setLockinHours}
                  keyboardType="decimal-pad"
                />
              </View>
            )}

            <TouchableOpacity style={styles.submitButton} onPress={createGroup}>
              <Text style={styles.submitButtonText}>Create Group</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Group Detail Modal */}
      <Modal visible={!!showGroupDetail} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '85%' }]}>
            {showGroupDetail && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{showGroupDetail.name}</Text>
                  <TouchableOpacity onPress={() => setShowGroupDetail(null)}>
                    <Ionicons name="close" size={24} color="#9ca3af" />
                  </TouchableOpacity>
                </View>

                <View style={styles.groupDetailInfo}>
                  <View style={styles.detailItem}>
                    <Ionicons name={getModeIcon(showGroupDetail.study_mode)} size={20} color="#6366f1" />
                    <Text style={styles.detailText}>{getModeLabel(showGroupDetail.study_mode)}</Text>
                  </View>
                  {showGroupDetail.is_active_session && (
                    <View style={styles.liveIndicator}>
                      <View style={styles.liveDot} />
                      <Text style={styles.liveText}>Session Active</Text>
                    </View>
                  )}
                </View>

                {showGroupDetail.creator_id === user?.user_id && !showGroupDetail.is_active_session && (
                  <TouchableOpacity
                    style={styles.startSessionButton}
                    onPress={() => startGroupSession(showGroupDetail.group_id)}
                  >
                    <Ionicons name="play" size={20} color="#fff" />
                    <Text style={styles.startSessionText}>Start Group Session</Text>
                  </TouchableOpacity>
                )}

                <Text style={styles.membersTitle}>Members ({groupMembers.length})</Text>
                <FlatList
                  data={groupMembers}
                  renderItem={renderMember}
                  keyExtractor={(item) => item.user_id}
                  style={styles.membersList}
                />
              </>
            )}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  createButton: {
    backgroundColor: '#6366f1',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  groupCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  groupName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 6,
  },
  activeText: {
    color: '#10b981',
    fontSize: 12,
    fontWeight: '600',
  },
  groupMeta: {
    flexDirection: 'row',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  metaText: {
    color: '#9ca3af',
    marginLeft: 6,
    fontSize: 14,
  },
  creatorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#252525',
  },
  creatorText: {
    color: '#ffd700',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
  },
  emptySubtext: {
    color: '#4b5563',
    marginTop: 4,
  },
  emptyButton: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
    marginTop: 20,
  },
  emptyButtonText: {
    color: '#fff',
    fontWeight: '600',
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
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  input: {
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontSize: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9ca3af',
    marginBottom: 12,
  },
  modeOptions: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  modeOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    backgroundColor: '#252525',
    borderRadius: 12,
    marginRight: 10,
  },
  modeOptionActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  modeOptionText: {
    color: '#6b7280',
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
  },
  modeOptionTextActive: {
    color: '#6366f1',
  },
  pomodoroSettings: {
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  settingLabel: {
    color: '#9ca3af',
    fontSize: 14,
  },
  settingInput: {
    backgroundColor: '#252525',
    borderRadius: 8,
    padding: 10,
    color: '#fff',
    width: 80,
    textAlign: 'center',
  },
  lockinSettings: {
    marginBottom: 16,
  },
  submitButton: {
    backgroundColor: '#6366f1',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  groupDetailInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    color: '#9ca3af',
    marginLeft: 8,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10b981',
    marginRight: 6,
  },
  liveText: {
    color: '#10b981',
    fontWeight: '600',
  },
  startSessionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    padding: 14,
    borderRadius: 12,
    marginBottom: 20,
  },
  startSessionText: {
    color: '#fff',
    fontWeight: 'bold',
    marginLeft: 8,
  },
  membersTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 12,
  },
  membersList: {
    maxHeight: 400,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  memberRank: {
    color: '#6366f1',
    fontWeight: 'bold',
    width: 30,
  },
  memberAvatar: {
    marginRight: 12,
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    color: '#fff',
    fontWeight: '600',
  },
  memberSubject: {
    color: '#9ca3af',
    fontSize: 12,
    marginTop: 2,
  },
  memberTime: {
    color: '#6366f1',
    fontWeight: 'bold',
  },
});
