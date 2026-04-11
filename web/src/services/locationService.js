import api from "@services/api";

/**
 * Search locations by name or category, or fetch all
 * @param {Object} params - Query params: q (search), all (boolean), limit (number)
 * @returns {Promise<{count: number, data: Array}>}
 */
export const fetchLocations = (params = {}) => api.get("/locations", { params });

/**
 * Get location details by MongoDB ID or OSM ID
 * @param {string} id - Either a MongoDB ObjectId or OSM ID
 * @returns {Promise<Object>}
 */
export const getLocationByOsmId = (id) => api.get(`/locations/${id}`);

export default {
  fetchLocations,
  getLocationByOsmId,
};
