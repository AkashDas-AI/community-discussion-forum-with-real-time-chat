import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext.jsx';
import {
  formatNotificationError,
  listNotificationsRequest,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
} from '../services/notificationService.js';
import {
  connectChatSocket,
  disconnectChatSocket,
} from '../sockets/socketClient.js';
import {
  NOTIFICATION_PAGE_LIMIT,
  applyAllNotificationsRead,
  applyNotificationRead,
  mergeNotification,
  reconcileUnreadCount,
} from '../utils/notificationUtils.js';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id || null;

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  const requestSeqRef = useRef(0);
  const activeUserIdRef = useRef(null);
  const notificationsRef = useRef([]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    activeUserIdRef.current = isAuthenticated ? currentUserId : null;
  }, [isAuthenticated, currentUserId]);

  const loadNotifications = useCallback(
    async ({ signal } = {}) => {
      if (!isAuthenticated || !currentUserId) return;
      const seq = ++requestSeqRef.current;
      const userIdAtStart = currentUserId;
      setIsLoading(true);
      setError('');

      try {
        const result = await listNotificationsRequest(
          { page: 1, limit: NOTIFICATION_PAGE_LIMIT, unreadOnly: false },
          signal ? { signal } : {}
        );
        if (
          seq !== requestSeqRef.current ||
          signal?.aborted ||
          activeUserIdRef.current !== userIdAtStart
        ) {
          return;
        }
        setNotifications(result.notifications);
        setUnreadCount(reconcileUnreadCount(result.unreadCount, 0));
      } catch (err) {
        const parsed = formatNotificationError(err);
        if (
          parsed.isCanceled ||
          seq !== requestSeqRef.current ||
          signal?.aborted ||
          activeUserIdRef.current !== userIdAtStart
        ) {
          return;
        }
        setError(parsed.message);
      } finally {
        if (
          seq === requestSeqRef.current &&
          !signal?.aborted &&
          activeUserIdRef.current === userIdAtStart
        ) {
          setIsLoading(false);
        }
      }
    },
    [isAuthenticated, currentUserId]
  );

  // Reset state & load initial notifications when authenticated user changes
  useEffect(() => {
    if (!isAuthenticated || !currentUserId) {
      requestSeqRef.current += 1;
      setNotifications([]);
      setUnreadCount(0);
      setIsLoading(false);
      setError('');
      setIsSocketConnected(false);
      disconnectChatSocket();
      return undefined;
    }

    const controller = new AbortController();
    setNotifications([]);
    setUnreadCount(0);
    loadNotifications({ signal: controller.signal });

    return () => controller.abort();
  }, [isAuthenticated, currentUserId, loadNotifications]);

  // Shared authenticated Socket.IO lifecycle (stays alive across route changes)
  useEffect(() => {
    if (!isAuthenticated || !currentUserId) {
      return undefined;
    }

    const socket = connectChatSocket();
    let hasConnectedOnce = socket.connected;

    const handleConnect = () => {
      setIsSocketConnected(true);
      if (hasConnectedOnce) {
        // Reconcile any notifications missed while disconnected
        loadNotifications();
      }
      hasConnectedOnce = true;
    };

    const handleDisconnect = () => {
      setIsSocketConnected(false);
    };

    const handleNewNotification = (incoming) => {
      if (!incoming?.id) return;
      const alreadyExists = notificationsRef.current.some(
        (item) => String(item.id) === String(incoming.id)
      );
      const next = mergeNotification(notificationsRef.current, incoming);
      notificationsRef.current = next;
      setNotifications(next);
      if (!alreadyExists && !incoming.isRead) {
        setUnreadCount((count) => reconcileUnreadCount(count, 1));
      }
    };

    const handleNotificationRead = (payload) => {
      if (!payload?.notificationId) return;
      const { notifications: next, wasUnread } = applyNotificationRead(
        notificationsRef.current,
        payload
      );
      notificationsRef.current = next;
      setNotifications(next);
      if (wasUnread) {
        setUnreadCount((count) => reconcileUnreadCount(count, -1));
      }
    };

    const handleAllRead = (payload) => {
      const next = applyAllNotificationsRead(
        notificationsRef.current,
        payload?.readAt || new Date().toISOString()
      );
      notificationsRef.current = next;
      setNotifications(next);
      setUnreadCount(0);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('notification:new', handleNewNotification);
    socket.on('notification:read', handleNotificationRead);
    socket.on('notification:all_read', handleAllRead);

    if (socket.connected) {
      setIsSocketConnected(true);
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('notification:new', handleNewNotification);
      socket.off('notification:read', handleNotificationRead);
      socket.off('notification:all_read', handleAllRead);
      disconnectChatSocket();
    };
  }, [isAuthenticated, currentUserId, loadNotifications]);

  const markAsRead = useCallback(
    async (notification) => {
      if (!notification?.id || notification.isRead) return { ok: true };

      const prevNotifications = notifications;
      const prevUnread = unreadCount;
      const optimisticReadAt = new Date().toISOString();

      setNotifications((prev) =>
        applyNotificationRead(prev, {
          notificationId: notification.id,
          readAt: optimisticReadAt,
        }).notifications
      );
      setUnreadCount((count) => reconcileUnreadCount(count, -1));

      try {
        await markNotificationReadRequest(notification.id);
        return { ok: true };
      } catch (err) {
        setNotifications(prevNotifications);
        setUnreadCount(prevUnread);
        const parsed = formatNotificationError(
          err,
          'Unable to mark notification as read.'
        );
        setError(parsed.message);
        return { ok: false, error: parsed.message };
      }
    },
    [notifications, unreadCount]
  );

  const markAllAsRead = useCallback(async () => {
    if (unreadCount === 0) return { ok: true };

    const prevNotifications = notifications;
    const prevUnread = unreadCount;
    const optimisticReadAt = new Date().toISOString();

    setNotifications((prev) => applyAllNotificationsRead(prev, optimisticReadAt));
    setUnreadCount(0);

    try {
      await markAllNotificationsReadRequest();
      return { ok: true };
    } catch (err) {
      setNotifications(prevNotifications);
      setUnreadCount(prevUnread);
      const parsed = formatNotificationError(
        err,
        'Unable to mark all notifications as read.'
      );
      setError(parsed.message);
      return { ok: false, error: parsed.message };
    }
  }, [notifications, unreadCount]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      error,
      isSocketConnected,
      refreshNotifications: loadNotifications,
      markAsRead,
      markAllAsRead,
    }),
    [
      notifications,
      unreadCount,
      isLoading,
      error,
      isSocketConnected,
      loadNotifications,
      markAsRead,
      markAllAsRead,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return ctx;
}
