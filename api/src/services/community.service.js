const CommunityPost = require('../models/CommunityPost');
const AppError = require('../utils/AppError');

// business logic for community posts

async function createPost(userId, { title, description, place, images }) {
  // if userId is undefined, allow anonymous post
  const data = {
    title,
    description,
    place,
    images: images || [],
    likes: [],
    comments: []
  };
  if (userId) {
    data.author = userId;
  }

  const post = await CommunityPost.create(data);
  return post;
}

async function getFeed() {
  const posts = await CommunityPost.find({ isDeleted: false })
    .sort({ createdAt: -1 })
    .populate('author', 'firstName lastName profile.profilePicture')
    .lean();
  return posts;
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
  getFeed,
  getMyPosts,
  getPostById,
  updatePost,
  deletePost,
  toggleLike,
  addComment,
  replyToComment,
};
