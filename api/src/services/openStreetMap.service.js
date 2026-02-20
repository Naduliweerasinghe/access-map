const axios = require('axios');

/**
 * OpenStreetMap Nominatim API Service
 * Free geocoding and reverse geocoding
 * No API key required!
 */

class OpenStreetMapService {
    constructor() {
        this.baseURL = 'https://nominatim.openstreetmap.org';
        this.userAgent = 'AccessMap/1.0';  // Required by OSM
    }

    /**
     * Search for a location by name
     * @param {string} query - Location name (e.g., "SLIIT Malabe Sri Lanka")
     * @returns {Promise<Array>} Array of matching locations
     */
    async searchLocation(query) {
        try {
            const response = await axios.get(`${this.baseURL}/search`, {
                params: {
                    q: query,
                    format: 'json',
                    addressdetails: 1,
                    limit: 5
                },
                headers: {
                    'User-Agent': this.userAgent
                }
            });

            return response.data.map(result => ({
                osmId: result.osm_id,
                osmType: result.osm_type,
                name: result.display_name,
                latitude: parseFloat(result.lat),
                longitude: parseFloat(result.lon),
                address: {
                    street: result.address?.road || result.address?.street,
                    city: result.address?.city || result.address?.town || result.address?.village,
                    district: result.address?.state_district,
                    province: result.address?.state,
                    postalCode: result.address?.postcode,
                    country: result.address?.country
                },
                type: result.type,
                category: result.class
            }));
        } catch (error) {
            throw new Error(`OSM search failed: ${error.message}`);
        }
    }

    /**
     * Reverse geocode - get location details from coordinates
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {Promise<Object>} Location details
     */
    async reverseGeocode(lat, lon) {
        try {
            const response = await axios.get(`${this.baseURL}/reverse`, {
                params: {
                    lat: lat,
                    lon: lon,
                    format: 'json',
                    addressdetails: 1
                },
                headers: {
                    'User-Agent': this.userAgent
                }
            });

            const result = response.data;

            return {
                osmId: result.osm_id,
                name: result.display_name,
                address: {
                    street: result.address?.road || result.address?.street,
                    city: result.address?.city || result.address?.town,
                    district: result.address?.state_district,
                    province: result.address?.state,
                    postalCode: result.address?.postcode,
                    country: result.address?.country
                }
            };
        } catch (error) {
            throw new Error(`Reverse geocoding failed: ${error.message}`);
        }
    }

    /**
     * Get details of a specific OSM place
     * @param {string} osmId - OpenStreetMap ID
     * @param {string} osmType - OSM type (node, way, relation)
     * @returns {Promise<Object>} Detailed place information
     */
    async getPlaceDetails(osmId, osmType = 'way') {
        try {
            const response = await axios.get(`${this.baseURL}/details`, {
                params: {
                    osmtype: osmType.charAt(0).toUpperCase(),  // N, W, or R
                    osmid: osmId,
                    format: 'json',
                    addressdetails: 1
                },
                headers: {
                    'User-Agent': this.userAgent
                }
            });

            return response.data;
        } catch (error) {
            throw new Error(`Failed to get place details: ${error.message}`);
        }
    }

    /**
     * Search for places near coordinates
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {number} radius - Search radius in meters (max 50000)
     * @param {string} category - Optional category filter
     * @returns {Promise<Array>} Array of nearby places
     */
    async searchNearby(lat, lon, radius = 1000, category = null) {
        try {
            // Build query for nearby search
            let query = `[out:json][timeout:25];
        (
          node(around:${radius},${lat},${lon})`;

            if (category) {
                query += `["amenity"="${category}"]`;
            }

            query += `;
        );
        out body;`;

            const response = await axios.post(
                'https://overpass-api.de/api/interpreter',
                query,
                {
                    headers: {
                        'Content-Type': 'text/plain',
                        'User-Agent': this.userAgent
                    }
                }
            );

            return response.data.elements.map(element => ({
                osmId: element.id,
                name: element.tags?.name || 'Unknown',
                latitude: element.lat,
                longitude: element.lon,
                category: element.tags?.amenity || element.tags?.building,
                tags: element.tags
            }));
        } catch (error) {
            throw new Error(`Nearby search failed: ${error.message}`);
        }
    }
}

module.exports = new OpenStreetMapService();
