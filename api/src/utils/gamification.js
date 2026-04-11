'use strict';

const User = require('../models/User');

const LEVELS = [
  { points: 0, name: 'Novice' },
  { points: 100, name: 'Contributor' },
  { points: 250, name: 'Accessibility Advocate' },
  { points: 500, name: 'Accessibility Champion' },
  { points: 1000, name: 'Accessibility Hero' },
];

const BADGE_THRESHOLDS = [
  { points: 50, badge: '50 Points Club' },
  { points: 100, badge: '100 Points Club' },
  { points: 250, badge: '250 Points Club' },
  { points: 500, badge: '500 Points Club' },
  { points: 1000, badge: 'Accessibility Legend' },
];

const getLevelFromPoints = (points = 0) => {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (points >= level.points) {
      current = level;
    } else {
      break;
    }
  }
  return current.name;
};

const getLevelProgress = (points = 0) => {
  const currentIndex = LEVELS.reduce((idx, level, index) => (points >= level.points ? index : idx), 0);
  const currentLevel = LEVELS[currentIndex];
  const nextLevel = LEVELS[currentIndex + 1] ?? currentLevel;
  const progress = nextLevel.points === currentLevel.points
    ? 1
    : Math.min(1, Math.max(0, (points - currentLevel.points) / (nextLevel.points - currentLevel.points)));

  return {
    currentLevel: currentLevel.name,
    nextLevel: nextLevel.name,
    currentPoints: points,
    nextLevelPoints: nextLevel.points,
    percentComplete: Math.round(progress * 100),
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
      level: levelData.currentLevel,
      nextLevel: levelData.nextLevel,
      nextLevelPoints: levelData.nextLevelPoints,
      progress: levelData.percentComplete,
    },
  };
};

const awardBadge = async (userId, badge) => {
  if (!userId || !badge) return null;
  await User.findByIdAndUpdate(userId, {
    $addToSet: { 'stats.badges': badge },
  });
};

const awardMilestoneBadges = async (userId) => {
  if (!userId) return null;
  const user = await User.findById(userId);
  if (!user) return null;

  const points = user.stats?.points || 0;
  const badges = new Set(Array.isArray(user.stats?.badges) ? user.stats.badges : []);

  BADGE_THRESHOLDS.forEach(({ points: threshold, badge }) => {
    if (points >= threshold) badges.add(badge);
  });

  if (badges.size > (user.stats?.badges || []).length) {
    user.stats = user.stats || {};
    user.stats.badges = Array.from(badges);
    await user.save();
  }
};

module.exports = {
  LEVELS,
  BADGE_THRESHOLDS,
  getLevelFromPoints,
  getLevelProgress,
  withGamification,
  awardBadge,
  awardMilestoneBadges,
};
