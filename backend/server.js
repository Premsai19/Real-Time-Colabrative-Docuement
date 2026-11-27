require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/collab-docs';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

// In-memory store fallback if MongoDB is not available
const inMemoryDocs = new Map();
let isMongoConnected = false;

// Room presence map: documentId -> Map(socketId -> { id, username, color })
const roomUsers = new Map();

// Document Schema
const DocumentSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  title: { type: String, default: 'Untitled Document' },
  content: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now }
});

const Document = mongoose.model('Document', DocumentSchema);

// MongoDB connection attempt with fallback
async function connectDatabase() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 2500
    });
    isMongoConnected = true;
    console.log('✅ Connected to MongoDB at', MONGODB_URI);
  } catch (err) {
    isMongoConnected = false;
    console.warn('⚠️  MongoDB connection failed. Running in-memory storage fallback.');
    console.warn('   (Documents will persist in memory while the server runs)');
  }
}

connectDatabase();

mongoose.connection.on('disconnected', () => {
  if (isMongoConnected) {
    console.warn('⚠️  MongoDB disconnected. Falling back to in-memory store.');
    isMongoConnected = false;
  }
});

// Middleware
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

// API Routes
app.get('/', (req, res) => {
  res.json({
    name: 'Real-Time Collaborative Document API',
    status: 'online',
    storage: isMongoConnected ? 'MongoDB' : 'In-Memory (Fallback)',
    activeDocuments: roomUsers.size
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    storage: isMongoConnected ? 'mongodb' : 'in-memory',
    activeRooms: roomUsers.size,
    uptime: process.uptime()
  });
});

app.get('/api/documents/:id', async (req, res) => {
  try {
    const doc = await findOrCreateDocument(req.params.id);
    res.json(doc);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch document' });
  }
});

// Helper: Document Operations (MongoDB or In-Memory)
async function findOrCreateDocument(id, initialTitle = 'Untitled Document') {
  if (!id) return null;

  if (isMongoConnected) {
    try {
      let doc = await Document.findById(id);
      if (!doc) {
        doc = await Document.create({ _id: id, title: initialTitle, content: '' });
      }
      return {
        _id: doc._id,
        title: doc.title || initialTitle,
        content: doc.content || '',
        updatedAt: doc.updatedAt
      };
    } catch (err) {
      console.error('MongoDB read error, using in-memory store:', err.message);
    }
  }

  // Fallback to in-memory
  if (!inMemoryDocs.has(id)) {
    inMemoryDocs.set(id, {
      _id: id,
      title: initialTitle,
      content: '',
      updatedAt: new Date()
    });
  }
  return inMemoryDocs.get(id);
}

async function saveDocumentData(id, title, content) {
  if (!id) return null;
  const update = {
    updatedAt: new Date()
  };
  if (typeof title === 'string') update.title = title;
  if (typeof content === 'string') update.content = content;

  if (isMongoConnected) {
    try {
      const doc = await Document.findByIdAndUpdate(id, update, { new: true, upsert: true });
      return doc;
    } catch (err) {
      console.error('MongoDB save error, falling back to in-memory:', err.message);
    }
  }

  const existing = inMemoryDocs.get(id) || { _id: id, title: 'Untitled Document', content: '' };
  const updated = {
    ...existing,
    ...update
  };
  inMemoryDocs.set(id, updated);
  return updated;
}

// Socket.io Setup
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const USER_COLORS = [
  '#4f46e5', '#2563eb', '#0284c7', '#0d9488',
  '#16a34a', '#ca8a04', '#ea580c', '#e11d48', '#9333ea'
];

io.on('connection', socket => {
  let currentDocumentId = null;
  let currentUser = null;

  // Modern join event
  socket.on('join-document', async ({ documentId, username }) => {
    if (!documentId) return;

    currentDocumentId = documentId;
    const color = USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
    currentUser = {
      socketId: socket.id,
      username: username || `User-${socket.id.slice(0, 4)}`,
      color
    };

    socket.join(documentId);

    // Track active user in room
    if (!roomUsers.has(documentId)) {
      roomUsers.set(documentId, new Map());
    }
    roomUsers.get(documentId).set(socket.id, currentUser);

    // Fetch document and send to joining client
    const document = await findOrCreateDocument(documentId);
    socket.emit('load-document', {
      id: document._id,
      title: document.title,
      content: document.content,
      updatedAt: document.updatedAt
    });

    // Broadcast updated collaborators list to room
    const collaborators = Array.from(roomUsers.get(documentId).values());
    io.to(documentId).emit('collaborators-update', collaborators);

    // Broadcast user joined
    socket.to(documentId).emit('user-notification', {
      type: 'join',
      username: currentUser.username,
      message: `${currentUser.username} joined the document`
    });
  });

  // Legacy get-document compatibility
  socket.on('get-document', async documentId => {
    if (!documentId) return;
    currentDocumentId = documentId;
    socket.join(documentId);
    const document = await findOrCreateDocument(documentId);
    socket.emit('load-document', document.content);
  });

  // Real-time content changes
  socket.on('send-changes', payload => {
    if (!currentDocumentId) return;
    // Support both raw string or { delta, content, sender } payload
    socket.broadcast.to(currentDocumentId).emit('receive-changes', payload);
  });

  // Title changes
  socket.on('update-title', async ({ documentId, title }) => {
    const docId = documentId || currentDocumentId;
    if (!docId || typeof title !== 'string') return;
    await saveDocumentData(docId, title, undefined);
    socket.broadcast.to(docId).emit('receive-title', title);
  });

  // Document saving
  socket.on('save-document', async payload => {
    let docId = currentDocumentId;
    let content = '';
    let title = undefined;

    if (typeof payload === 'string') {
      content = payload;
    } else if (payload && typeof payload === 'object') {
      docId = payload.documentId || currentDocumentId;
      content = payload.content;
      title = payload.title;
    }

    if (!docId) return;
    const saved = await saveDocumentData(docId, title, content);
    socket.emit('document-saved', {
      timestamp: new Date().toLocaleTimeString(),
      success: true
    });
  });

  // User presence / cursor broadcast
  socket.on('cursor-move', data => {
    if (!currentDocumentId) return;
    socket.broadcast.to(currentDocumentId).emit('user-cursor', {
      ...data,
      user: currentUser
    });
  });

  // Disconnection cleanup
  socket.on('disconnect', () => {
    if (currentDocumentId && roomUsers.has(currentDocumentId)) {
      const room = roomUsers.get(currentDocumentId);
      room.delete(socket.id);

      const remainingUsers = Array.from(room.values());
      io.to(currentDocumentId).emit('collaborators-update', remainingUsers);

      if (currentUser) {
        socket.to(currentDocumentId).emit('user-notification', {
          type: 'leave',
          username: currentUser.username,
          message: `${currentUser.username} left the document`
        });
      }

      if (room.size === 0) {
        roomUsers.delete(currentDocumentId);
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`✅ Collaborative Document Server running on http://localhost:${PORT}`);
  console.log(`📡 Socket.io ready for real-time collaboration`);
});
