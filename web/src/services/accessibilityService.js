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

export default {
  searchOSM,
  getAccessibilityProfile,
  createAccessibilityProfile,
  verifyAccessibilityProfile,
  getAccessibilityVerificationStatus,
};
