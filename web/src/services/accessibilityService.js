import api from "@services/api";

/**
 * Search OpenStreetMap for locations and check local DB for existing profiles
 * @param {string} q - Search query (min 3 chars)
 * @param {string} country - Country to refine search (default: Sri Lanka)
 * @returns {Promise<{count: number, results: Array}>}
 */
export const searchOSM = (q, country = "Sri Lanka") => 
  api.get("/accessibility/search-osm", { params: { q, country } });

/**
 * Get accessibility profile details by ID
 * @param {string} id - Accessibility profile MongoDB ID
 * @returns {Promise<Object>}
 */
export const getAccessibilityProfile = (id) => 
  api.get(`/accessibility/${id}`);

/**
 * Create new accessibility profile
 * Requires authentication (Bearer token)
 * @param {Object} payload - Profile data with location, accessibility details, contact, etc.
 * @returns {Promise<Object>}
 */
export const createAccessibilityProfile = (payload) => 
  api.post("/accessibility", payload);

/**
 * Submit a business ownership claim for an accessibility profile
 * @param {string} profileId - Accessibility profile MongoDB ID
 * @param {Object} payload - Claim payload with role, documents, and additional info
 * @returns {Promise<Object>}
 */
export const claimBusiness = (profileId, payload) =>
  api.post(`/accessibility/${profileId}/claim`, payload);

/**
 * Get the authenticated user's submitted business claims
 * @returns {Promise<Object>}
 */
export const getMyClaims = () =>
  api.get("/accessibility/business/claims");

/**
 * Get pending claims for admin review
 * @returns {Promise<Object>}
 */
export const getPendingClaims = () =>
  api.get("/accessibility/admin/claims/pending");

/**
 * Review a business claim as admin
 * @param {string} claimId - BusinessClaim MongoDB ID
 * @param {Object} payload - Review decision and notes
 * @returns {Promise<Object>}
 */
export const reviewClaim = (claimId, payload) =>
  api.post(`/accessibility/admin/claims/${claimId}/review`, payload);

/**
 * Submit a community verification for an accessibility profile
 * Requires authentication (Bearer token)
 * @param {string} id - Accessibility profile MongoDB ID
 * @returns {Promise<Object>}
 */
export const verifyAccessibilityProfile = (id) =>
  api.post(`/accessibility/${id}/verify`);

/**
 * Get verification status for an accessibility profile
 * @param {string} id - Accessibility profile MongoDB ID
 * @returns {Promise<Object>}
 */
export const getAccessibilityVerificationStatus = (id) =>
  api.get(`/accessibility/${id}/verification`);

/**
 * Get businesses claimed by the authenticated user
 * @returns {Promise<Object>}
 */
export const getMyBusinesses = () =>
  api.get("/accessibility/business/mine");

/**
 * Get all accessibility profiles for admin review
 * @param {Object} params - Pagination and filter params
 * @returns {Promise<Object>}
 */
export const getAdminProfiles = (params = {}) =>
  api.get("/accessibility/admin/places", { params });

/**
 * Get reviews for a specific location profile
 * @param {string} locationId - Accessibility profile or OSM ID
 * @returns {Promise<Object>}
 */
export const getLocationReviews = (locationId) =>
  api.get(`/reviews/location/${locationId}`);

export default {
  searchOSM,
  getAccessibilityProfile,
  createAccessibilityProfile,
  claimBusiness,
  getMyClaims,
  getPendingClaims,
  reviewClaim,
  verifyAccessibilityProfile,
  getAccessibilityVerificationStatus,
  getMyBusinesses,
  getAdminProfiles,
  getLocationReviews,
};
