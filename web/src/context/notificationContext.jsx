import {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./authContext";
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  clearAllNotifications as clearAllAPI,
} from "@services/notificationService";
import toast from "react-hot-toast";

import {
  Bell,
  Star,
  Trophy,
  MessageSquare,
  Reply,
  Heart,
  ClipboardCheck,
  CheckCircle,
  XCircle,
  Shield,
  MapPin,
  X,
} from "lucide-react";

const WS_URL = import.meta.env.VITE_WS_URL || "http://localhost:5002";

// ── Notification type → icon + color mapping ─────────────────
const TYPE_CONFIG = {
  review_received: {
    icon: Star,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  review_helpful: {
    icon: Star,
    color: "text-blue-500",
    bg: "bg-blue-500/10",
  },
  badge_earned: {
    icon: Trophy,
    color: "text-yellow-500",
    bg: "bg-yellow-500/10",
  },
  comment_received: {
    icon: MessageSquare,
    color: "text-sky-500",
    bg: "bg-sky-500/10",
  },
  reply_received: {
    icon: Reply,
    color: "text-violet-500",
    bg: "bg-violet-500/10",
  },
  post_liked: {
    icon: Heart,
    color: "text-rose-500",
    bg: "bg-rose-500/10",
  },
  claim_submitted: {
    icon: ClipboardCheck,
    color: "text-orange-500",
    bg: "bg-orange-500/10",
  },
  claim_approved: {
    icon: CheckCircle,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  claim_rejected: {
    icon: XCircle,
    color: "text-red-500",
    bg: "bg-red-500/10",
  },
  verification_update: {
    icon: Shield,
    color: "text-teal-500",
    bg: "bg-teal-500/10",
  },
  profile_created: {
    icon: MapPin,
    color: "text-indigo-500",
    bg: "bg-indigo-500/10",
  },
};

// ── State ─────────────────────────────────────────────────────
const initialState = {
  notifications: [],
  unreadCount: 0,
  total: 0,
  page: 1,
  hasMore: false,
  loading: false,
  connected: false,
};

function notificationReducer(state, action) {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, loading: action.payload };

    case "SET_NOTIFICATIONS":
      return {
        ...state,
        notifications: action.payload.notifications,
        total: action.payload.total,
        unreadCount: action.payload.unreadCount,
        page: action.payload.page,
        hasMore: action.payload.hasMore,
        loading: false,
      };

    case "APPEND_NOTIFICATIONS":
      return {
        ...state,
        notifications: [...state.notifications, ...action.payload.notifications],
        total: action.payload.total,
        page: action.payload.page,
        hasMore: action.payload.hasMore,
        loading: false,
      };

    case "PREPEND_NOTIFICATION":
      return {
        ...state,
        notifications: [action.payload, ...state.notifications],
        unreadCount: state.unreadCount + 1,
        total: state.total + 1,
      };

    case "MARK_READ": {
      const updated = state.notifications.map((n) =>
        n._id === action.payload ? { ...n, isRead: true } : n
      );
      return {
        ...state,
        notifications: updated,
        unreadCount: Math.max(0, state.unreadCount - 1),
      };
    }

    case "MARK_ALL_READ": {
      const updated = state.notifications.map((n) => ({
        ...n,
        isRead: true,
      }));
      return { ...state, notifications: updated, unreadCount: 0 };
    }

    case "DELETE_NOTIFICATION": {
      const filtered = state.notifications.filter(
        (n) => n._id !== action.payload
      );
      const wasUnread = state.notifications.find(
        (n) => n._id === action.payload && !n.isRead
      );
      return {
        ...state,
        notifications: filtered,
        total: state.total - 1,
        unreadCount: wasUnread
          ? Math.max(0, state.unreadCount - 1)
          : state.unreadCount,
      };
    }

    case "CLEAR_ALL":
      return {
        ...state,
        notifications: [],
        total: 0,
        unreadCount: 0,
        hasMore: false,
      };

    case "SET_UNREAD_COUNT":
      return { ...state, unreadCount: action.payload };

    case "SET_CONNECTED":
      return { ...state, connected: action.payload };

    case "RESET":
      return { ...initialState };

    default:
      return state;
  }
}

// ── Context ───────────────────────────────────────────────────
const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [state, dispatch] = useReducer(notificationReducer, initialState);
  const { isAuthenticated, accessToken } = useAuth();
  const socketRef = useRef(null);

  // ── Socket.IO lifecycle ─────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      // Disconnect if logged out
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      dispatch({ type: "RESET" });
      return;
    }

    // Connect
    const socket = io(WS_URL, {
      auth: { token: accessToken },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
    });

    socket.on("connect", () => {
      dispatch({ type: "SET_CONNECTED", payload: true });
    });

    socket.on("disconnect", () => {
      dispatch({ type: "SET_CONNECTED", payload: false });
    });

    // Listen for real-time notifications
    socket.on("notification", (notification) => {
      dispatch({ type: "PREPEND_NOTIFICATION", payload: notification });

      // Show custom toast
      toast.custom(
        (t) => {
          const config = TYPE_CONFIG[notification.type] || {
            icon: Bell,
            color: "text-muted-foreground",
            bg: "bg-muted",
          };
          const Icon = config.icon;

          return (
            <div
              className={`${
                t.visible ? "animate-in fade-in zoom-in-95" : "animate-out fade-out zoom-out-95"
              } max-w-[350px] w-full bg-background border border-border rounded-2xl shadow-xl pointer-events-auto flex items-start gap-3 p-4 select-none`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${config.bg}`}
              >
                <Icon className={`h-5 w-5 ${config.color}`} />
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm font-semibold text-foreground tracking-tight">
                  {notification.title || "Notification"}
                </p>
                <p className="text-[13px] text-muted-foreground mt-0.5 leading-snug break-words">
                  {notification.message}
                </p>
              </div>
              <button
                onClick={() => toast.dismiss(t.id)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        },
        { duration: 5000, position: "bottom-right" }
      );
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, accessToken]);

  // ── Load initial notifications on auth ──────────────────
  useEffect(() => {
    if (!isAuthenticated) return;

    const loadInitial = async () => {
      dispatch({ type: "SET_LOADING", payload: true });
      try {
        const res = await fetchNotifications(1, 20);
        const data = res.data?.data || {};
        dispatch({
          type: "SET_NOTIFICATIONS",
          payload: {
            notifications: data.notifications || [],
            total: data.total || 0,
            unreadCount: data.unreadCount || 0,
            page: data.page || 1,
            hasMore: data.hasMore || false,
          },
        });
      } catch {
        dispatch({ type: "SET_LOADING", payload: false });
      }
    };

    loadInitial();
  }, [isAuthenticated]);

  // ── Actions ─────────────────────────────────────────────
  const loadMore = useCallback(async () => {
    if (state.loading || !state.hasMore) return;
    dispatch({ type: "SET_LOADING", payload: true });
    try {
      const nextPage = state.page + 1;
      const res = await fetchNotifications(nextPage, 20);
      const data = res.data?.data || {};
      dispatch({
        type: "APPEND_NOTIFICATIONS",
        payload: {
          notifications: data.notifications || [],
          total: data.total || 0,
          page: data.page || nextPage,
          hasMore: data.hasMore || false,
        },
      });
    } catch {
      dispatch({ type: "SET_LOADING", payload: false });
    }
  }, [state.loading, state.hasMore, state.page]);

  const markAsRead = useCallback(async (notificationId) => {
    try {
      await markNotificationRead(notificationId);
      dispatch({ type: "MARK_READ", payload: notificationId });
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      await markAllNotificationsRead();
      dispatch({ type: "MARK_ALL_READ" });
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  }, []);

  const clearAll = useCallback(async () => {
    try {
      await clearAllAPI();
      dispatch({ type: "CLEAR_ALL" });
    } catch (err) {
      console.error("Failed to clear notifications:", err);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await fetchUnreadCount();
      dispatch({
        type: "SET_UNREAD_COUNT",
        payload: res.data?.data?.unreadCount || 0,
      });
    } catch {
      // silent
    }
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        ...state,
        markAsRead,
        markAllRead,
        clearAll,
        loadMore,
        refreshUnreadCount,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context)
    throw new Error(
      "useNotifications must be used within a NotificationProvider"
    );
  return context;
}
