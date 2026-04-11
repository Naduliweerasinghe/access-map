import { useEffect, useState } from "react";
import {
  Trophy, Crown, Medal, MapPin, Award, Flame, ChevronUp, Loader2,
  Star, Zap, Shield, Sparkles,
  Circle
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@ui/card";
import { Spinner } from "@components/ui/spinner";
import { getLeaderboard } from "@services/userService";
import { useAuth } from "@context/authContext";

const LEVELS = [
  { points: 0,    name: "Newcomer",             color: "#888780", icon: MapPin    },
  { points: 100,  name: "Explorer",             color: "#1D9E75", icon: Zap       },
  { points: 300,  name: "Contributor",          color: "#378ADD", icon: Star      },
  { points: 600,  name: "Advocate",             color: "#7F77DD", icon: Shield    },
  { points: 1000, name: "Champion",             color: "#D85A30", icon: Crown     },
  { points: 2000, name: "Accessibility Hero",   color: "#D4537E", icon: Trophy    },
  { points: 5000, name: "Accessibility Legend", color: "#EF9F27", icon: Sparkles  },
];

const BADGES_META = [
  { id: "first_review",    label: "First Step",       color: "#1D9E75" },
  { id: "five_reviews",    label: "On the Move",      color: "#378ADD" },
  { id: "twenty_reviews",  label: "Trail Blazer",     color: "#7F77DD" },
  { id: "first_photo",     label: "Snapshot",         color: "#D85A30" },
  { id: "helpful_vote",    label: "Helpful",          color: "#D4537E" },
  { id: "community_post",  label: "Community Voice",  color: "#0F6E56" },
  { id: "streak_7",        label: "Week Warrior",     color: "#BA7517" },
  { id: "streak_30",       label: "Monthly Devotee",  color: "#993556" },
  { id: "diverse_needs",   label: "Inclusive Eye",    color: "#534AB7" },
  { id: "top_10",          label: "Top 10",           color: "#EF9F27" },
];

const FILTER_OPTIONS = ["All time", "This month", "This week"];

function getLevelData(points = 0) {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (points >= LEVELS[i].points) idx = i;
  }
  const current  = LEVELS[idx];
  const next     = LEVELS[idx + 1] ?? current;
  const maxLevel = idx === LEVELS.length - 1;
  const progress = maxLevel
    ? 100
    : Math.round(Math.min(100, Math.max(0,
        (points - current.points) / (next.points - current.points) * 100
      )));
  return { current, next, idx, progress, maxLevel };
}

const PALETTE = ["#171717"];
function avatarColor(name) {
  return PALETTE[(name || "").charCodeAt(0) % PALETTE.length];
}
function initials(name) {
  return (name || "?").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

function Avatar({ user, size = 36 }) {
  if (user?.avatar) {
    return (
      <img
        src={user.avatar}
        alt={user.fullName}
        style={{ width: size, height: size, flexShrink: 0 }}
        className="rounded-full object-cover border"
      />
    );
  }
  return (
    <div
      style={{
        width: size, height: size, borderRadius: "50%",
        background: avatarColor(user?.fullName),
        color: "#fff",
        fontSize: Math.round(size * 0.36),
        flexShrink: 0,
      }}
      className="flex items-center justify-center font-semibold tracking-wide"
    >
      {initials(user?.fullName)}
    </div>
  );
}

function LevelBadge({ levelData, small = false }) {
  const { current } = levelData;
  const Icon = current.icon;
  return (
    <span
      style={{
        display: "inline-flex", alignItems: "center", gap: 4,
        padding: small ? "2px 8px" : "3px 10px",
        borderRadius: 99,
        border: `1px solid ${current.color}70`,
        background: `${current.color}18`,
        color: current.color,
        fontWeight: 600,
        fontSize: small ? 10 : 11,
      }}
    >
      <Icon size={small ? 10 : 12} />
      {current.name}
    </span>
  );
}

function RankBadge({ rank }) {
  const className =
    rank === 1 ? "bg-amber-50 text-amber-600 border border-amber-400" :
    rank === 2 ? "bg-green-50 text-green-600 border border-green-400" :
    rank === 3 ? "bg-blue-50 text-blue-600 border border-blue-400" :
    "bg-muted text-muted-foreground";

  const Icon = rank === 1 ? Crown : rank === 2 ? Medal : rank === 3 ? Medal : null;
  return (
    <div
      className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold min-w-10 justify-center shrink-0 ${className}`}
    >
      {Icon && <Icon size={12} />}
      #{rank}
    </div>
  );
}

function BadgePill({ badgeId }) {
  const meta = BADGES_META.find((b) => b.id === badgeId) || { label: badgeId, color: "#888" };
  return (
    <span
      style={{
        display: "inline-flex", alignItems: "center", gap: 3,
        padding: "2px 8px", borderRadius: 99,
        border: `1px solid ${meta.color}44`,
        background: `${meta.color}14`,
        color: meta.color,
        fontSize: 10, fontWeight: 500,
      }}
    >
      {meta.label}
    </span>
  );
}

function StreakPill({ streak }) {
  if (!streak) return null;
  return (
    <span className={`inline-flex items-center gap-2.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${streak >= 7 ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
      <Flame size={10} />
      {streak}d
    </span>
  );
}

function Podium({ top3 }) {
  if (top3.length < 3) return null;
  const order    = [top3[1], top3[0], top3[2]];
  const ranks    = [2, 1, 3];
  const heights  = ["h-20", "h-28", "h-16"];
  const podiumStyles = [
    { bg: "bg-amber-50", border: "border-amber-400", text: "text-amber-600" },
    { bg: "bg-green-50", border: "border-green-400", text: "text-green-600" },
    { bg: "bg-blue-50", border: "border-blue-400", text: "text-blue-600" },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 items-end">
      {order.map((user, ci) => {
        const rank   = ranks[ci];
        const ld     = getLevelData(user.stats?.points ?? 0);
        const style  = podiumStyles[rank - 1] || { bg: "bg-muted/20", border: "border-border", text: "text-muted-foreground" };

        return (
          <div key={user.id} className="flex flex-col items-center gap-1.5">
            <div className="relative">
              <Avatar user={user} size={rank === 1 ? 52 : 40} />
              {rank === 1 && (
                <Crown
                  size={20}
                  className="text-amber-500 absolute"
                  style={{ position: "absolute", top: -22, left: "50%", transform: "translateX(-50%)" }}
                />
              )}
            </div>
            <p className="text-xs font-semibold text-foreground text-center leading-tight">
              {(user.fullName || "").split(" ")[0]}
            </p>
            <LevelBadge levelData={ld} small />
            <div className={`w-full ${heights[ci]} flex flex-col items-center justify-center gap-0.5 rounded-t-xl border ${style.border} ${style.bg}`}>
              <span className={`font-semibold ${style.text}`} style={{ fontSize: 15 }}>#{rank}</span>
              <span className="text-xs text-muted-foreground">
                {(user.stats?.points ?? 0).toLocaleString()} pts
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Leaderboard() {
  const { user: currentUser } = useAuth();
  const [loading, setLoading]       = useState(true);
  const [leaderboard, setLeaderboard] = useState([]);
  const [error, setError]           = useState("");
  const [filter, setFilter]         = useState("All time");
  const [expanded, setExpanded]     = useState(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getLeaderboard(10);
        setLeaderboard(res.data.data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load leaderboard.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [filter]);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-muted px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">

        {/* Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <Trophy className="h-8 w-8 text-gray-500"/>
            <h1 className="text-3xl font-semibold text-foreground">Leaderboard</h1>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Top contributors making public spaces more accessible for everyone.
          </p>
        </div>

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all border cursor-pointer ${
                filter === f
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Top contributors</CardTitle>
            <CardDescription className="mb-1">Sorted by total points earned across accessibility contributions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {loading ? (
              <div className="flex min-h-70 items-center justify-center">
                <Spinner />
              </div>
            ) : error ? (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
                {error}
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="rounded-xl border border-border bg-background p-6 text-sm text-muted-foreground">
                No leaderboard entries are available yet.
              </div>
            ) : (
              <>
                {/* Podium */}
                {leaderboard.length >= 3 && (
                  <Podium top3={leaderboard.slice(0, 3)} />
                )}

                {/* Full list */}
                <div className="rounded-xl border border-border overflow-hidden">
                  {leaderboard.map((user) => {
                    const ld        = getLevelData(user.stats?.points ?? 0);
                    const isMe      = user.id === currentUser?.id;
                    const isExp     = expanded === user.id;
                    const earnedBadges = (user.stats?.badges || []);

                    return (
                      <div key={user.id}>
                        <div
                          onClick={() => setExpanded(isExp ? null : user.id)}
                          className={`flex items-center gap-3 px-4 py-3 cursor-pointer border-b  border-border transition-colors hover:bg-muted/50`}
                        >
                          <RankBadge rank={user.rank} />
                          <Avatar user={user} size={34} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-semibold text-foreground">
                                {user.fullName || "Anonymous"}
                                {isMe && <span className="text-xs ml-1 text-primary">(You) </span>}
                              </p>
                              {(user.stats?.streak ?? 0) >= 3 && (
                                <StreakPill streak={user.stats.streak} />
                              )}
                            </div>
                            <LevelBadge levelData={ld} small />
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-bold text-foreground">
                              {(user.stats?.points ?? 0).toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground">pts</p>
                          </div>
                          <ChevronUp
                            size={14}
                            className="text-muted-foreground shrink-0 transition-transform duration-200"
                            style={{ transform: isExp ? "rotate(0deg)" : "rotate(180deg)" }}
                          />
                        </div>

                        {/* Expanded detail */}
                        {isExp && (
                          <div className="px-4 py-3 bg-muted/40 border-b border-border space-y-2">
                            <div className="flex gap-4 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <MapPin size={12} className="text-green-600" />
                                {user.stats?.totalReviews ?? 0} reviews
                              </span>
                              <span className="flex items-center gap-1">
                                <Award size={12} className="text-blue-600"/>
                                {earnedBadges.length} badges
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {earnedBadges.length > 0
                                ? earnedBadges.map((b) => <BadgePill key={b} badgeId={b} />)
                                : <span className="text-xs text-muted-foreground">No badges yet</span>
                              }
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
