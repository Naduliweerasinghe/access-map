import api from "@services/api";

/**
 * Add a new review for a location
 * @param {Object} reviewData 
 */
export const addReview = (reviewData) => api.post("/reviews", reviewData);

/**
 * Fetch all reviews for a specific location
 * @param {string} locationId 
 */
export const getReviewsByLocation = (locationId) => api.get(`/reviews/location/${locationId}`);

/**
 * Update a user's review
 * @param {string} reviewId 
 * @param {Object} reviewData 
 */
export const updateReview = (reviewId, reviewData) => api.put(`/reviews/${reviewId}`, reviewData);

/**
 * Delete a user's review
 * @param {string} reviewId 
 */
export const deleteReview = (reviewId) => api.delete(`/reviews/${reviewId}`);

/**
 * Mark a review as helpful (Toggle)
 * @param {string} reviewId 
 */
export const toggleHelpful = (reviewId) => api.patch(`/reviews/${reviewId}/helpful`);

/**
 * Fetch all recent reviews (Global Feed)
 */
export const getAllReviews = () => api.get('/reviews');

/**
 * Upload a photo for a specific review
 * @param {string} reviewId 
 * @param {FormData} photoData 
 */
export const uploadReviewPhoto = (reviewId, photoData) => 
  api.post(`/reviews/${reviewId}/photos`, photoData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });

/**
 * Report a review for inaccurate/inappropriate content
 * @param {string} reviewId 
 * @param {string} reason 
 */
export const reportReview = (reviewId, reason) => api.post(`/reviews/${reviewId}/report`, { reason });

export default {
  addReview,
  getReviewsByLocation,
  getAllReviews,
  updateReview,
  deleteReview,
  toggleHelpful,
  reportReview,
  uploadReviewPhoto,
};
