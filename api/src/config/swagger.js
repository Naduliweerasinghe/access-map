const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();
const PORT = process.env.PORT || 10000;

const swaggerDefinition = {
    openapi: '3.0.0',
    info: {
        title: 'AccessMap API',
        version: '1.0.0',
        description: 'API documentation for the AccessMap system. A crowdsourced platform for rating and discovering accessibility features of public spaces. All endpoints belong to a versioned API structure (/api/v1/...) and rely on JWT for secured routes.',
    },
    tags: [
        { name: 'Accessibility', description: 'Create and manage accessibility profiles for locations' },
        { name: 'Business', description: 'Business ownership claims and dashboard management' },
        { name: 'Admin', description: 'Admin-only endpoints for reviewing and managing business claims' },
    ],
    servers: [
        {
            url: `http://localhost:${PORT}`,
            description: 'Development Server',
        }
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Provide your JWT as the bearer token to access protected routes. Format: `Bearer <token>`',
            },
        },
        schemas: {
            User: {
                type: 'object',
                properties: {
                    id: { type: 'string', example: '60d0fe4f5311236168a109ca' },
                    email: { type: 'string', example: 'user@example.com' },
                    name: { type: 'string', example: 'John Doe' },
                    role: { type: 'string', example: 'user' },
                    createdAt: { type: 'string', format: 'date-time', example: '2023-11-01T10:00:00.000Z' },
                },
            },
            AccessibilityProfile: {
                type: 'object',
                properties: {
                    locationName: { type: 'string', example: 'Caravan Fresh' },
                    osmId: { type: 'string', example: '5521990423' },
                    osmType: { type: 'string', example: 'node' },
                    category: { type: 'string', example: 'restaurant' },
                    coordinates: {
                        type: 'object',
                        properties: {
                            latitude: { type: 'number', example: 6.8883972 },
                            longitude: { type: 'number', example: 79.8875671 }
                        }
                    },
                    address: {
                        type: 'object',
                        properties: {
                            street: { type: 'string', example: 'Nawala Road' },
                            city: { type: 'string', example: 'Nawala' },
                            district: { type: 'string', example: 'Colombo District' },
                            province: { type: 'string', example: 'Western Province' },
                            postalCode: { type: 'string', example: '10107' },
                            country: { type: 'string', example: 'Sri Lanka' }
                        }
                    }
                }
            },
            SuccessResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Operation completed successfully' },
                    data: { type: 'object' },
                },
            },
            ErrorResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    message: { type: 'string', example: 'Operation failed' },
                    error: { type: 'string', example: 'Detailed error description here.' },
                },
            },
            AuthResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Authentication successful' },
                    data: {
                        type: 'object',
                        properties: {
                            token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6Ik...' },
                            user: { $ref: '#/components/schemas/User' },
                        },
                    },
                },
            },
            CommunityPost: {
                type: 'object',
                properties: {
                    id: { type: 'string', example: '60d0fe4f5311236168a109cd' },
                    author: { $ref: '#/components/schemas/User' },
                    title: { type: 'string', example: 'Accessible Cafe Experience' },
                    description: { type: 'string', example: 'I visited a cafe with ramps and...' },
                    place: { type: 'string', example: '60d0fe4f5311236168a109cb' },
                    images: { type: 'array', items: { type: 'string', example: 'https://...' } },
                    likes: { type: 'array', items: { type: 'string' }, description: 'Array of user IDs who liked the post' },
                    comments: { type: 'array', items: { $ref: '#/components/schemas/Comment' } },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' }
                }
            },
            Comment: {
                type: 'object',
                properties: {
                    id: { type: 'string', example: '60d0fe4f5311236168a109ce' },
                    user: { $ref: '#/components/schemas/User' },
                    content: { type: 'string', example: 'Thanks for sharing!' },
                    replies: { type: 'array', items: { $ref: '#/components/schemas/Reply' } },
                    createdAt: { type: 'string', format: 'date-time' }
                }
            },
            Reply: {
                type: 'object',
                properties: {
                    id: { type: 'string', example: '60d0fe4f5311236168a109cf' },
                    user: { $ref: '#/components/schemas/User' },
                    content: { type: 'string', example: 'Glad to hear that!' },
                    createdAt: { type: 'string', format: 'date-time' }
                }
            },
        },
    },
};

const options = {
    swaggerDefinition,
    apis: ['./src/routes/*.js', './src/models/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
