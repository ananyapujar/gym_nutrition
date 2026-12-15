import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function connectSocket(token?: string): Socket {
  if (socket) {
    if (!socket.connected) {
      if (token) {
        socket.auth = { token };
      }
      socket.connect();
    }
    return socket;
  }

  socket = io('/', {
    withCredentials: true,
    transports: ['polling', 'websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    auth: token ? { token } : undefined,
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}
