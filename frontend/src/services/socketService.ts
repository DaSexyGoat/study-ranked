import { io, Socket } from 'socket.io-client';
import Constants from 'expo-constants';

const backendUrl = Constants.expoConfig?.extra?.EXPO_PUBLIC_API_URL || 
                   process.env.EXPO_PUBLIC_API_URL ||
                   'https://88b57981-fd71-4c67-bfa8-9221a2f9ba40.preview.emergentagent.com';

console.log('🔌 Socket Configuration:');
console.log('   Backend URL:', backendUrl);

class SocketService {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<Function>> = new Map();

  connect(userId?: string) {
    if (this.socket?.connected) {
      return;
    }

    // Connect to the Socket.IO server
    this.socket = io(backendUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id);
      
      // Join the global leaderboard room
      this.socket?.emit('join_study_room', { room: 'global_leaderboard' });
      
      // Join personal room if user ID is provided
      if (userId) {
        this.socket?.emit('join_study_room', { room: userId });
      }
    });

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
    });

    // Set up event forwarding
    this.setupEventForwarding();
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.listeners.clear();
  }

  private setupEventForwarding() {
    const events = [
      'study_started',
      'study_ended',
      'leaderboard_update',
      'new_message',
      'user_joined'
    ];

    events.forEach(event => {
      this.socket?.on(event, (data: any) => {
        const eventListeners = this.listeners.get(event);
        if (eventListeners) {
          eventListeners.forEach(listener => listener(data));
        }
      });
    });
  }

  on(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  off(event: string, callback: Function) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(callback);
    }
  }

  emit(event: string, data: any) {
    this.socket?.emit(event, data);
  }
}

export default new SocketService();
