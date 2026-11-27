# 📝 Real-Time Collaborative Document Editor

A modern, full-stack real-time collaborative rich-text document editor built with **React**, **TipTap (ProseMirror)**, **Node.js**, **Express**, **Socket.IO**, and **MongoDB** (with automatic zero-config in-memory fallback).

![Node.js](https://img.shields.io/badge/Node.js-18+-68a063?style=flat-square&logo=node.js)
![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react)
![Vite](https://img.shields.io/badge/Vite-5-646cff?style=flat-square&logo=vite)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?style=flat-square&logo=socket.io)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat-square&logo=mongodb)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

---

## ✨ Features

- **⚡ Real-Time Multi-User Collaboration**: Edit documents simultaneously with peers; all changes sync in milliseconds over WebSockets.
- **🎨 Rich-Text Formatting Toolbar**: 
  - Bold, Italic, Underline, Strikethrough, Inline Code
  - Headings (H1, H2, H3) & Paragraphs
  - Bullet Lists, Numbered Lists, and Blockquotes
  - Horizontal rules, Clear Formatting, Undo, and Redo
- **👥 Live Collaborator Presence**: See who is currently active in the room with colored avatar indicators and live count.
- **🏷️ Real-Time Synchronized Title**: Rename the document with instantaneous real-time sync across all connected sessions.
- **💾 Dual Storage Engine with Auto-Fallback**:
  - Connects to **MongoDB** when available for persistent storage.
  - Automatically falls back to an **In-Memory Store** when MongoDB is not running, so the app runs out-of-the-box anywhere without database configuration!
- **🔗 1-Click Room Sharing**: Click "Share" to copy the room's direct collaboration URL with visual feedback.
- **📥 Multi-Format Export**: Export and download your documents as **Plain Text (.txt)**, styled **HTML (.html)**, or **Markdown (.md)**.
- **💾 Auto-Save & Connection Status**: Visual status badge showing `Saved`, `Saving...`, or `Offline`.

---

## 🏗️ Project Architecture

```
Real-Time-Colabrative-Docuement/
├── backend/
│   ├── server.js            # Express server, Socket.IO handlers & MongoDB/Memory store
│   ├── package.json         # Backend dependencies (express, socket.io, mongoose, cors, dotenv)
│   └── .env.example         # Backend environment variables
│
├── frontend/
│   ├── index.html           # HTML5 entry point
│   ├── vite.config.js       # Vite configuration with React plugin
│   ├── package.json         # Frontend dependencies (react, tiptap, lucide-react, socket.io-client)
│   ├── .env.example         # Frontend environment variables
│   └── src/
│       ├── main.jsx         # App mounting
│       ├── App.jsx          # Routing & UUID room redirect
│       ├── EditorPage.jsx   # Document editor page with Socket.io hooks & auto-save
│       ├── index.css        # Clean, modern stylesheet
│       └── components/
│           ├── Header.jsx         # Document title, status badge, export & share
│           ├── Toolbar.jsx        # TipTap rich-text formatting toolbar
│           └── Collaborators.jsx  # Active user avatar stack & presence counter
│
├── package.json             # Root orchestrator scripts
├── .gitignore               # Ignored files (node_modules, dist, .env)
└── README.md                # Comprehensive documentation
```

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18.0.0 or later)
- [npm](https://www.npmjs.com/) (v8.0.0 or later)
- *(Optional)* [MongoDB](https://www.mongodb.com/) (If MongoDB is not installed, the app automatically runs in In-Memory fallback mode).

---

### 2. Setup & Installation

Clone the repository and install all dependencies:

```bash
# Clone the repository
git clone https://github.com/Premsai19/Real-Time-Colabrative-Docuement.git
cd Real-Time-Colabrative-Docuement

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install

# Return to root
cd ..
```

*(Alternatively, run `npm install` in both `backend` and `frontend` folders)*.

---

### 3. Environment Configuration

#### Backend (`backend/.env`):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/collab-docs
CLIENT_ORIGIN=http://localhost:5173
```

#### Frontend (`frontend/.env`):
```env
VITE_BACKEND_URL=http://localhost:5000
```

---

### 4. Running the Application

Open two terminal tabs:

**Terminal 1 (Backend):**
```bash
cd backend
npm run dev
# Starts server on http://localhost:5000
```

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev
# Starts Vite client on http://localhost:5173
```

Now open [http://localhost:5173](http://localhost:5173) in your browser! It will automatically generate a unique document room URL (e.g., `http://localhost:5173/doc/7f3a8820-...`).

> 💡 **Tip:** Open the same URL in an incognito window or another browser to experience instant real-time collaborative editing!

---

## 📡 Socket.IO Collaboration Events

| Event Name | Direction | Payload | Description |
|---|---|---|---|
| `join-document` | Client ➔ Server | `{ documentId, username }` | Joins a document room and announces presence |
| `load-document` | Server ➔ Client | `{ id, title, content, updatedAt }` | Delivers saved document data to new collaborator |
| `send-changes` | Client ➔ Server | HTML Content string | Emits real-time typing changes to room peers |
| `receive-changes` | Server ➔ Client | HTML Content string | Receives and merges changes without cursor interruption |
| `update-title` | Client ➔ Server | `{ documentId, title }` | Updates and broadcasts document title |
| `receive-title` | Server ➔ Client | Title string | Receives updated document title |
| `save-document` | Client ➔ Server | `{ documentId, title, content }` | Persists document to MongoDB or in-memory store |
| `collaborators-update` | Server ➔ Client | Array of `{ socketId, username, color }` | Live list of users currently in the document room |
| `user-notification` | Server ➔ Client | `{ type, username, message }` | Real-time toast notification when peers join or leave |

---

## 🛠️ Tech Stack Details

- **Frontend:**
  - **React 18**: Component-based reactive UI.
  - **Vite 5**: Fast development server and optimized bundler.
  - **TipTap / ProseMirror**: Robust, extensible headless rich-text framework.
  - **Lucide React**: Clean, lightweight icon suite.
  - **Socket.io Client**: Real-time bidirectional WebSocket communication.
- **Backend:**
  - **Node.js & Express**: High-performance HTTP server & REST endpoints.
  - **Socket.IO**: WebSocket connection management and room broadcasting.
  - **Mongoose & MongoDB**: Persistent document storage schema.
  - **In-Memory Store**: Zero-dependency fallback cache when database is unavailable.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
