import api from "@/services/api";

export const getCommunityFeed = () => api.get("/community");
export const getMyCommunityPosts = () => api.get("/community/mine");
export const updateCommunityPost = (postId, updates) => api.put(`/community/${postId}`, updates);
export const deleteCommunityPost = (postId) => api.delete(`/community/${postId}`);
export const toggleCommunityLike = (postId) => api.post(`/community/${postId}/like`);
export const addCommunityComment = (postId, content) =>
  api.post(`/community/${postId}/comments`, { content });
export const addCommunityReply = (postId, commentId, content) =>
  api.post(`/community/${postId}/comments/${commentId}/replies`, { content });
export const voteCommunityPoll = (postId, optionIndex) =>
  api.post(`/community/${postId}/poll/vote`, { optionIndex });
export const analyzeCommunityPost = (data) => api.post('/community/validate', data);
export const createCommunityPost = (data) => api.post("/community", data);

export default {
  getCommunityFeed,
  getMyCommunityPosts,
  updateCommunityPost,
  deleteCommunityPost,
  toggleCommunityLike,
  addCommunityComment,
  addCommunityReply,
  voteCommunityPoll,
  analyzeCommunityPost,
  createCommunityPost,
};
