import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import * as Linking from 'expo-linking';

export default function Index() {
  const router = useRouter();
  const { user, loading, processSessionId } = useAuth();
  const [processingAuth, setProcessingAuth] = useState(true);

  useEffect(() => {
    const handleAuth = async () => {
      // Check for session_id in URL (web)
      if (Platform.OS === 'web') {
        const hash = window.location.hash;
        if (hash && hash.includes('session_id=')) {
          const sessionId = hash.split('session_id=')[1]?.split('&')[0];
          if (sessionId) {
            await processSessionId(sessionId);
            window.history.replaceState(null, '', window.location.pathname);
          }
        }
      } else {
        // Check for deep link (mobile)
        const url = await Linking.getInitialURL();
        if (url) {
          const parsed = Linking.parse(url);
          const sessionId = parsed.queryParams?.session_id as string;
          if (sessionId) {
            await processSessionId(sessionId);
          }
        }
      }
      setProcessingAuth(false);
    };

    handleAuth();
  }, []);

  useEffect(() => {
    if (!loading && !processingAuth) {
      if (user) {
        router.replace('/(tabs)');
      } else {
        router.replace('/login');
      }
    }
  }, [user, loading, processingAuth]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Study Ranked</Text>
      <Text style={styles.subtitle}>Compete. Learn. Achieve.</Text>
      <ActivityIndicator size="large" color="#6366f1" style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9ca3af',
    marginBottom: 24,
  },
  loader: {
    marginTop: 20,
  },
});
