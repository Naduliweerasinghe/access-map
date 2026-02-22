const mongoose = require('mongoose');

// Replies are nested one level deeper than comments.
const replySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: [true, 'Reply content is required'],
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const commentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: [true, 'Comment content is required'],
    trim: true
  },
  replies: [replySchema],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const communityPostSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      // author may be undefined for anonymous posts
    },
    title: {
      type: String,
      required: [true, 'Post title is required'],
      trim: true,
      maxLength: 255
    },
    description: {
      type: String,
      required: [true, 'Post description is required'],
      trim: true
    },
    // optional reference to a place/profile if desired
    place: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AccessibilityProfile'
    },
    images: [String],

    // likes stored as an array of user ids to prevent duplicate likes
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],

    comments: [commentSchema]
  },
  {
    timestamps: true // createdAt + updatedAt
  }
);

module.exports = mongoose.model('CommunityPost', communityPostSchema);
