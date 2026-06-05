'use strict';
const swaggerJsdoc = require('swagger-jsdoc');

module.exports = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AgriMind API',
      version: '2.0.0',
      description: 'AI-Powered Smart Agriculture Platform for Africa',
      contact: {
        name: 'AgriMind Support',
        email: 'support@agrimind.ai'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      { url: '/api/v1', description: 'Production' },
      { url: 'http://localhost:5000/api/v1', description: 'Development' }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            role: { type: 'string', enum: ['farmer', 'buyer', 'admin', 'extension_worker'] },
            is_verified: { type: 'boolean' },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        LoginRequest: {
          type: 'object',
          required: ['password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'james.kimani@demo.com' },
            phone: { type: 'string', example: '+254712345678' },
            password: { type: 'string', format: 'password', example: 'Demo_Password2025!' }
          }
        },
        RegisterRequest: {
          type: 'object',
          required: ['email', 'password', 'first_name', 'last_name'],
          properties: {
            email: { type: 'string', format: 'email', example: 'farmer@agrimind.ai' },
            phone: { type: 'string', example: '+254712345678' },
            password: { type: 'string', format: 'password', example: 'Password123!' },
            first_name: { type: 'string', example: 'John' },
            last_name: { type: 'string', example: 'Doe' },
            role: { type: 'string', enum: ['farmer', 'buyer'], default: 'farmer' },
            country: { type: 'string', example: 'KE' }
          }
        },
        Detection: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            crop_type: { type: 'string' },
            image_url: { type: 'string' },
            disease_name: { type: 'string' },
            confidence_score: { type: 'number' },
            treatment: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        NDVIData: {
          type: 'object',
          properties: {
            ndvi_mean: { type: 'number' },
            ndvi_min: { type: 'number' },
            ndvi_max: { type: 'number' },
            vegetation_health: { type: 'string' },
            recommendations: { type: 'array', items: { type: 'string' } }
          }
        },
        MarketPrice: {
          type: 'object',
          properties: {
            crop: { type: 'string' },
            price_kes: { type: 'number' },
            market: { type: 'string' },
            trend: { type: 'string', enum: ['up', 'down', 'stable'] }
          }
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
            timestamp: { type: 'string', format: 'date-time' }
          }
        }
      }
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Authentication', description: 'User authentication endpoints' },
      { name: 'Users', description: 'User management' },
      { name: 'Detections', description: 'AI disease detection' },
      { name: 'Marketplace', description: 'Buy and sell produce' },
      { name: 'Orders', description: 'Order management' },
      { name: 'Payments', description: 'M-Pesa and Stripe payments' },
      { name: 'Weather', description: 'Weather forecasts and alerts' },
      { name: 'IoT', description: 'IoT sensor data' },
      { name: 'Layer 1 - Observation', description: 'Satellite, Government, Market, Drone, Research data' },
      { name: 'Layer 2 - Ingestion', description: 'Data ingestion bus' },
      { name: 'Layer 10 - Feedback', description: 'Feedback loop and learning' }
    ]
  },
  apis: [
    './src/routes/*.js',
    './src/routes/layer1/*.js',
    './src/ingestion/*.js',
    './src/routes/feedback.routes.js'
  ]
});