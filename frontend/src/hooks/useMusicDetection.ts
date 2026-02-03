import { useState, useEffect } from 'react';
import { Audio } from 'expo-av';
import { api } from '../services/api';

/**
 * Hook to detect if the device is playing music
 * Updates the user's music_listening status on the backend
 */
export const useMusicDetection = (enabled: boolean = true) => {
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const requestPermission = async () => {
      try {
        const { status } = await Audio.requestPermissionsAsync();
        setHasPermission(status === 'granted');
      } catch (error) {
        console.error('Failed to request audio permissions:', error);
      }
    };

    requestPermission();
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !hasPermission) return;

    let interval: NodeJS.Timeout;

    const checkMusicStatus = async () => {
      try {
        // Check if other audio is playing on the device
        const status = await Audio.getStatusAsync();
        const isPlaying = status.isLoaded && status.isPlaying;
        
        if (isPlaying !== isMusicPlaying) {
          setIsMusicPlaying(isPlaying);
          
          // Update backend
          try {
            await api.put('/users/me', {
              music_listening: isPlaying
            });
          } catch (error) {
            console.error('Failed to update music status:', error);
          }
        }
      } catch (error) {
        // Audio status check might fail, that's okay
        console.log('Music detection check:', error);
      }
    };

    // Check every 5 seconds
    interval = setInterval(checkMusicStatus, 5000);
    checkMusicStatus(); // Initial check

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [enabled, hasPermission, isMusicPlaying]);

  return { isMusicPlaying, hasPermission };
};
