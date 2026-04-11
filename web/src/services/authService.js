import api from "@services/api";

export const loginUser = (data) => api.post("/auth/login", data);
export const registerUser = (data) => api.post("/auth/register", data);
export const logoutUser = () => api.post("/auth/logout");
export const googleLoginUser = (idToken) => api.post("/auth/google-login", { idToken });
export const githubLoginUser = (data) => api.post("/auth/github-login", data);
export const refreshTokenReq = () => api.post("/auth/refresh-token");
export const forgotPassword = (email) => api.post("/auth/forgot-password", { email });
export const resetPassword = (data) => api.post("/auth/reset-password", data);
export const changePassword = (data) => api.post("/auth/change-password", data);
export const verify2FA = (data) => api.post("/auth/2fa/verify", data);
export const verifyEmail = (token) => api.get(`/auth/verify-email?token=${encodeURIComponent(token)}`);
export const enable2FA = () => api.post("/auth/2fa/enable");
export const disable2FA = (password) => api.post("/auth/2fa/disable", { password });

export default {
  loginUser,
  registerUser,
  logoutUser,
  googleLoginUser,
  githubLoginUser,
  refreshTokenReq,
  forgotPassword,
  resetPassword,
  changePassword,
  verify2FA,
  verifyEmail,
  enable2FA,
  disable2FA,
};
