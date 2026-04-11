import api from "@services/api";

export const getUserById = (id) => api.get(`/users/${id}`);
export const getCurrentUser = () => api.get('/users/me');
export const getLeaderboard = (limit = 10) => api.get(`/users/leaderboard?limit=${limit}`);
export const updateProfile = (data) => api.patch('/users/me', data);
export const uploadAvatar = (file) => {
  const formData = new FormData();
  formData.append('avatar', file);
  return api.post('/users/me/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};
export const deleteAvatar = () => api.delete('/users/me/avatar');

export default {
  getUserById,
  updateProfile,
  uploadAvatar,
  deleteAvatar,
};
