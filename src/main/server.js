const { Server } = require('socket.io');
const http = require('http');

const MAX_MESSAGE_LENGTH = 2000;
const MAX_USERNAME_LENGTH = 32;
const APP_ORIGIN = 'file://'; // the app's own page is loaded from disk

class ChatServer {
  constructor(port = 3000) {
    this.port = port;
    this.users = new Map(); // Store connected users
    this.httpServer = null;
    this.io = null;
  }

  start() {
    // Create HTTP server
    this.httpServer = http.createServer();
    
    // Attach Socket.IO to the HTTP server
    this.io = new Server(this.httpServer, {
      cors: {
        origin: APP_ORIGIN,
        methods: ['GET', 'POST']
      },
      // Refuse browser pages from other sites. Electron's file:// page sends
      // Origin "file://" (WebSocket) or none (polling); Node clients send none.
      allowRequest: (req, callback) => {
        const origin = req.headers.origin;
        callback(null, !origin || origin === APP_ORIGIN);
      }
    });

    // Listen for connections
    this.io.on('connection', (socket) => {
      console.log('🔌 New user connected:', socket.id);

      // Handle user joining with username
      socket.on('user-join', (name) => {
        // Never trust what clients send: force a short, non-empty string
        const username = String(name ?? '').trim().slice(0, MAX_USERNAME_LENGTH) || 'Anonymous';
        this.users.set(socket.id, username);
        console.log(`👤 ${username} joined (${socket.id})`);
        
        // Notify everyone a user joined
        this.io.emit('user-joined', {
          username,
          userId: socket.id,
          totalUsers: this.users.size,
          users: Array.from(this.users.values())
        });
      });

      // Handle incoming messages
      socket.on('send-message', (message) => {
        // Ignore anything that isn't a non-empty text message, and cap its length
        if (typeof message?.text !== 'string') return;
        const text = message.text.trim().slice(0, MAX_MESSAGE_LENGTH);
        if (text === '') return;

        const username = this.users.get(socket.id) || 'Anonymous';
        console.log(`💬 ${username}: ${text}`);

        // Broadcast to ALL users (including sender)
        this.io.emit('new-message', {
          id: Date.now(),
          username,
          text,
          timestamp: new Date().toISOString()
        });
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        const username = this.users.get(socket.id);
        if (!this.users.delete(socket.id)) return; // never joined, nothing to announce
        console.log(`👋 ${username} disconnected`);
        
        // Notify everyone a user left
        this.io.emit('user-left', {
          username,
          totalUsers: this.users.size,
          users: Array.from(this.users.values())
        });
      });
    });

    // Start the server. Resolves with the real port (useful when port is 0),
    // rejects with a clear message instead of crashing if the port is taken.
    return new Promise((resolve, reject) => {
      this.httpServer.once('error', (error) => {
        if (error.code === 'EADDRINUSE') {
          reject(new Error(`Port ${this.port} is already in use. Is another chat server running?`));
        } else {
          reject(error);
        }
      });

      this.httpServer.listen(this.port, () => {
        this.port = this.httpServer.address().port;
        console.log(`🚀 Chat server running on port ${this.port}`);
        resolve(this.port);
      });
    });
  }

  stop() {
    if (this.httpServer) {
      this.io.close(); // disconnects every client, then closes the HTTP server
      console.log('🛑 Chat server stopped');
    }
  }
}

module.exports = ChatServer;