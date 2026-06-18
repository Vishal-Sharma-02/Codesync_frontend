// src/utils/socket.js
import { io } from 'socket.io-client';

let socket = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
      autoConnect: false,
      auth: {
        // Token is set dynamically in connect()
        token: localStorage.getItem('accessToken'),
      },
    });
  }
  return socket;
};

export const connectSocket = (token) => {
  const s = getSocket();
  s.auth.token = token || localStorage.getItem('accessToken');
  if (!s.connected) s.connect();
  return s;
};

export const disconnectSocket = () => {
  if (socket?.connected) {
    socket.disconnect();
    socket = null;
  }
};
