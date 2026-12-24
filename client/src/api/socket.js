import { io } from 'socket.io-client';

const getSocketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL.replace(/\/+$/, '');
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '').replace(/\/+$/, '');
  }
  return 'http://localhost:5000';
};

export const createSocket = (token) => {
  return io(getSocketUrl(), {
    auth: { token },
    transports: ['websocket', 'polling'],
  });
};
