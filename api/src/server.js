const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const dotenv = require('dotenv');
const errorHandler = require('./middleware/errorHandler');
const { connectDB } = require('./config/db');

const authRoutes = require('./routes/auth.routes');
const accessibilityRoutes = require('./routes/accessibility.routes');
const reviewRoutes = require('./routes/review.routes');
const locationRoutes = require('./routes/location.routes');

const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json());
app.use(cookieParser());
app.use(cors());

// Swagger Documentation Route
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: "AccessMap API Documentation"
}));

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/accessibility', accessibilityRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/locations', locationRoutes);

// community feature routes
const communityRoutes = require('./routes/community.routes');
app.use('/api/v1/community', communityRoutes);

// Health check
app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, message: 'Server is running', data: { status: 'OK', timestamp: new Date().toLocaleString() } });
});

// Configuration route (exposes non‑sensitive client IDs etc.)
app.get('/api/v1/config', (req, res) => {
  res.json({
    googleClientId: process.env.OAUTH_GOOGLE_CLIENT_ID || ''
  });
});

// Centralized error handler
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`📄 API Documentation available at http://localhost:${PORT}/docs`);
    });
  } catch (error) {
    console.error('Startup Error:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app };
