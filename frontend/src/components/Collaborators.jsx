import React from 'react';
import { Users } from 'lucide-react';

export default function Collaborators({ collaborators = [], currentSocketId }) {
  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .split(/[-_\s]+/)
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="collaborators-wrapper" title={`${collaborators.length} active collaborator(s)`}>
      <Users size={16} color="#64748b" />
      <div className="avatar-stack">
        {collaborators.map((user) => {
          const isMe = user.socketId === currentSocketId;
          return (
            <div
              key={user.socketId}
              className="avatar"
              style={{ backgroundColor: user.color || '#4f46e5' }}
              title={`${user.username}${isMe ? ' (You)' : ''}`}
            >
              {getInitials(user.username)}
            </div>
          );
        })}
      </div>
      <span className="collaborators-count">
        {collaborators.length} online
      </span>
    </div>
  );
}
