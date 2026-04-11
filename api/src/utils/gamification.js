const mongoose = require('mongoose');
const User = require('../models/User');

/**
 * Gamification Utility
 * Handles points, levels, and badges with built-in ObjectId validation
 * to prevent CastErrors in services and tests.
 */

const LEVELS = [
  { name: 'Novice', minPoints: 0, icon: 'Seedling' },
  { name: 'Contributor', minPoints: 100, icon: 'Pencil' },
  { name: 'Accessibility Advocate', minPoints: 250, icon: 'ShieldHighlight' },
  { name: 'Campus Guide', minPoints: 500, icon: 'Map' },
  { name: 'Access Expert', minPoints: 1000, icon: 'Star' },
  { name: 'Universal Guardian', minPoints: 2500, icon: 'Crown' }
];

const BADGE_THRESHOLDS = [
  { points: 100, badge: 'centurion' },
  { points: 500, badge: 'trailblazer' },
  { points: 1000, badge: 'visionary' },
];

/**
 * Calculates current level and progress based on points.
 */
const getLevelStatus = (points = 0) => {
  let currentLevel = LEVELS[0];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (points >= LEVELS[i].minPoints) {
      currentLevel = LEVELS[i];
      break;
    }
  }

  const currentIndex = LEVELS.findIndex(l => l.name === currentLevel.name);
  const nextLevel = LEVELS[currentIndex + 1] || null;
  
  let progress = 100;
  let nextLevelPoints = points;
  
  if (nextLevel) {
    const range = nextLevel.minPoints - currentLevel.minPoints;
    const currentProgress = points - currentLevel.minPoints;
    progress = Math.min(Math.floor((currentProgress / range) * 100), 100);
    nextLevelPoints = nextLevel.minPoints;
  }

  return {
    level: currentLevel.name,
    icon: currentLevel.icon,
    progress,
    nextLevel: nextLevel ? nextLevel.name : 'Max Level',
    nextLevelPoints
  };
};

/**
 * Higher-order helper for enriching user objects with gamification stats.
 * Used by user.service.js to provide consistent data to the frontend.
 */
const withGamification = (user) => {
  if (!user) return null;
  const points = user.stats?.points || 0;
  const levelData = getLevelStatus(points);

  return {
    ...user,
    stats: {
      ...user.stats,
      points,
      badges: Array.isArray(user.stats?.badges) ? user.stats.badges : [],
      ...levelData
    },
  };
};

/**
 * Award points to a user.
 */
const awardPoints = async (userId, amount) => {
  if (!userId || !amount) return null;
  
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    console.log(`[Gamification] Skipping awardPoints for invalid ID: ${userId}`);
    return null;
  }

  return await User.findByIdAndUpdate(userId, {
    $inc: { 'stats.points': amount }
  }, { new: true });
};

/**
 * Award a badge to a user.
 */
const awardBadge = async (userId, badge) => {
  if (!userId || !badge) return null;

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    console.log(`[Gamification] Skipping awardBadge for invalid ID: ${userId}`);
    return null;
  }

  return await User.findByIdAndUpdate(userId, {
    $addToSet: { 'stats.badges': badge }
  }, { new: true });
};

/**
 * Check and award milestone badges based on points.
 */
const awardMilestoneBadges = async (userId) => {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) return null;

  const user = await User.findById(userId);
  if (!user) return null;

  const points = user.stats?.points || 0;
  const badgesToAdd = [];

  BADGE_THRESHOLDS.forEach(threshold => {
    if (points >= threshold.points) {
      badgesToAdd.push(threshold.badge);
    }
  });

  if (badgesToAdd.length === 0) return null;

  return await User.findByIdAndUpdate(userId, {
    $addToSet: { 'stats.badges': { $each: badgesToAdd } }
  }, { new: true });
};

module.exports = {
  LEVELS,
  getLevelStatus,
  withGamification,
  awardPoints,
  awardBadge,
  awardMilestoneBadges
};
