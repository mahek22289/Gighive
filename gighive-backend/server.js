const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const connectDB = require('./config/db.js');
const Message = require('./models/message.js');

// Cloud-agnostic media uploader setup
const { setUploader } = require('./services/mediaUploader');
const cloudinaryUploader = require('./services/storageService');
setUploader(cloudinaryUploader);

// Load env vars
dotenv.config();

// Create Express app and HTTP server
const app = express();
const server = http.createServer(app);
const connectedUsers = new Map();

// Parse JSON and urlencoded bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Enable CORS
app.use(cors({
  origin: "http://localhost:3000",
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
}));

// Socket.IO CORS
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

// Attach io to app
app.set('io', io);

// Validate socket handshake
io.use((socket, next) => {
  const { userId } = socket.handshake.auth;
  if (!userId) {
    console.warn("⚠️ No userId provided — using socket.id as fallback:", socket.id);
    socket.userId = socket.id;
  } else {
    socket.userId = userId;
  }
  socket.join(socket.userId);
  next();
});

// Socket.IO events
io.on('connection', (socket) => {
  console.log(`✅ User connected: ${socket.id} (userId: ${socket.userId})`);

  socket.on('register_user', (userId) => {
    if (!userId) return;

    socket.userId = userId;
    connectedUsers.set(String(userId), socket.id);
    socket.join(String(userId));

    // Broadcast to all other connected sockets that this user is online
    socket.broadcast.emit('user_online', { userId: String(userId) });
    console.log(`🟢 User online: ${userId}`);
  });

  socket.on('send_message', async (data) => {
    console.log('📩 Message received:', data);

    const { senderId, receiverId, content } = data || {};
    if (!senderId || !receiverId || !content?.trim()) return;

    try {
      const savedMessage = await Message.create({
        senderId,
        receiverId,
        content,
      });

      // Emit ONLY to the receiver — sender already appended optimistically
      const receiverSocketId = connectedUsers.get(String(receiverId));
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('receive_message', savedMessage);
        console.log(`📤 Delivered to receiver: ${receiverId}`);
      } else {
        console.log(`⚠️ Receiver ${receiverId} not online`);
      }
    } catch (err) {
      console.error('❌ Error saving socket message:', err);
    }
  });

  socket.on('disconnect', () => {
    if (socket.userId && connectedUsers.get(String(socket.userId)) === socket.id) {
      connectedUsers.delete(String(socket.userId));
      // Broadcast to all that this user went offline
      socket.broadcast.emit('user_offline', { userId: String(socket.userId) });
      console.log(`🔴 User offline: ${socket.userId}`);
    }
    console.log('❌ User disconnected:', socket.id);
  });
});

// API Routes
app.use('/api/gigs', require('./routes/gig.js'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/profile', require('./routes/profile.js'));
app.use('/api/user', require('./routes/user.js'));
app.use('/api/messages', require('./routes/message.js'));
app.use('/api/conversations', require('./routes/conversation.js'));
app.use('/api/reels', require('./routes/reel.js'));

// Start server
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => console.log(`🚀 Server started on port ${PORT}`));

// Connect to MongoDB
connectDB()
  .then(() => console.log('✅ MongoDB connected'))
  .catch((err) => console.error('❌ MongoDB connection failed:', err));