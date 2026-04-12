const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Notification must have a recipient'],
    index: true
  },
  type: {
    type: String,
    required: true,
    enum: [
      'review_received',
      'review_helpful',
      'badge_earned',
      'comment_received',
      'reply_received',
      'post_liked',
      'claim_submitted',
      'claim_approved',
      'claim_rejected',
      'verification_update',
      'profile_created'
    ]
  },
  title: {
    type: String,
    required: [true, 'Notification must have a title'],
    trim: true,
    maxLength: 200
  },
  message: {
    type: String,
    required: [true, 'Notification must have a message'],
    trim: true,
    maxLength: 500
  },
  data: {
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AccessibilityProfile'
    },
    reviewId: mongoose.Schema.Types.ObjectId,
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityPost'
    },
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessClaim'
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    actorName: String,
    locationName: String
  },
  isRead: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Compound indexes for fast querying
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
