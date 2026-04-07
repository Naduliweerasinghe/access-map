import api from "@/services/api";

export const getCommunityFeed = () => api.get("/community");
export const toggleCommunityLike = (postId) => api.post(`/community/${postId}/like`);
export const addCommunityComment = (postId, content) =>
  api.post(`/community/${postId}/comments`, { content });
export const addCommunityReply = (postId, commentId, content) =>
  api.post(`/community/${postId}/comments/${commentId}/replies`, { content });
export const voteCommunityPoll = (postId, optionIndex) =>
  api.post(`/community/${postId}/poll/vote`, { optionIndex });
export const createCommunityPost = (data) => api.post("/community", data);

export default {
  getCommunityFeed,
  toggleCommunityLike,
  addCommunityComment,
  addCommunityReply,
  createCommunityPost,
};
