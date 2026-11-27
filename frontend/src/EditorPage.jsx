import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import { io } from 'socket.io-client';
import Header from './components/Header';
import Toolbar from './components/Toolbar';

const SAVE_INTERVAL_MS = 2000;

export default function EditorPage() {
  const { id: documentId } = useParams();
  const navigate = useNavigate();

  const [title, setTitle] = useState('Untitled Document');
  const [status, setStatus] = useState('saved'); // 'saved' | 'saving' | 'offline'
  const [collaborators, setCollaborators] = useState([]);
  const [currentSocketId, setCurrentSocketId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const socketRef = useRef(null);
  const isRemoteUpdate = useRef(false);
  const titleDebounceRef = useRef(null);

  // Dynamic socket URL based on current host or environment variable
  const getSocketUrl = () => {
    if (import.meta.env.VITE_BACKEND_URL) {
      return import.meta.env.VITE_BACKEND_URL;
    }
    const host = window.location.hostname || 'localhost';
    return `http://${host}:5000`;
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Setup TipTap Editor
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        history: true,
      }),
      Underline,
      Placeholder.configure({
        placeholder: 'Start writing your document or invite others to collaborate in real-time...',
      })
    ],
    content: '',
    autofocus: 'end',
    onUpdate({ editor }) {
      if (isRemoteUpdate.current) return;
      setStatus('saving');
      const html = editor.getHTML();
      if (socketRef.current) {
        socketRef.current.emit('send-changes', html);
      }
    },
  });

  // Socket Connection and Event Handling
  useEffect(() => {
    const socket = io(getSocketUrl(), {
      transports: ['websocket', 'polling']
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setStatus('saved');
      setCurrentSocketId(socket.id);

      const username = localStorage.getItem('collab_username') || `User-${socket.id.slice(0, 4)}`;
      localStorage.setItem('collab_username', username);

      socket.emit('join-document', {
        documentId,
        username
      });
    });

    socket.on('connect_error', () => {
      setStatus('offline');
    });

    socket.on('load-document', (data) => {
      if (typeof data === 'string') {
        // Legacy backend compatibility
        if (editor) {
          isRemoteUpdate.current = true;
          editor.commands.setContent(data);
          isRemoteUpdate.current = false;
        }
      } else if (data && typeof data === 'object') {
        if (data.title) setTitle(data.title);
        if (editor && data.content !== undefined) {
          isRemoteUpdate.current = true;
          editor.commands.setContent(data.content);
          isRemoteUpdate.current = false;
        }
      }
      setStatus('saved');
    });

    socket.on('receive-changes', (incomingContent) => {
      if (!editor) return;
      const content = typeof incomingContent === 'string' ? incomingContent : incomingContent?.delta;
      if (content && editor.getHTML() !== content) {
        const { from, to } = editor.state.selection;
        isRemoteUpdate.current = true;
        editor.commands.setContent(content, false);
        isRemoteUpdate.current = false;
        try {
          editor.commands.setTextSelection({ from, to });
        } catch (e) {
          // Keep current view if selection cannot be restored
        }
      }
    });

    socket.on('receive-title', (newTitle) => {
      setTitle(newTitle);
    });

    socket.on('collaborators-update', (users) => {
      setCollaborators(users);
    });

    socket.on('user-notification', (notif) => {
      if (notif?.message) {
        showToast(notif.message);
      }
    });

    socket.on('document-saved', () => {
      setStatus('saved');
    });

    return () => {
      socket.disconnect();
    };
  }, [documentId, editor]);

  // Periodic Auto-Save
  useEffect(() => {
    if (!editor) return;

    const interval = setInterval(() => {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit('save-document', {
          documentId,
          title,
          content: editor.getHTML()
        });
      }
    }, SAVE_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [editor, documentId, title]);

  // Title change sync
  const handleTitleChange = (newTitle) => {
    setTitle(newTitle);
    setStatus('saving');

    if (titleDebounceRef.current) {
      clearTimeout(titleDebounceRef.current);
    }

    titleDebounceRef.current = setTimeout(() => {
      if (socketRef.current) {
        socketRef.current.emit('update-title', {
          documentId,
          title: newTitle
        });
      }
      setStatus('saved');
    }, 400);
  };

  // Download Handler
  const handleDownload = (format = 'txt') => {
    if (!editor) return;

    let content = '';
    let mimeType = 'text/plain';

    if (format === 'txt') {
      content = editor.getText();
      mimeType = 'text/plain';
    } else if (format === 'html') {
      content = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; max-width: 800px; margin: 40px auto; padding: 0 20px; color: #1e293b; }
    h1, h2, h3 { color: #0f172a; }
    blockquote { border-left: 4px solid #4f46e5; padding-left: 16px; margin: 16px 0; color: #475569; }
    pre { background: #0f172a; color: #f8fafc; padding: 12px 16px; border-radius: 6px; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  ${editor.getHTML()}
</body>
</html>`;
      mimeType = 'text/html';
    } else if (format === 'md') {
      // Basic HTML to Markdown conversion
      content = `# ${title}\n\n` + editor.getText();
      mimeType = 'text/markdown';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded as .${format}`);
  };

  // Create New Document
  const handleNewDocument = () => {
    navigate(`/`);
  };

  return (
    <div className="app-layout">
      <Header
        title={title}
        onTitleChange={handleTitleChange}
        status={status}
        collaborators={collaborators}
        currentSocketId={currentSocketId}
        onNewDoc={handleNewDocument}
        onDownload={handleDownload}
      />

      <main className="editor-container">
        <div className="editor-card">
          <Toolbar editor={editor} />
          <div className="editor-canvas">
            <EditorContent editor={editor} />
          </div>
        </div>
      </main>

      {toastMessage && (
        <div className="toast-notice">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
