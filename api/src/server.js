const express = require('express');
const http = require('http');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const dotenv = require('dotenv');
const errorHandler = require('./middleware/errorHandler');
const { connectDB } = require('./config/db');
const routes = require('./routes');
const { initializeWebSocket } = require('./config/websocket');

const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');

dotenv.config();

const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 10000;

app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));

// Swagger Documentation Route
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: "AccessMap API Documentation"
}));

// Routes
app.use('/api/v1', routes);

// Health check
app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, message: 'Server is running', data: { status: 'OK', timestamp: new Date().toLocaleString() } });
});

// Centralized error handler
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();

    // Initialize WebSocket server (Socket.IO)
    initializeWebSocket(httpServer);

    httpServer.listen(PORT, () => {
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

module.exports = { app, httpServer };
