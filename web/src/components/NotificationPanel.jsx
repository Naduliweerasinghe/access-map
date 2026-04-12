import { useState, useEffect, useRef } from "react";
import { useNotifications } from "@/context/notificationContext";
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
  Check,
  Trash2,
  Loader2,
  BellOff,
} from "lucide-react";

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

// ── Relative time formatter ──────────────────────────────────
function timeAgo(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const seconds = Math.floor((now - date) / 1000);

  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Main Component ───────────────────────────────────────────
export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);

  const {
    notifications,
    unreadCount,
    loading,
    hasMore,
    markAsRead,
    markAllRead,
    clearAll,
    loadMore,
  } = useNotifications();

  // Close on click-outside
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    if (open) {
      document.addEventListener("keydown", handler);
      return () => document.removeEventListener("keydown", handler);
    }
  }, [open]);

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      markAsRead(notification._id);
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell Button */}
      <button
        id="notification-bell"
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground animate-in zoom-in duration-200">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div
          className="absolute right-0 mt-2 w-96 max-h-[520px] rounded-xl border border-border bg-background shadow-xl ring-1 ring-black/5 animate-in fade-in slide-in-from-top-2 duration-200 flex flex-col z-50"
          role="dialog"
          aria-label="Notifications panel"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                  {unreadCount} new
                </span>
              )}
            </div>
            <button
              onClick={() => setOpen(false)}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Notification List */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            {notifications.length === 0 && !loading ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-3">
                  <BellOff className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground mb-1">
                  No notifications yet
                </p>
                <p className="text-xs text-muted-foreground">
                  When you get notifications, they'll show up here
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.map((notification) => {
                  const config = TYPE_CONFIG[notification.type] || {
                    icon: Bell,
                    color: "text-muted-foreground",
                    bg: "bg-muted",
                  };
                  const Icon = config.icon;

                  return (
                    <li
                      key={notification._id}
                      onClick={() => handleNotificationClick(notification)}
                      className={`flex items-start gap-3 px-4 py-3 transition-colors cursor-pointer group ${
                        !notification.isRead
                          ? "bg-primary/[0.03] hover:bg-primary/[0.06]"
                          : "hover:bg-muted/50"
                      }`}
                    >
                      {/* Icon */}
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${config.bg} mt-0.5`}
                      >
                        <Icon className={`h-4 w-4 ${config.color}`} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm leading-snug ${
                            !notification.isRead
                              ? "font-medium text-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {notification.message}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {timeAgo(notification.createdAt)}
                        </p>
                      </div>

                      {/* Unread indicator */}
                      {!notification.isRead && (
                        <div className="mt-2.5 shrink-0">
                          <div className="h-2 w-2 rounded-full bg-primary" />
                        </div>
                      )}
                    </li>
                  );
                })}

                {/* Load more */}
                {hasMore && (
                  <li className="px-4 py-2.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        loadMore();
                      }}
                      disabled={loading}
                      className="w-full text-center text-xs font-medium text-primary hover:text-primary/80 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Loading…
                        </span>
                      ) : (
                        "Load more"
                      )}
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Footer Actions */}
          {notifications.length > 0 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-2.5 bg-muted/30">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  markAllRead();
                }}
                disabled={unreadCount === 0}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Check className="h-3 w-3" />
                Mark all read
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  clearAll();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-500 hover:text-red-600 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Clear all
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
