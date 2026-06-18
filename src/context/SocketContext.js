// src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { getSocket } from '../utils/socket';

const SocketContext = createContext(null);

export function SocketProvider({ children, projectId }) {
  const [activeUsers, setActiveUsers] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [activity, setActivity] = useState([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    if (!socket.connected) return;

    // Join the project room
    socket.emit('join-project', { projectId });

    // ── Listeners ───────────────────────────────────────────
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('room-state', ({ users }) => {
      setActiveUsers(users);
    });

    socket.on('user-joined', (userData) => {
      setActiveUsers((prev) => {
        if (prev.find((u) => u.socketId === userData.socketId)) return prev;
        return [...prev, userData];
      });
      addActivity(`${userData.username} joined the session`);
    });

    socket.on('user-left', ({ socketId, username }) => {
      setActiveUsers((prev) => prev.filter((u) => u.socketId !== socketId));
      addActivity(`${username} left the session`);
    });

    socket.on('cursor-move', (data) => {
      setActiveUsers((prev) =>
        prev.map((u) =>
          u.socketId === data.socketId
            ? { ...u, cursor: data.position, fileId: data.fileId, color: data.color }
            : u
        )
      );
    });

    socket.on('file-select', (data) => {
      setActiveUsers((prev) =>
        prev.map((u) =>
          u.socketId === data.socketId ? { ...u, fileId: data.fileId } : u
        )
      );
    });

    socket.on('chat-message', (msg) => {
      setChatMessages((prev) => [...prev, msg]);
    });

    socket.on('version-saved', (data) => {
      addActivity(`${data.username} saved version of ${data.fileName} (${data.hash})`);
    });

    socket.on('file-created', ({ file, createdBy }) => {
      addActivity(`${createdBy} created ${file.name}`);
    });

    socket.on('file-deleted', ({ deletedBy, fileId }) => {
      addActivity(`${deletedBy} deleted a file`);
    });

    setConnected(socket.connected);

    return () => {
      socket.off('room-state');
      socket.off('user-joined');
      socket.off('user-left');
      socket.off('cursor-move');
      socket.off('file-select');
      socket.off('chat-message');
      socket.off('version-saved');
      socket.off('file-created');
      socket.off('file-deleted');
    };
  }, [projectId]);

  const addActivity = (text) => {
    setActivity((prev) => [
      { text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
      ...prev.slice(0, 49),
    ]);
  };

  // Emit helpers
  const emitCodeChange = (fileId, delta, content) => {
    socketRef.current?.emit('code-change', { projectId, fileId, delta, content });
  };

  const emitCursorMove = (fileId, position) => {
    socketRef.current?.emit('cursor-move', { projectId, fileId, position });
  };

  const emitFileSelect = (fileId, fileName) => {
    socketRef.current?.emit('file-select', { projectId, fileId, fileName });
  };

  const emitChatMessage = (message) => {
    socketRef.current?.emit('chat-message', { projectId, message });
  };

  const emitVersionSaved = (payload) => {
    socketRef.current?.emit('version-saved', { projectId, ...payload });
  };

  const emitFileCreated = (file) => {
    socketRef.current?.emit('file-created', { projectId, file });
  };

  const emitFileDeleted = (fileId) => {
    socketRef.current?.emit('file-deleted', { projectId, fileId });
  };

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        activeUsers,
        chatMessages,
        activity,
        emitCodeChange,
        emitCursorMove,
        emitFileSelect,
        emitChatMessage,
        emitVersionSaved,
        emitFileCreated,
        emitFileDeleted,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
