import { io } from 'socket.io-client';
import { deriveSocketUrl } from '../utils/chatUtils.js';

const SOCKET_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SOCKET_URL) ||
  deriveSocketUrl(
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
      'http://localhost:5000/api/v1'
  );

let socketInstance = null;

export function createChatSocketOptions() {
  return {
    withCredentials: true, // Send HttpOnly access_token cookie; never put JWT in query params
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    transports: ['websocket', 'polling'],
  };
}

export function getChatSocket(socketFactory = io) {
  if (!socketInstance) {
    socketInstance = socketFactory(SOCKET_URL, createChatSocketOptions());
  }
  return socketInstance;
}

export function connectChatSocket(socketFactory = io) {
  const socket = getChatSocket(socketFactory);
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function disconnectChatSocket() {
  if (!socketInstance) return;
  socketInstance.removeAllListeners();
  if (socketInstance.connected) {
    socketInstance.disconnect();
  }
  socketInstance = null;
}

export function resetSocketClientForTesting() {
  socketInstance = null;
}
