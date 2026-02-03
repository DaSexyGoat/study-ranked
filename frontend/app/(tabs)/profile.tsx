import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { api } from '../../src/services/api';

interface Milestone {
  milestone_id: string;
  name: string;
  description: string;
  hours_required: number;
  badge_icon: string;
  points_reward: number;
  achieved?: boolean;
}

interface School {
  school_id: string;
  name: string;
  colors: { primary: string; secondary: string };
  member_count: number;
  monthly_hours: number;
}

export default function ProfileScreen() {
  const { user, logout, refreshUser } = useAuth();
  const { colors, isWinnerTheme, winnerSchool } = useTheme();
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [showCreateSchoolModal, setShowCreateSchoolModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  
  // Create school form
  const [newSchoolName, setNewSchoolName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#6366f1');
  const [secondaryColor, setSecondaryColor] = useState('#818cf8');
  
  // Avatar customization
  const [avatarBg, setAvatarBg] = useState('#6366f1');
  const [avatarEmoji, setAvatarEmoji] = useState('😊');

  useEffect(() => {
    fetchMilestones();
    fetchSchools();
  }, []);

  const fetchMilestones = async () => {
    try {
      const response = await api.get('/milestones/my');
      setMilestones(response.data);
    } catch (error) {
      console.error('Failed to fetch milestones:', error);
    }
  };

  const fetchSchools = async () => {
    try {
      const response = await api.get('/schools');
      setSchools(response.data);
    } catch (error) {
      console.error('Failed to fetch schools:', error);
    }
  };

  const createSchool = async () => {
    if (!newSchoolName.trim()) {
      Alert.alert('Error', 'Please enter a school name');
      return;
    }
    try {
      await api.post('/schools', {
        name: newSchoolName,
        colors: { primary: primaryColor, secondary: secondaryColor },
      });
      setShowCreateSchoolModal(false);
      setNewSchoolName('');
      fetchSchools();
      refreshUser();
      Alert.alert('Success', 'School created and joined!');
    } catch (error) {
      Alert.alert('Error', 'Failed to create school');
    }
  };

  const joinSchool = async (schoolId: string) => {
    try {
      await api.post(`/schools/${schoolId}/join`);
      setShowSchoolModal(false);
      refreshUser();
      Alert.alert('Success', 'Joined school!');
    } catch (error) {
      Alert.alert('Error', 'Failed to join school');
    }
  };

  const saveAvatar = async () => {
    try {
      await api.put('/users/me', {
        avatar_config: { bg: avatarBg, emoji: avatarEmoji },
      });
      setShowAvatarModal(false);
      refreshUser();
    } catch (error) {
      Alert.alert('Error', 'Failed to save avatar');
    }
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hrs}h ${mins}m`;
  };

  const getIconForMilestone = (icon: string) => {
    const iconMap: Record<string, string> = {
      'star': 'star',
      'fire': 'flame',
      'trophy': 'trophy',
      'book': 'book',
      'graduation-cap': 'school',
      'crown': 'ribbon',
    };
    return iconMap[icon] || 'star';
  };

  const colorOptions = ['#6366f1', '#ef4444', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#84cc16'];
  const emojiOptions = ['😊', '🚀', '📚', '🎯', '💪', '🔥', '⭐', '🎓', '🦊', '🐱', '🐶', '🦁'];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Winner Theme Banner */}
        {isWinnerTheme && (
          <View style={[styles.winnerBanner, { backgroundColor: colors.primary }]}>
            <Ionicons name="trophy" size={20} color="#fff" />
            <Text style={styles.winnerText}>{winnerSchool} is this month's champion!</Text>
          </View>
        )}

        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <TouchableOpacity style={styles.avatarContainer} onPress={() => setShowAvatarModal(true)}>
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.profileImage} />
            ) : user?.avatar_config ? (
              <View style={[styles.customAvatar, { backgroundColor: user.avatar_config.bg }]}>
                <Text style={styles.avatarEmoji}>{user.avatar_config.emoji}</Text>
              </View>
            ) : (
              <Ionicons name="person-circle" size={80} color="#6366f1" />
            )}
            <View style={styles.editBadge}>
              <Ionicons name="pencil" size={12} color="#fff" />
            </View>
          </TouchableOpacity>
          <Text style={styles.userName}>{user?.name}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          
          {user?.school_name ? (
            <View style={styles.schoolBadge}>
              <Ionicons name="school" size={16} color="#6366f1" />
              <Text style={styles.schoolName}>{user.school_name}</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.joinSchoolButton}
              onPress={() => setShowSchoolModal(true)}
            >
              <Text style={styles.joinSchoolText}>Join a School</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="time" size={28} color={colors.primary} />
            <Text style={styles.statValue}>{formatTime(user?.total_study_time || 0)}</Text>
            <Text style={styles.statLabel}>Total Study</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="star" size={28} color="#ffd700" />
            <Text style={styles.statValue}>{user?.rank_points || 0}</Text>
            <Text style={styles.statLabel}>Rank Points</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="flame" size={28} color="#ef4444" />
            <Text style={styles.statValue}>{user?.current_streak || 0}</Text>
            <Text style={styles.statLabel}>Day Streak</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="medal" size={28} color="#10b981" />
            <Text style={styles.statValue}>{user?.milestones_achieved?.length || 0}</Text>
            <Text style={styles.statLabel}>Milestones</Text>
          </View>
        </View>

        {/* Milestones Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Milestones</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {milestones.map((milestone) => (
              <View
                key={milestone.milestone_id}
                style={[
                  styles.milestoneCard,
                  milestone.achieved && styles.milestoneAchieved,
                ]}
              >
                <Ionicons
                  name={getIconForMilestone(milestone.badge_icon) as any}
                  size={32}
                  color={milestone.achieved ? '#ffd700' : '#4b5563'}
                />
                <Text style={[styles.milestoneName, milestone.achieved && styles.milestoneNameAchieved]}>
                  {milestone.name}
                </Text>
                <Text style={styles.milestoneDesc}>{milestone.hours_required}h</Text>
                <Text style={styles.milestonePoints}>+{milestone.points_reward} pts</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Current Status */}
        {(user?.current_music || user?.current_subject) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Currently</Text>
            <View style={styles.currentCard}>
              {user?.current_subject && (
                <View style={styles.currentItem}>
                  <Ionicons name="book" size={20} color="#6366f1" />
                  <Text style={styles.currentText}>Studying: {user.current_subject}</Text>
                </View>
              )}
              {user?.current_music && (
                <View style={styles.currentItem}>
                  <Ionicons name="musical-notes" size={20} color="#6366f1" />
                  <Text style={styles.currentText}>Listening: {user.current_music}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={logout}>
          <Ionicons name="log-out" size={20} color="#ef4444" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* School Selection Modal */}
      <Modal visible={showSchoolModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Join a School</Text>
              <TouchableOpacity onPress={() => setShowSchoolModal(false)}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.schoolList}>
              {schools.map((school) => (
                <TouchableOpacity
                  key={school.school_id}
                  style={styles.schoolItem}
                  onPress={() => joinSchool(school.school_id)}
                >
                  <View style={[styles.schoolColor, { backgroundColor: school.colors.primary }]} />
                  <View style={styles.schoolInfo}>
                    <Text style={styles.schoolItemName}>{school.name}</Text>
                    <Text style={styles.schoolMembers}>{school.member_count} members</Text>
                  </View>
                  <Text style={styles.schoolHours}>{Math.round(school.monthly_hours)}h</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.createSchoolButton}
              onPress={() => {
                setShowSchoolModal(false);
                setShowCreateSchoolModal(true);
              }}
            >
              <Ionicons name="add" size={20} color="#6366f1" />
              <Text style={styles.createSchoolText}>Create New School</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Create School Modal */}
      <Modal visible={showCreateSchoolModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create School</Text>
              <TouchableOpacity onPress={() => setShowCreateSchoolModal(false)}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="School name"
              placeholderTextColor="#6b7280"
              value={newSchoolName}
              onChangeText={setNewSchoolName}
            />

            <Text style={styles.colorLabel}>Primary Color</Text>
            <View style={styles.colorPicker}>
              {colorOptions.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    primaryColor === color && styles.colorSelected,
                  ]}
                  onPress={() => setPrimaryColor(color)}
                />
              ))}
            </View>

            <Text style={styles.colorLabel}>Secondary Color</Text>
            <View style={styles.colorPicker}>
              {colorOptions.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    secondaryColor === color && styles.colorSelected,
                  ]}
                  onPress={() => setSecondaryColor(color)}
                />
              ))}
            </View>

            <TouchableOpacity style={styles.submitButton} onPress={createSchool}>
              <Text style={styles.submitButtonText}>Create School</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Avatar Customization Modal */}
      <Modal visible={showAvatarModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Customize Avatar</Text>
              <TouchableOpacity onPress={() => setShowAvatarModal(false)}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>

            <View style={styles.avatarPreview}>
              <View style={[styles.previewAvatar, { backgroundColor: avatarBg }]}>
                <Text style={styles.previewEmoji}>{avatarEmoji}</Text>
              </View>
            </View>

            <Text style={styles.colorLabel}>Background Color</Text>
            <View style={styles.colorPicker}>
              {colorOptions.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    avatarBg === color && styles.colorSelected,
                  ]}
                  onPress={() => setAvatarBg(color)}
                />
              ))}
            </View>

            <Text style={styles.colorLabel}>Choose Icon</Text>
            <View style={styles.emojiPicker}>
              {emojiOptions.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  style={[
                    styles.emojiOption,
                    avatarEmoji === emoji && styles.emojiSelected,
                  ]}
                  onPress={() => setAvatarEmoji(emoji)}
                >
                  <Text style={styles.emojiText}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.submitButton} onPress={saveAvatar}>
              <Text style={styles.submitButtonText}>Save Avatar</Text>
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
  scrollContent: {
    paddingBottom: 40,
  },
  winnerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 12,
  },
  winnerText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 8,
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  avatarContainer: {
    position: 'relative',
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  customAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarEmoji: {
    fontSize: 40,
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#6366f1',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0a0a0a',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 12,
  },
  userEmail: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 4,
  },
  schoolBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 12,
  },
  schoolName: {
    color: '#6366f1',
    fontWeight: '600',
    marginLeft: 8,
  },
  joinSchoolButton: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 12,
  },
  joinSchoolText: {
    color: '#fff',
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    margin: '1%',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
  },
  milestoneCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginRight: 12,
    width: 120,
    opacity: 0.5,
  },
  milestoneAchieved: {
    opacity: 1,
    borderWidth: 2,
    borderColor: '#ffd700',
  },
  milestoneName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
  },
  milestoneNameAchieved: {
    color: '#fff',
  },
  milestoneDesc: {
    fontSize: 11,
    color: '#4b5563',
    marginTop: 4,
  },
  milestonePoints: {
    fontSize: 10,
    color: '#6366f1',
    marginTop: 4,
  },
  currentCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
  },
  currentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  currentText: {
    color: '#9ca3af',
    marginLeft: 10,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 12,
  },
  logoutText: {
    color: '#ef4444',
    fontWeight: '600',
    marginLeft: 8,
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
    maxHeight: '80%',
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
  colorLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9ca3af',
    marginBottom: 12,
  },
  colorPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  colorOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
    marginBottom: 10,
  },
  colorSelected: {
    borderWidth: 3,
    borderColor: '#fff',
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
  schoolList: {
    maxHeight: 300,
  },
  schoolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  schoolColor: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  schoolInfo: {
    flex: 1,
    marginLeft: 12,
  },
  schoolItemName: {
    color: '#fff',
    fontWeight: '600',
  },
  schoolMembers: {
    color: '#9ca3af',
    fontSize: 12,
    marginTop: 2,
  },
  schoolHours: {
    color: '#6366f1',
    fontWeight: 'bold',
  },
  createSchoolButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#252525',
    marginTop: 12,
  },
  createSchoolText: {
    color: '#6366f1',
    fontWeight: '600',
    marginLeft: 8,
  },
  avatarPreview: {
    alignItems: 'center',
    marginBottom: 20,
  },
  previewAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewEmoji: {
    fontSize: 50,
  },
  emojiPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  emojiOption: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#252525',
    borderRadius: 22,
    marginRight: 10,
    marginBottom: 10,
  },
  emojiSelected: {
    borderWidth: 2,
    borderColor: '#6366f1',
  },
  emojiText: {
    fontSize: 24,
  },
});
