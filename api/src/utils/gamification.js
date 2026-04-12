'use strict';

/**
 * Improved gamification utility for Access Map
 */

const User = require('../models/User');

const LEVELS = [
  { points: 0,    name: 'Newcomer',             icon: 'MapPin'   },
  { points: 100,  name: 'Explorer',             icon: 'Zap'      },
  { points: 300,  name: 'Contributor',          icon: 'Star'     },
  { points: 600,  name: 'Advocate',             icon: 'Shield'   },
  { points: 1000, name: 'Champion',             icon: 'Crown'    },
  { points: 2000, name: 'Accessibility Hero',   icon: 'Trophy'   },
  { points: 5000, name: 'Accessibility Legend', icon: 'Sparkles' },
];

const BADGES = {
  first_review:    { label: 'First Step',       desc: 'Submit your first review',              points: 25  },
  five_reviews:    { label: 'On the Move',       desc: 'Submit 5 reviews',                      points: 50  },
  twenty_reviews:  { label: 'Trail Blazer',      desc: 'Submit 20 reviews',                     points: 100 },
  first_photo:     { label: 'Snapshot',          desc: 'Add your first photo',                  points: 30  },
  helpful_vote:    { label: 'Helpful',           desc: 'Receive 10 helpful votes',              points: 40  },
  community_post:  { label: 'Community Voice',   desc: 'Post in the community',                 points: 20  },
  streak_7:        { label: 'Week Warrior',      desc: 'Contribute 7 days in a row',            points: 75  },
  streak_30:       { label: 'Monthly Devotee',   desc: 'Contribute 30 days in a row',           points: 200 },
  diverse_needs:   { label: 'Inclusive Eye',     desc: 'Review for all 4 accessibility needs',  points: 80  },
  top_10:          { label: 'Top 10',            desc: 'Reach the leaderboard top 10',          points: 150 },
};

const POINT_ACTIONS = {
  review:               10,
  photo:                5,
  helpful_vote:         3,
  community_post:       5,
  daily_login:          2,
  first_review_place:   20,
};

const getLevelFromPoints = (points = 0) => {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (points >= level.points) current = level;
    else break;
  }
  return current.name;
};

const getLevelProgress = (points = 0) => {
  const idx = LEVELS.reduce((best, lvl, i) => (points >= lvl.points ? i : best), 0);
  const current  = LEVELS[idx];
  const next     = LEVELS[idx + 1] ?? current;
  const maxLevel = idx === LEVELS.length - 1;

  const progress = maxLevel
    ? 100
    : Math.min(100, Math.max(0,
        Math.round((points - current.points) / (next.points - current.points) * 100)
      ));

  return {
    currentLevel:     current.name,
    currentLevelIcon: current.icon,
    nextLevel:        next.name,
    currentPoints:    points,
    nextLevelPoints:  next.points,
    percentComplete:  progress,
    maxLevel,
    pointsToNextLevel: maxLevel ? 0 : next.points - points,
  };
};

const withGamification = (user) => {
  const points = user?.stats?.points || 0;
  const badges = Array.isArray(user?.stats?.badges) ? user.stats.badges : [];
  const levelData = getLevelProgress(points);

  return {
    ...user,
    stats: {
      ...user.stats,
      points,
      badges,
      streak:           user.stats?.streak ?? 0,
      level:            levelData.currentLevel,
      nextLevel:        levelData.nextLevel,
      nextLevelPoints:  levelData.nextLevelPoints,
      progress:         levelData.percentComplete,
      pointsToNextLevel:levelData.pointsToNextLevel,
      maxLevel:         levelData.maxLevel,
    },
  };
};

const updateStreak = async (userId) => {
  if (!userId) return 0;
  const user = await User.findById(userId).select('stats');
  if (!user) return 0;

  const now      = new Date();
  const lastDate = user.stats?.lastActivityDate ? new Date(user.stats.lastActivityDate) : null;
  let streak     = user.stats?.streak ?? 0;

  if (lastDate) {
    const diffDays = Math.floor((now - lastDate) / 86_400_000);
    if (diffDays === 1)    streak += 1;
    else if (diffDays > 1) streak  = 1;
  } else {
    streak = 1;
  }

  await User.findByIdAndUpdate(userId, {
    'stats.streak':           streak,
    'stats.lastActivityDate': now,
  });

  return streak;
};

const ACTION_COUNTER_FIELDS = {
  review: 'reviewCount',
  photo: 'photoCount',
  helpful_vote: 'helpfulVotes',
  community_post: 'communityPosts',
};

const isSameUTCDate = (a, b) => {
  if (!a || !b) return false;
  const da = new Date(a);
  const db = new Date(b);
  return da.getUTCFullYear() === db.getUTCFullYear()
      && da.getUTCMonth() === db.getUTCMonth()
      && da.getUTCDate() === db.getUTCDate();
};

const awardDailyLogin = async (userId) => {
  if (!userId) return null;
  const user = await User.findById(userId).select('stats.lastActivityDate');
  if (!user) return null;

  const now = new Date();
  const lastDate = user.stats?.lastActivityDate ? new Date(user.stats.lastActivityDate) : null;
  if (isSameUTCDate(lastDate, now)) {
    return 0;
  }

  await updateStreak(userId);
  await User.findByIdAndUpdate(userId, { $inc: { 'stats.points': POINT_ACTIONS.daily_login } });
  await awardMilestoneBadges(userId);
  return POINT_ACTIONS.daily_login;
};

const STREAK_ACTIONS = new Set(['review', 'photo', 'community_post', 'first_review_place', 'daily_login']);

const awardPoints = async (userId, action) => {
  if (!userId || !POINT_ACTIONS[action]) return null;
  if (action === 'daily_login') return awardDailyLogin(userId);

  const pts = POINT_ACTIONS[action];
  const update = { $inc: { 'stats.points': pts } };

  const counterField = ACTION_COUNTER_FIELDS[action];
  if (counterField) {
    update.$inc[`stats.${counterField}`] = 1;
  }

  await User.findByIdAndUpdate(userId, update);
  if (STREAK_ACTIONS.has(action)) {
    await updateStreak(userId);
  }
  await awardMilestoneBadges(userId);
  await updateLeaderboardBadges();

  return pts;
};

const awardBadge = async (userId, badgeId) => {
  if (!userId || !badgeId || !BADGES[badgeId]) return null;

  const user = await User.findById(userId).select('stats.badges');
  const alreadyHad = (user?.stats?.badges || []).includes(badgeId);

  await User.findByIdAndUpdate(userId, {
    $addToSet: { 'stats.badges': badgeId },
  });

  if (!alreadyHad) {
    await User.findByIdAndUpdate(userId, {
      $inc: { 'stats.points': BADGES[badgeId].points || 0 },
    });

    // Send badge earned notification
    try {
      const notificationService = require('../services/notification.service');
      await notificationService.createNotification(
        userId,
        'badge_earned',
        'Badge Earned!',
        `You earned the "${BADGES[badgeId].label}" badge! 🏆`,
        { badgeId }
      );
    } catch (err) {
      console.error('Failed to send badge notification:', err.message);
    }
  }
};

const awardMilestoneBadges = async (userId) => {
  if (!userId) return;
  const user = await User.findById(userId).select('stats');
  if (!user) return;

  const {
    badges = [],
    streak = 0,
    reviewCount = 0,
    photoCount = 0,
    helpfulVotes = 0,
    communityPosts = 0,
    diverseNeedsReviewed = 0,
  } = user.stats || {};

  const toAdd = [];

  if (reviewCount >= 1  && !badges.includes('first_review'))   toAdd.push('first_review');
  if (reviewCount >= 5  && !badges.includes('five_reviews'))   toAdd.push('five_reviews');
  if (reviewCount >= 20 && !badges.includes('twenty_reviews')) toAdd.push('twenty_reviews');
  if (photoCount  >= 1  && !badges.includes('first_photo'))    toAdd.push('first_photo');
  if (helpfulVotes >= 10 && !badges.includes('helpful_vote'))  toAdd.push('helpful_vote');
  if (communityPosts >= 1 && !badges.includes('community_post')) toAdd.push('community_post');
  if (streak >= 7  && !badges.includes('streak_7'))            toAdd.push('streak_7');
  if (streak >= 30 && !badges.includes('streak_30'))           toAdd.push('streak_30');
  if (diverseNeedsReviewed >= 4 && !badges.includes('diverse_needs')) toAdd.push('diverse_needs');

  if (toAdd.length === 0) return;

  const bonusPoints = toAdd.reduce((sum, b) => sum + (BADGES[b]?.points || 0), 0);

  await User.findByIdAndUpdate(userId, {
    $addToSet: { 'stats.badges': { $each: toAdd } },
    $inc:      { 'stats.points': bonusPoints },
  });

  // Send badge earned notifications for each newly earned milestone badge
  try {
    const notificationService = require('../services/notification.service');
    await Promise.all(
      toAdd.map((badgeId) =>
        notificationService.createNotification(
          userId,
          'badge_earned',
          'Badge Earned!',
          `You earned the "${BADGES[badgeId].label}" badge! 🏆`,
          { userId }
        )
      )
    );
  } catch (err) {
    console.error('Failed to send milestone badge notifications:', err.message);
  }
};

const updateLeaderboardBadges = async () => {
  const top10 = await User.find()
    .sort({ 'stats.points': -1 })
    .limit(10)
    .select('_id stats.badges');

  const newTop10 = top10
    .filter((user) => !(user.stats?.badges || []).includes('top_10'))
    .map((user) => user._id);

  if (newTop10.length === 0) return;

  await User.updateMany(
    { _id: { $in: newTop10 } },
    {
      $addToSet: { 'stats.badges': 'top_10' },
      $inc:      { 'stats.points': BADGES.top_10.points || 0 },
    }
  );
};

module.exports = {
  LEVELS,
  BADGES,
  POINT_ACTIONS,
  getLevelFromPoints,
  getLevelProgress,
  withGamification,
  awardBadge,
  awardPoints,
  awardMilestoneBadges,
  updateStreak,
  updateLeaderboardBadges,
};
