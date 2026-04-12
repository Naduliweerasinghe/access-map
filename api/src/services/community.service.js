const axios = require('axios');
const CommunityPost = require('../models/CommunityPost');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { uploadFile, downloadFile } = require('../config/gridfs');
const gamification = require('../utils/gamification');
const notificationService = require('./notification.service');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_API_URL = process.env.GEMINI_API_URL;

function extractJsonText(text) {
  if (!text || typeof text !== 'string') return null;
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch (error) {
    return null;
  }
}

function buildAnalysisPrompt({ title, description, postType, linkUrl, bodyText, pollQuestion, pollOptions }) {
  const lines = [
    'You are an accessibility community moderator. Evaluate whether this proposed post is suitable for a disability and accessibility focused community.',
    'Suitable posts should share accessibility experiences, accessible public places, disability support, inclusive facilities, or disability community updates.',
    'Unsuitable posts are unrelated gossip, general promotions, personal chatter, or non-disability information.',
    'Respond only with valid JSON containing the fields: isSuitable (true or false), reason, category.',
    'Do not include any extra explanation outside the JSON object.',
    '',
    `Title: ${title || 'N/A'}`,
    `Post Type: ${postType || 'Text'}`,
    `Description: ${description || 'N/A'}`,
  ]; 

  if (linkUrl) {
    lines.push(`Link URL: ${linkUrl}`);
  }

  if (bodyText) {
    lines.push(`Body Text: ${bodyText}`);
  }

  if (pollQuestion) {
    lines.push(`Poll Question: ${pollQuestion}`);
  }

  if (Array.isArray(pollOptions) && pollOptions.length > 0) {
    lines.push(`Poll Options: ${pollOptions.join(', ')}`);
  }

  return lines.join('\n');
}

async function callGeminiAnalysis(prompt) {
  if (!GEMINI_API_KEY) {
    throw new AppError('Gemini API key is not configured.', 500);
  }

  const payload = {
    prompt: {
      text: prompt
    },
    temperature: 0.0,
    maxOutputTokens: 256
  };

  const response = await axios.post(`${GEMINI_API_URL}?key=${encodeURIComponent(GEMINI_API_KEY)}`, payload, {
    headers: {
      'Content-Type': 'application/json'
    }
  });

  return response.data?.candidates?.[0]?.output || response.data?.candidates?.[0]?.content || '';
}

function fallbackAnalysis(content) {
  const accessibleKeywords = /accessibil|wheelchair|ramps|braille|deaf|blind|disabil|inclusive|support|accessible|translator|audio description|parking|restroom|public transport|accessible seating/i;
  const isSuitable = accessibleKeywords.test(content);
  return {
    isSuitable,
    reason: isSuitable
      ? 'The post appears to focus on accessibility or disability community information.'
      : 'The post does not appear to focus on disability or accessibility information and may not be suitable for this community.',
    category: isSuitable ? 'accessibility' : 'unrelated'
  };
}

async function analyzeCommunityPost({ title, description, postType, linkUrl, bodyText, pollQuestion, pollOptions }) {
  const prompt = buildAnalysisPrompt({ title, description, postType, linkUrl, bodyText, pollQuestion, pollOptions });

  let output;
  try {
    output = await callGeminiAnalysis(prompt);
  } catch (error) {
    output = null;
  }

  const parsed = extractJsonText(output);
  if (parsed && typeof parsed.isSuitable !== 'undefined') {
    return {
      isSuitable: Boolean(parsed.isSuitable),
      reason: parsed.reason || (parsed.isSuitable ? 'Post content is acceptable.' : 'Post content appears unsuitable.'),
      category: parsed.category || (parsed.isSuitable ? 'accessibility' : 'unrelated'),
      raw: output
    };
  }

  return fallbackAnalysis(`${title || ''} ${description || ''} ${bodyText || ''} ${linkUrl || ''} ${pollQuestion || ''} ${Array.isArray(pollOptions) ? pollOptions.join(' ') : ''}`);
}

// business logic for community posts

async function createPost(userId, { title, description, place, images = [], postType, pollQuestion, pollOptions, linkUrl, bodyText }, files = []) {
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

  const analysisResult = await analyzeCommunityPost({
    title: data.title,
    description: data.description,
    postType: data.postType,
    linkUrl: linkUrl || '',
    bodyText: bodyText || '',
    pollQuestion: data.poll?.question || '',
    pollOptions: data.poll?.options?.map((option) => option.label) || []
  });

  if (!analysisResult.isSuitable) {
    throw new AppError(
      analysisResult.reason || 'Post content is not suitable for the accessibility community.',
      400
    );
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
  if (userId) {
    await gamification.awardPoints(userId, 'community_post');
  }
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

  if (post.postType === 'Poll') {
    if (updates.pollQuestion !== undefined) {
      post.poll = post.poll || {};
      post.poll.question = updates.pollQuestion.trim();
    }

    if (updates.pollOptions !== undefined) {
      let options = updates.pollOptions;
      if (typeof options === 'string') {
        try {
          options = JSON.parse(options);
        } catch {
          options = [];
        }
      }

      const validOptions = Array.isArray(options)
        ? options.map((option) => (typeof option === 'string' ? option.trim() : '')).filter(Boolean)
        : [];

      const previousVotes = (post.poll?.options || []).reduce((acc, option) => {
        acc[option.label] = option.votes || 0;
        return acc;
      }, {});

      if (validOptions.length >= 2) {
        post.poll = {
          question: post.poll?.question || '',
          options: validOptions.map((label) => ({
            label,
            votes: previousVotes[label] || 0,
            voters: [],
          })),
        };
      }
    }
  }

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

    // Notify post author about the like
    try {
      if (post.author) {
        const liker = await User.findById(userId).select('firstName lastName').lean();
        const actorName = liker ? `${liker.firstName} ${liker.lastName}`.trim() : 'Someone';
        await notificationService.createNotification(
          post.author,
          'post_liked',
          'Post Liked',
          `${actorName} liked your post "${post.title}"`,
          { userId, actorName, postId: post._id }
        );
      }
    } catch (err) {
      console.error('Failed to send like notification:', err.message);
    }
  }

  await post.save();
  return { likesCount: post.likes.length, liked: !existing };
}

async function addComment(userId, id, content) {
  const post = await CommunityPost.findById(id);
  if (!post) throw new AppError('Post not found', 404);

  post.comments.push({ user: userId, content });
  await post.save();

  // Notify post author about the comment
  try {
    if (post.author) {
      const commenter = await User.findById(userId).select('firstName lastName').lean();
      const actorName = commenter ? `${commenter.firstName} ${commenter.lastName}`.trim() : 'Someone';
      await notificationService.createNotification(
        post.author,
        'comment_received',
        'New Comment',
        `${actorName} commented on your post "${post.title}"`,
        { userId, actorName, postId: post._id }
      );
    }
  } catch (err) {
    console.error('Failed to send comment notification:', err.message);
  }

  return post.comments;
}

async function replyToComment(userId, id, commentId, content) {
  const post = await CommunityPost.findById(id);
  if (!post) throw new AppError('Post not found', 404);

  const comment = post.comments.id(commentId);
  if (!comment) throw new AppError('Comment not found', 404);

  comment.replies.push({ user: userId, content });
  await post.save();

  // Notify comment author about the reply
  try {
    if (comment.user) {
      const replier = await User.findById(userId).select('firstName lastName').lean();
      const actorName = replier ? `${replier.firstName} ${replier.lastName}`.trim() : 'Someone';
      await notificationService.createNotification(
        comment.user,
        'reply_received',
        'New Reply',
        `${actorName} replied to your comment`,
        { userId, actorName, postId: post._id }
      );
    }
  } catch (err) {
    console.error('Failed to send reply notification:', err.message);
  }

  return comment.replies;
}

module.exports = {
  createPost,
  analyzeCommunityPost,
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
