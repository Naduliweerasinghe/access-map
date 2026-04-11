import api from "@services/api";

/**
 * Search locations by name or category, or fetch all
 * @param {Object} params - Query params: q (search), all (boolean), limit (number)
 */
export const getAllLocations = (params = {}) => api.get("/locations", { params });
export const fetchLocations = getAllLocations;

/**
 * Find nearby accessible places based on coordinates
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @param {number} radius - Search radius in meters
 */
export const getNearbyLocations = (lat, lng, radius = 5000) => 
  api.get("/locations/nearby", { params: { lat, lng, radius } });

/**
 * Get location details by MongoDB ID or OSM ID
 * @param {string} id - Either a MongoDB ObjectId or OSM ID
 */
export const getLocationById = (id) => api.get(`/locations/${id}`);

/**
 * Browse locations by category
 * @param {string} category 
 */
export const getLocationsByCategory = (category) => api.get(`/locations/category/${category}`);

/**
 * Quick add a location with minimal info
 * @param {Object} locationData 
 */
export const quickAddLocation = (locationData) => api.post("/locations/quick-add", locationData);

/**
 * Upload a photo for a specific location
 * @param {string} id - Location ID
 * @param {File} photoFile 
 */
export const uploadLocationPhoto = (id, photoFile) => {
  const formData = new FormData();
  formData.append('photo', photoFile);
  return api.post(`/locations/${id}/photos`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

/**
 * Search external OpenStreetMap data for locations not yet in our system
 * @param {string} query 
 */
export const searchOSM = (query) => api.get("/locations/search/osm", { params: { q: query } });

export default {
  getAllLocations,
  fetchLocations,
  getNearbyLocations,
  getLocationById,
  getLocationsByCategory,
  quickAddLocation,
  uploadLocationPhoto,
  searchOSM,
};
