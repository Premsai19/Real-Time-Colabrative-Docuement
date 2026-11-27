import React, { useState } from 'react';
import {
  FileText,
  Share2,
  Download,
  Plus,
  Check,
  ChevronDown
} from 'lucide-react';
import Collaborators from './Collaborators';

export default function Header({
  title,
  onTitleChange,
  status,
  collaborators,
  currentSocketId,
  onNewDoc,
  onDownload
}) {
  const [copied, setCopied] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="logo-icon" title="CollabDoc Editor">
          <FileText size={18} />
        </div>
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Untitled Document"
          className="doc-title-input"
          title="Click to rename document"
        />
        <div className="status-badge">
          <span className={`status-dot ${status}`} />
          <span>
            {status === 'saved' && 'Saved'}
            {status === 'saving' && 'Saving...'}
            {status === 'offline' && 'Offline'}
          </span>
        </div>
      </div>

      <div className="header-right">
        <Collaborators
          collaborators={collaborators}
          currentSocketId={currentSocketId}
        />

        {/* Share Button */}
        <button
          type="button"
          onClick={handleShare}
          className="btn"
          title="Copy link to collaborate"
        >
          {copied ? <Check size={14} color="#16a34a" /> : <Share2 size={14} />}
          <span>{copied ? 'Copied Link!' : 'Share'}</span>
        </button>

        {/* Download Menu */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowDownloadMenu(!showDownloadMenu)}
            className="btn"
            title="Download document"
          >
            <Download size={14} />
            <span>Export</span>
            <ChevronDown size={12} />
          </button>

          {showDownloadMenu && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '4px',
                background: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                padding: '4px',
                zIndex: 100,
                minWidth: '150px'
              }}
            >
              <button
                type="button"
                onClick={() => {
                  onDownload('txt');
                  setShowDownloadMenu(false);
                }}
                className="btn"
                style={{ width: '100%', border: 'none', justifyContent: 'flex-start' }}
              >
                Plain Text (.txt)
              </button>
              <button
                type="button"
                onClick={() => {
                  onDownload('html');
                  setShowDownloadMenu(false);
                }}
                className="btn"
                style={{ width: '100%', border: 'none', justifyContent: 'flex-start' }}
              >
                HTML (.html)
              </button>
              <button
                type="button"
                onClick={() => {
                  onDownload('md');
                  setShowDownloadMenu(false);
                }}
                className="btn"
                style={{ width: '100%', border: 'none', justifyContent: 'flex-start' }}
              >
                Markdown (.md)
              </button>
            </div>
          )}
        </div>

        {/* New Document Button */}
        <button
          type="button"
          onClick={onNewDoc}
          className="btn btn-primary"
          title="Create a new blank document"
        >
          <Plus size={14} />
          <span>New</span>
        </button>
      </div>
    </header>
  );
}
