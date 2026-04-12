const { Server } = require('socket.io');
const { verifyAccessToken } = require('./token');

let io = null;
// Map<userId, Set<socketId>> — supports multiple tabs/devices per user
const userSockets = new Map();

/**
 * Initialize Socket.IO server and attach to the HTTP server.
 * JWT authentication is enforced on every connection handshake.
 * @param {import('http').Server} httpServer
 */
const initializeWebSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true
    },
    // Reduce payload size overhead
    serveClient: false,
    // Ping every 25s, timeout after 60s of silence
    pingInterval: 25000,
    pingTimeout: 60000
  });

  // ── Authentication middleware ──────────────────────────
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyAccessToken(token);
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  // ── Connection lifecycle ──────────────────────────────
  io.on('connection', (socket) => {
    const userId = socket.userId;

    // Register this socket for the user
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socket.id);

    console.log(`🔌 WS connected: user=${userId}  socket=${socket.id}  (${userSockets.get(userId).size} tabs)`);

    socket.on('disconnect', (reason) => {
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          userSockets.delete(userId);
        }
      }
      console.log(`🔌 WS disconnected: user=${userId}  reason=${reason}`);
    });
  });

  console.log('⚡ WebSocket server initialized');
  return io;
};

/**
 * Get the Socket.IO server instance.
 * @returns {Server|null}
 */
const getIO = () => io;

/**
 * Emit an event to all connected sockets belonging to a specific user.
 * Silently does nothing if the user has no active connections.
 * @param {string} userId - MongoDB user ID
 * @param {string} event - Event name
 * @param {object} data - Payload to emit
 */
const emitToUser = (userId, event, data) => {
  const sockets = userSockets.get(userId.toString());
  if (!sockets || sockets.size === 0) return;

  sockets.forEach((socketId) => {
    io.to(socketId).emit(event, data);
  });
};

/**
 * Emit an event to ALL connected sockets (broadcast).
 * Useful for system-wide announcements.
 * @param {string} event - Event name
 * @param {object} data - Payload to emit
 */
const emitToAll = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

module.exports = {
  initializeWebSocket,
  getIO,
  emitToUser,
  emitToAll
};
