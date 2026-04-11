const communityService = require('../services/community.service');

// Create a new community post
// This endpoint is intentionally unprotected; however if the caller includes a
// valid Bearer token we will associate the post with that user. Invalid/missing
// tokens are ignored (anonymous post).
exports.createPost = async (req, res, next) => {
  try {
    let userId;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      const token = req.headers.authorization.split(' ')[1];
      try {
        const { verifyAccessToken } = require('../config/token');
        const decoded = verifyAccessToken(token);
        const User = require('../models/User');
        const currentUser = await User.findById(decoded.id);
        if (currentUser) {
          userId = currentUser._id;
        }
      } catch (err) {
        // ignore invalid token and proceed anonymously
      }
    }

    const post = await communityService.createPost(userId, req.body, req.files);
    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: post
    });
  } catch (error) {
    next(error);
  }
};

exports.validatePost = async (req, res, next) => {
  try {
    const analysis = await communityService.analyzeCommunityPost(req.body);
    res.status(200).json({
      success: true,
      message: 'Post validation completed',
      data: analysis
    });
  } catch (error) {
    next(error);
  }
};

exports.votePoll = async (req, res, next) => {
  try {
    const post = await communityService.votePoll(req.user._id, req.params.id, parseInt(req.body.optionIndex, 10));
    res.status(200).json({
      success: true,
      message: 'Vote recorded successfully',
      data: post
    });
  } catch (error) {
    next(error);
  }
};

// Get feed - all posts sorted by newest first
exports.getFeed = async (req, res, next) => {
  try {
    const posts = await communityService.getFeed();
    res.status(200).json({
      success: true,
      message: 'Feed retrieved successfully',
      data: posts
    });
  } catch (error) {
    next(error);
  }
};

// Get posts created by the currently authenticated user
exports.getMyPosts = async (req, res, next) => {
  try {
    const posts = await communityService.getMyPosts(req.user._id);
    res.status(200).json({
      success: true,
      message: 'User posts retrieved successfully',
      data: posts
    });
  } catch (error) {
    next(error);
  }
};

// Get a single post by ID
exports.getPostById = async (req, res, next) => {
  try {
    const post = await communityService.getPostById(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Post retrieved successfully',
      data: post
    });
  } catch (error) {
    next(error);
  }
};

// Update own post
exports.updatePost = async (req, res, next) => {
  try {
    const post = await communityService.updatePost(req.user, req.params.id, req.body);
    res.status(200).json({
      success: true,
      message: 'Post updated successfully',
      data: post
    });
  } catch (error) {
    next(error);
  }
};

// Delete own post
exports.deletePost = async (req, res, next) => {
  try {
    await communityService.deletePost(req.user, req.params.id);
    res.status(200).json({
      success: true,
      message: 'Post deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Toggle like/unlike
exports.toggleLike = async (req, res, next) => {
  try {
    const result = await communityService.toggleLike(req.user._id, req.params.id);
    res.status(200).json({
      success: true,
      message: result.liked ? 'Post liked' : 'Post unliked',
      data: { likesCount: result.likesCount }
    });
  } catch (error) {
    next(error);
  }
};

// Get community media from GridFS
exports.getMedia = async (req, res, next) => {
  try {
    const fileObj = await communityService.getMedia(req.params.fileId);
    res.set('Content-Type', fileObj.mimeType);
    res.set('Cache-Control', 'public, max-age=31536000');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    fileObj.stream.pipe(res);
  } catch (error) {
    next(error);
  }
};

// Add a comment to a post
exports.addComment = async (req, res, next) => {
  try {
    const comments = await communityService.addComment(req.user._id, req.params.id, req.body.content);
    res.status(201).json({
      success: true,
      message: 'Comment added',
      data: comments
    });
  } catch (error) {
    next(error);
  }
};

// Reply to a comment
exports.replyToComment = async (req, res, next) => {
  try {
    const replies = await communityService.replyToComment(
      req.user._id,
      req.params.id,
      req.params.commentId,
      req.body.content
    );
    res.status(201).json({
      success: true,
      message: 'Reply added',
      data: replies
    });
  } catch (error) {
    next(error);
  }
};
