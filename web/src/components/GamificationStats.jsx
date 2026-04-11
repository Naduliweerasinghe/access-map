import { useState } from "react";
import {
  MapPin, Zap, Star, Shield, Crown, Trophy, Sparkles,
  Flame, Award, TrendingUp, Target, Lock, ChevronUp, CheckCircle,
} from "lucide-react";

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
  { id: "first_review",    label: "First Step",       desc: "Submit your first review",             color: "#1D9E75", icon: MapPin    },
  { id: "five_reviews",    label: "On the Move",       desc: "Submit 5 reviews",                     color: "#378ADD", icon: Star      },
  { id: "twenty_reviews",  label: "Trail Blazer",      desc: "Submit 20 reviews",                    color: "#7F77DD", icon: Zap       },
  { id: "first_photo",     label: "Snapshot",          desc: "Add your first photo",                 color: "#D85A30", icon: Award     },
  { id: "helpful_vote",    label: "Helpful",           desc: "Receive 10 helpful votes",             color: "#D4537E", icon: TrendingUp},
  { id: "community_post",  label: "Community Voice",   desc: "Post in the community",                color: "#0F6E56", icon: Star      },
  { id: "streak_7",        label: "Week Warrior",      desc: "Contribute 7 days in a row",           color: "#BA7517", icon: Flame     },
  { id: "streak_30",       label: "Monthly Devotee",   desc: "Contribute 30 days in a row",          color: "#993556", icon: Flame     },
  { id: "diverse_needs",   label: "Inclusive Eye",     desc: "Review for all 4 accessibility needs", color: "#534AB7", icon: Shield    },
  { id: "top_10",          label: "Top 10",            desc: "Reach the leaderboard top 10",         color: "#EF9F27", icon: Trophy    },
];

const POINT_ACTIONS = [
  {action: "create_accessibility", label: "Create an accessibility profile", points: 50 },
  { action: "first_review_place", label: "Add first review for a place", points: 20 },
  { action: "review",             label: "Submit a review",         points: 10 },
  { action: "photo",              label: "Add a photo for a review",             points: 5  },
  { action: "community_post",     label: "Add a community post",          points: 5  },
  { action: "helpful_vote",       label: "Receive a helpful vote",  points: 3  },
  { action: "daily_login",        label: "Daily login streak",      points: 2  },

];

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
  return { current, next, maxLevel, progress, ptsToNext: maxLevel ? 0 : next.points - points };
}

function BadgePill({ badgeId, earned }) {
  const meta  = BADGES_META.find((b) => b.id === badgeId) || { label: badgeId, color: "#888", desc: "" };
  const Icon  = earned ? (meta.icon || Star) : Lock;
  return (
    <span
      title={meta.desc}
      style={{
        display: "inline-flex", alignItems: "center", gap: 4,
        padding: "3px 9px", borderRadius: 99,
        border: `1px solid ${earned ? meta.color + "44" : "var(--border)"}`,
        background: earned ? `${meta.color}14` : "var(--muted)",
        color: earned ? meta.color : "var(--muted-foreground)",
        fontSize: 11, fontWeight: 500,
        opacity: earned ? 1 : 0.55,
      }}
    >
      <Icon size={11} />
      {meta.label}
    </span>
  );
}

function StatChip({ icon: Icon, value, label, color }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-background p-3 text-center min-w-[68px]">
      <Icon size={16} color={color || "var(--muted-foreground)"} />
      <span className="text-lg font-semibold text-foreground leading-none">{value}</span>
      <span className="text-[10px] text-muted-foreground leading-tight">{label}</span>
    </div>
  );
}

export default function GamificationStats({ profile }) {
  const [showHow, setShowHow] = useState(false);

  const stats   = profile?.stats || {};
  const points  = stats.points  ?? 0;
  const badges  = stats.badges  || [];
  const streak  = stats.streak  ?? 0;
  const reviews = stats.totalReviews  ?? stats.reviewCount ?? 0;
  const helpful = stats.helpfulVotes  ?? 0;

  const ld = getLevelData(points);
  const { current, next, maxLevel, progress, ptsToNext } = ld;
  const LevelIcon = current.icon;

  const earnedBadges = BADGES_META.filter((b) => badges.includes(b.id));
  const lockedBadges = BADGES_META.filter((b) => !badges.includes(b.id)).slice(0, 5);

  return (
    <div className="space-y-5">

      {/* Level hero */}
      <div
        className="rounded-2xl p-5"
        style={{ border: `1.5px solid ${current.color}33`, background: `${current.color}08` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl"
              style={{ background: `${current.color}22`, color: current.color }}
            >
              <LevelIcon size={22} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Current level</p>
              <p className="text-xl font-semibold leading-tight" style={{ color: current.color }}>
                {current.name}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-foreground leading-none">{points.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">total points</p>
          </div>
        </div>

        {!maxLevel && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {progress}% to{" "}
                <span className="font-medium" style={{ color: next.color }}>{next.name}</span>
              </span>
              <span>{ptsToNext} pts needed</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{ width: `${progress}%`, background: current.color }}
              />
            </div>
          </div>
        )}
        {maxLevel && (
          <p className="mt-3 text-xs font-medium" style={{ color: current.color }}>
            <Sparkles size={12} className="mr-1 inline" />
            Maximum level reached — you are a legend!
          </p>
        )}
      </div>

      {/* Quick stats */}
      <div className="flex flex-wrap gap-2">
        <StatChip icon={MapPin} value={reviews} label="Reviews" color="#1D9E75" />
        <StatChip icon={TrendingUp} value={helpful} label="Helpful votes" color="#378ADD" />
        <StatChip icon={Award} value={earnedBadges.length} label="Badges" color="#7F77DD" />
        <StatChip icon={Flame} value={streak} label="Day streak" color={streak >= 7 ? "#FB2C36" : "#BA7517"} />
      </div>

      {/* Earned badges */}
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Badges earned</p>
        <div className="flex flex-wrap gap-2">
          {earnedBadges.length > 0 ? (
            earnedBadges.map((b) => <BadgePill key={b.id} badgeId={b.id} earned />)
          ) : (
            <p className="text-xs text-muted-foreground">No badges yet — start contributing to unlock them!</p>
          )}
        </div>
      </div>

      {/* Next to unlock */}
      {lockedBadges.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">Next to unlock</p>
          <div className="flex flex-wrap gap-2">
            {lockedBadges.map((b) => <BadgePill key={b.id} badgeId={b.id} earned={false} />)}
          </div>
        </div>
      )}

      {/* How to earn points */}
      <div className="overflow-hidden rounded-xl border border-border">
        <button
          onClick={() => setShowHow((v) => !v)}
          className="flex w-full items-center gap-2 bg-muted px-4 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/80"
        >
          <Target size={14} className="text-muted-foreground" />
          How to earn points
          <ChevronUp
            size={13}
            className="ml-auto text-muted-foreground transition-transform duration-200"
            style={{ transform: showHow ? "rotate(0deg)" : "rotate(180deg)" }}
          />
        </button>
        {showHow && (
          <div className="divide-y divide-border">
            {POINT_ACTIONS.map((a) => (
              <div key={a.action} className="flex items-center justify-between px-4 py-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-2">
                  <CheckCircle size={14} color="#1D9E75" />
                  {a.label}
                </span>
                <span className="font-semibold" style={{ color: "#1D9E75" }}>+{a.points} pts</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
