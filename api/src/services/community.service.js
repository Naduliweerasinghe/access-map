const CommunityPost = require('../models/CommunityPost');
const AppError = require('../utils/AppError');
const { uploadFile, downloadFile } = require('../config/gridfs');

// business logic for community posts

async function createPost(userId, { title, description, place, images = [], postType, pollQuestion, pollOptions }, files = []) {
  // if userId is undefined, allow anonymous post
  const data = {
    title,
    description,
    place,
    postType: postType || 'Text',
    images: Array.isArray(images) ? images : images ? [images] : [],
    likes: [],
    comments: []
  };

  if (postType === 'Poll' && pollQuestion) {
    let parsedOptions = [];
    if (Array.isArray(pollOptions)) {
      parsedOptions = pollOptions;
    } else if (typeof pollOptions === 'string') {
      try {
        parsedOptions = JSON.parse(pollOptions);
      } catch {
        parsedOptions = [];
      }
    }

    const validOptions = parsedOptions
      .map((option) => (typeof option === 'string' ? option.trim() : ''))
      .filter(Boolean);

    if (validOptions.length >= 2) {
      data.poll = {
        question: pollQuestion.trim(),
        options: validOptions.map((option) => ({ label: option, votes: 0, voters: [] }))
      };
    }
  }

  if (userId) {
    data.author = userId;
  }

  if (files && files.length > 0) {
    const baseUrl = process.env.API_URL ? process.env.API_URL.replace(/\/$/, '') : '';
    const uploadedMedia = await Promise.all(
      files.map(async (file) => {
        const filename = `community-${Date.now()}-${file.originalname}`;
        const result = await uploadFile(filename, file.buffer, {
          mimeType: file.mimetype,
          uploadedBy: userId ? userId.toString() : 'anonymous',
          type: 'community_media'
        });

        const route = `/community/media/${result.fileId}`;
        return {
          url: baseUrl ? `${baseUrl}${route}` : `/api/v1${route}`,
          mimeType: file.mimetype,
          filename: file.originalname,
          fileId: result.fileId
        };
      })
    );

    data.images = [...data.images, ...uploadedMedia];
  }

  const post = await CommunityPost.create(data);
  return post;
}

async function votePoll(userId, id, optionIndex) {
  if (!userId) {
    throw new AppError('Authentication is required to vote in polls', 401);
  }

  const post = await CommunityPost.findById(id);
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  if (!post.poll || !Array.isArray(post.poll.options) || post.poll.options.length === 0) {
    throw new AppError('This post is not a poll', 400);
  }

  const option = post.poll.options[optionIndex];
  if (!option) {
    throw new AppError('Invalid poll option', 400);
  }

  const stringUserId = userId.toString();
  const currentOptionIndex = post.poll.options.findIndex((opt) =>
    opt.voters?.some((voter) => voter?.toString() === stringUserId)
  );

  if (currentOptionIndex !== -1 && currentOptionIndex !== optionIndex) {
    const previousOption = post.poll.options[currentOptionIndex];
    previousOption.voters = previousOption.voters.filter((voter) => voter.toString() !== stringUserId);
    previousOption.votes = previousOption.voters.length;
  }

  if (!option.voters?.some((voter) => voter?.toString() === stringUserId)) {
    option.voters = option.voters || [];
    option.voters.push(userId);
  }

  option.votes = option.voters.length;

  await post.save();
  return post;
}

async function getFeed() {
  const posts = await CommunityPost.find({ isDeleted: false })
    .sort({ createdAt: -1 })
    .populate('author', 'firstName lastName profile.profilePicture')
    .populate('comments.user', 'firstName lastName profile.profilePicture')
    .populate('comments.replies.user', 'firstName lastName profile.profilePicture')
    .lean();
  return posts;
}

async function getMedia(fileId) {
  const fileObj = await downloadFile(fileId);
  if (!fileObj) {
    throw new AppError('Media not found', 404);
  }
  return fileObj;
}

async function getMyPosts(userId) {
  const posts = await CommunityPost.find({ author: userId, isDeleted: false }).sort({ createdAt: -1 });
  return posts;
}

async function getPostById(id) {
  const post = await CommunityPost.findById(id)
    .populate('author', 'firstName lastName profile.profilePicture')
    .populate('comments.user', 'firstName lastName profile.profilePicture')
    .populate('comments.replies.user', 'firstName lastName profile.profilePicture');

  if (!post) {
    throw new AppError('Post not found', 404);
  }
  return post;
}

async function updatePost(user, id, updates) {
  const post = await CommunityPost.findById(id);
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  if (post.author.toString() !== user._id.toString() && user.role !== 'admin') {
    throw new AppError('Not authorized to update this post', 403);
  }

  const allowedFields = ['title', 'description', 'place', 'images'];
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) post[field] = updates[field];
  });

  await post.save();
  return post;
}

async function deletePost(user, id) {
  const post = await CommunityPost.findById(id);
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  if (post.author.toString() !== user._id.toString() && user.role !== 'admin') {
    throw new AppError('Not authorized to delete this post', 403);
  }

  await post.softDelete();
  return;
}

async function toggleLike(userId, id) {
  const post = await CommunityPost.findById(id);
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  const uid = userId.toString();
  const existing = post.likes.find((u) => u.toString() === uid);
  if (existing) {
    post.likes = post.likes.filter((u) => u.toString() !== uid);
  } else {
    post.likes.push(userId);
  }

  await post.save();
  return { likesCount: post.likes.length, liked: !existing };
}

async function addComment(userId, id, content) {
  const post = await CommunityPost.findById(id);
  if (!post) throw new AppError('Post not found', 404);

  post.comments.push({ user: userId, content });
  await post.save();
  return post.comments;
}

async function replyToComment(userId, id, commentId, content) {
  const post = await CommunityPost.findById(id);
  if (!post) throw new AppError('Post not found', 404);

  const comment = post.comments.id(commentId);
  if (!comment) throw new AppError('Comment not found', 404);

  comment.replies.push({ user: userId, content });
  await post.save();
  return comment.replies;
}

module.exports = {
  createPost,
  votePoll,
  getFeed,
  getMyPosts,
  getPostById,
  updatePost,
  deletePost,
  toggleLike,
  addComment,
  replyToComment,
  getMedia,
};
