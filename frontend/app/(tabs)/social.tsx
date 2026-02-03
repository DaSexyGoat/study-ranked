import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { api } from '../../src/services/api';

type SocialTab = 'notes' | 'questions';

interface Note {
  note_id: string;
  user_id: string;
  user_name: string;
  title: string;
  content: string;
  subject?: string;
  thumbs_up: number;
  thumbs_up_users: string[];
  created_at: string;
}

interface Answer {
  answer_id: string;
  user_id: string;
  user_name: string;
  content: string;
  thumbs_up: number;
  thumbs_up_users: string[];
  is_accepted: boolean;
  created_at: string;
}

interface Question {
  question_id: string;
  user_id: string;
  user_name: string;
  title: string;
  content: string;
  subject?: string;
  answers: Answer[];
  created_at: string;
}

export default function SocialScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<SocialTab>('notes');
  const [notes, setNotes] = useState<Note[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showNewNoteModal, setShowNewNoteModal] = useState(false);
  const [showNewQuestionModal, setShowNewQuestionModal] = useState(false);
  const [showQuestionDetail, setShowQuestionDetail] = useState<Question | null>(null);
  
  // Form states
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newAnswer, setNewAnswer] = useState('');

  const fetchData = useCallback(async () => {
    try {
      if (activeTab === 'notes') {
        const response = await api.get('/notes');
        setNotes(response.data);
      } else {
        const response = await api.get('/questions');
        setQuestions(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch social data:', error);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const createNote = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }
    try {
      await api.post('/notes', {
        title: newTitle,
        content: newContent,
        subject: newSubject || null,
      });
      setShowNewNoteModal(false);
      setNewTitle('');
      setNewContent('');
      setNewSubject('');
      fetchData();
    } catch (error) {
      Alert.alert('Error', 'Failed to create note');
    }
  };

  const createQuestion = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }
    try {
      await api.post('/questions', {
        title: newTitle,
        content: newContent,
        subject: newSubject || null,
      });
      setShowNewQuestionModal(false);
      setNewTitle('');
      setNewContent('');
      setNewSubject('');
      fetchData();
    } catch (error) {
      Alert.alert('Error', 'Failed to create question');
    }
  };

  const thumbsUpNote = async (noteId: string) => {
    try {
      await api.post(`/notes/${noteId}/thumbs-up`);
      fetchData();
    } catch (error: any) {
      if (error.response?.status === 400) {
        Alert.alert('Info', 'You already liked this note');
      }
    }
  };

  const addAnswer = async (questionId: string) => {
    if (!newAnswer.trim()) return;
    try {
      await api.post(`/questions/${questionId}/answers`, {
        content: newAnswer,
      });
      setNewAnswer('');
      // Refresh question detail
      const response = await api.get('/questions');
      setQuestions(response.data);
      const updated = response.data.find((q: Question) => q.question_id === questionId);
      if (updated) setShowQuestionDetail(updated);
    } catch (error) {
      Alert.alert('Error', 'Failed to add answer');
    }
  };

  const thumbsUpAnswer = async (questionId: string, answerId: string) => {
    try {
      await api.post(`/questions/${questionId}/answers/${answerId}/thumbs-up`);
      const response = await api.get('/questions');
      setQuestions(response.data);
      const updated = response.data.find((q: Question) => q.question_id === questionId);
      if (updated) setShowQuestionDetail(updated);
    } catch (error: any) {
      if (error.response?.status === 400) {
        Alert.alert('Info', 'You already liked this answer');
      }
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const renderNote = ({ item }: { item: Note }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.authorInfo}>
          <Ionicons name="person-circle" size={32} color="#6366f1" />
          <View style={styles.authorText}>
            <Text style={styles.authorName}>{item.user_name}</Text>
            <Text style={styles.date}>{formatDate(item.created_at)}</Text>
          </View>
        </View>
        {item.subject && (
          <View style={styles.subjectBadge}>
            <Text style={styles.subjectText}>{item.subject}</Text>
          </View>
        )}
      </View>
      <Text style={styles.cardTitle}>{item.title}</Text>
      <Text style={styles.cardContent} numberOfLines={4}>{item.content}</Text>
      <View style={styles.cardFooter}>
        <TouchableOpacity
          style={[
            styles.thumbsButton,
            item.thumbs_up_users?.includes(user?.user_id || '') && styles.thumbsButtonActive
          ]}
          onPress={() => thumbsUpNote(item.note_id)}
        >
          <Ionicons
            name={item.thumbs_up_users?.includes(user?.user_id || '') ? 'thumbs-up' : 'thumbs-up-outline'}
            size={20}
            color={item.thumbs_up_users?.includes(user?.user_id || '') ? '#6366f1' : '#6b7280'}
          />
          <Text style={[
            styles.thumbsCount,
            item.thumbs_up_users?.includes(user?.user_id || '') && styles.thumbsCountActive
          ]}>
            {item.thumbs_up}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderQuestion = ({ item }: { item: Question }) => (
    <TouchableOpacity style={styles.card} onPress={() => setShowQuestionDetail(item)}>
      <View style={styles.cardHeader}>
        <View style={styles.authorInfo}>
          <Ionicons name="person-circle" size={32} color="#6366f1" />
          <View style={styles.authorText}>
            <Text style={styles.authorName}>{item.user_name}</Text>
            <Text style={styles.date}>{formatDate(item.created_at)}</Text>
          </View>
        </View>
        {item.subject && (
          <View style={styles.subjectBadge}>
            <Text style={styles.subjectText}>{item.subject}</Text>
          </View>
        )}
      </View>
      <Text style={styles.cardTitle}>{item.title}</Text>
      <Text style={styles.cardContent} numberOfLines={2}>{item.content}</Text>
      <View style={styles.cardFooter}>
        <View style={styles.answersInfo}>
          <Ionicons name="chatbubble-outline" size={18} color="#6b7280" />
          <Text style={styles.answersCount}>{item.answers?.length || 0} answers</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#6b7280" />
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Social</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => activeTab === 'notes' ? setShowNewNoteModal(true) : setShowNewQuestionModal(true)}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'notes' && styles.activeTab]}
          onPress={() => setActiveTab('notes')}
        >
          <Ionicons
            name="document-text"
            size={18}
            color={activeTab === 'notes' ? '#6366f1' : '#6b7280'}
          />
          <Text style={[styles.tabText, activeTab === 'notes' && styles.activeTabText]}>
            Notes
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'questions' && styles.activeTab]}
          onPress={() => setActiveTab('questions')}
        >
          <Ionicons
            name="help-circle"
            size={18}
            color={activeTab === 'questions' ? '#6366f1' : '#6b7280'}
          />
          <Text style={[styles.tabText, activeTab === 'questions' && styles.activeTabText]}>
            Q&A
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={activeTab === 'notes' ? notes : questions}
        renderItem={activeTab === 'notes' ? renderNote : renderQuestion}
        keyExtractor={(item) => activeTab === 'notes' ? (item as Note).note_id : (item as Question).question_id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons
              name={activeTab === 'notes' ? 'document-text-outline' : 'help-circle-outline'}
              size={60}
              color="#6b7280"
            />
            <Text style={styles.emptyText}>
              No {activeTab === 'notes' ? 'notes' : 'questions'} yet
            </Text>
            <Text style={styles.emptySubtext}>
              Be the first to share!
            </Text>
          </View>
        }
      />

      {/* New Note Modal */}
      <Modal visible={showNewNoteModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Share Note</Text>
              <TouchableOpacity onPress={() => setShowNewNoteModal(false)}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <TextInput
                style={styles.input}
                placeholder="Title"
                placeholderTextColor="#6b7280"
                value={newTitle}
                onChangeText={setNewTitle}
              />
              <TextInput
                style={styles.input}
                placeholder="Subject (optional)"
                placeholderTextColor="#6b7280"
                value={newSubject}
                onChangeText={setNewSubject}
              />
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Your notes..."
                placeholderTextColor="#6b7280"
                value={newContent}
                onChangeText={setNewContent}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
              <TouchableOpacity style={styles.submitButton} onPress={createNote}>
                <Text style={styles.submitButtonText}>Share Note</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* New Question Modal */}
      <Modal visible={showNewQuestionModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ask Question</Text>
              <TouchableOpacity onPress={() => setShowNewQuestionModal(false)}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <TextInput
                style={styles.input}
                placeholder="Question title"
                placeholderTextColor="#6b7280"
                value={newTitle}
                onChangeText={setNewTitle}
              />
              <TextInput
                style={styles.input}
                placeholder="Subject (optional)"
                placeholderTextColor="#6b7280"
                value={newSubject}
                onChangeText={setNewSubject}
              />
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe your question..."
                placeholderTextColor="#6b7280"
                value={newContent}
                onChangeText={setNewContent}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
              <TouchableOpacity style={styles.submitButton} onPress={createQuestion}>
                <Text style={styles.submitButtonText}>Ask Question</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Question Detail Modal */}
      <Modal visible={!!showQuestionDetail} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalContent, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Question</Text>
              <TouchableOpacity onPress={() => setShowQuestionDetail(null)}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>
            {showQuestionDetail && (
              <ScrollView style={styles.questionDetail}>
                <Text style={styles.questionTitle}>{showQuestionDetail.title}</Text>
                <Text style={styles.questionContent}>{showQuestionDetail.content}</Text>
                
                <Text style={styles.answersTitle}>
                  Answers ({showQuestionDetail.answers?.length || 0})
                </Text>
                
                {showQuestionDetail.answers?.map((answer) => (
                  <View key={answer.answer_id} style={styles.answerCard}>
                    <View style={styles.answerHeader}>
                      <Ionicons name="person-circle" size={28} color="#6366f1" />
                      <Text style={styles.answerAuthor}>{answer.user_name}</Text>
                    </View>
                    <Text style={styles.answerContent}>{answer.content}</Text>
                    <TouchableOpacity
                      style={styles.thumbsButton}
                      onPress={() => thumbsUpAnswer(showQuestionDetail.question_id, answer.answer_id)}
                    >
                      <Ionicons
                        name={answer.thumbs_up_users?.includes(user?.user_id || '') ? 'thumbs-up' : 'thumbs-up-outline'}
                        size={18}
                        color={answer.thumbs_up_users?.includes(user?.user_id || '') ? '#6366f1' : '#6b7280'}
                      />
                      <Text style={styles.thumbsCount}>{answer.thumbs_up}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                
                <View style={styles.answerInputContainer}>
                  <TextInput
                    style={styles.answerInput}
                    placeholder="Write your answer..."
                    placeholderTextColor="#6b7280"
                    value={newAnswer}
                    onChangeText={setNewAnswer}
                    multiline
                  />
                  <TouchableOpacity
                    style={styles.answerSubmit}
                    onPress={() => addAnswer(showQuestionDetail.question_id)}
                  >
                    <Ionicons name="send" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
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
  addButton: {
    backgroundColor: '#6366f1',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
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
    paddingHorizontal: 20,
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
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  authorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorText: {
    marginLeft: 10,
  },
  authorName: {
    color: '#fff',
    fontWeight: '600',
  },
  date: {
    color: '#6b7280',
    fontSize: 12,
  },
  subjectBadge: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  subjectText: {
    color: '#6366f1',
    fontSize: 12,
    fontWeight: '600',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  cardContent: {
    color: '#9ca3af',
    lineHeight: 22,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#252525',
  },
  thumbsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#252525',
  },
  thumbsButtonActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
  },
  thumbsCount: {
    color: '#6b7280',
    marginLeft: 6,
    fontWeight: '600',
  },
  thumbsCountActive: {
    color: '#6366f1',
  },
  answersInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  answersCount: {
    color: '#6b7280',
    marginLeft: 6,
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
    marginBottom: 12,
  },
  textArea: {
    minHeight: 120,
  },
  submitButton: {
    backgroundColor: '#6366f1',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  questionDetail: {
    flex: 1,
  },
  questionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
  },
  questionContent: {
    color: '#9ca3af',
    lineHeight: 24,
    marginBottom: 24,
  },
  answersTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 12,
  },
  answerCard: {
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  answerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  answerAuthor: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 8,
  },
  answerContent: {
    color: '#9ca3af',
    marginBottom: 10,
  },
  answerInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 16,
  },
  answerInput: {
    flex: 1,
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 12,
    color: '#fff',
    maxHeight: 100,
  },
  answerSubmit: {
    backgroundColor: '#6366f1',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
});
