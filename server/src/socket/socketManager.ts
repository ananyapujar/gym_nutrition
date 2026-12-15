import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { verifyAccessToken, verifyRefreshToken } from '../utils/jwt.js';

interface SocketUserData {
  userId: string;
  role: 'member' | 'trainer' | 'admin';
  name: string;
  assignedTrainerId?: string | null;
}

let ioInstance: Server | null = null;
const onlineSocketsByUser = new Map<string, Set<string>>();

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

async function broadcastPresence(
  userData: SocketUserData,
  online: boolean,
): Promise<void> {
  if (!ioInstance) return;
  const payload = {
    userId: userData.userId,
    online,
    timestamp: new Date().toISOString(),
  };

  if (userData.assignedTrainerId) {
    ioInstance
      .to(`trainer:${userData.assignedTrainerId}`)
      .emit('presence:status', payload);
  }

  if (userData.role === 'trainer' || userData.role === 'admin') {
    try {
      const assignedMembers = await User.find({
        assignedTrainerId: userData.userId,
      })
        .select('_id')
        .lean();
      for (const member of assignedMembers) {
        ioInstance
          .to(`user:${member._id.toString()}`)
          .emit('presence:status', payload);
      }
    } catch {
      // Ignore presence broadcast errors if DB is disconnecting
    }
  }
}

export function initSocketServer(httpServer: HttpServer): Server {
  const allowedOrigins = Array.from(
    new Set([
      env.CLIENT_URL,
      `http://localhost:${env.PORT}`,
      `http://127.0.0.1:${env.PORT}`,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]),
  );

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const authToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : undefined;
      const accessToken = cookies.accessToken || authToken;

      let decoded = null;
      if (accessToken) {
        try {
          decoded = verifyAccessToken(accessToken);
        } catch {
          decoded = null;
        }
      }

      if (!decoded && cookies.refreshToken) {
        try {
          decoded = verifyRefreshToken(cookies.refreshToken);
        } catch {
          decoded = null;
        }
      }

      if (!decoded) {
        return next(new Error('Unauthorized: missing or expired token'));
      }
      const user = await User.findById(decoded.userId)
        .select('_id role name assignedTrainerId')
        .lean();

      if (!user) {
        return next(new Error('Unauthorized: user not found'));
      }

      const data: SocketUserData = {
        userId: user._id.toString(),
        role: user.role,
        name: user.name,
        assignedTrainerId: user.assignedTrainerId
          ? user.assignedTrainerId.toString()
          : null,
      };
      socket.data.user = data;
      next();
    } catch {
      next(new Error('Unauthorized: invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userData = socket.data.user as SocketUserData | undefined;
    if (!userData) {
      socket.disconnect(true);
      return;
    }

    const { userId, role } = userData;
    socket.join(`user:${userId}`);
    if (role === 'trainer' || role === 'admin') {
      socket.join(`trainer:${userId}`);
    }

    const existing = onlineSocketsByUser.get(userId) ?? new Set<string>();
    const wasOffline = existing.size === 0;
    existing.add(socket.id);
    onlineSocketsByUser.set(userId, existing);

    if (wasOffline) {
      void broadcastPresence(userData, true);
    }

    socket.on('presence:ping', () => {
      socket.emit('presence:pong', { onlineUserIds: getOnlineUserIds() });
    });

    socket.on(
      'trainer:typing',
      (payload: {
        dietPlanId?: string;
        recipientId?: string;
        isTyping?: boolean;
      }) => {
        if (!payload?.recipientId) return;
        const event = {
          dietPlanId: payload.dietPlanId ?? '',
          partnerId: userId,
          senderId: userId,
          senderName: userData.name,
          isTyping: Boolean(payload.isTyping),
        };
        ioInstance
          ?.to(`user:${payload.recipientId}`)
          .emit('trainer:typing', event);
      },
    );

    socket.on(
      'chat:typing',
      (payload: { recipientId?: string; isTyping?: boolean }) => {
        if (!payload?.recipientId) return;
        ioInstance?.to(`user:${payload.recipientId}`).emit('chat:typing', {
          partnerId: userId,
          senderId: userId,
          senderName: userData.name,
          isTyping: Boolean(payload.isTyping),
        });
      },
    );

    socket.on('disconnect', () => {
      const set = onlineSocketsByUser.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineSocketsByUser.delete(userId);
          void broadcastPresence(userData, false);
        }
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): Server | null {
  return ioInstance;
}

export function isUserOnline(userId: string): boolean {
  const set = onlineSocketsByUser.get(userId);
  return Boolean(set && set.size > 0);
}

export function getOnlineUserIds(): string[] {
  return Array.from(onlineSocketsByUser.keys());
}

export function emitNutritionUpdated(
  userId: string,
  trainerId: string | null | undefined,
  payload: unknown,
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit('nutrition:updated', payload);
  if (trainerId) {
    ioInstance.to(`trainer:${trainerId}`).emit('nutrition:updated', payload);
  }
}

export function emitDietPlanAssigned(
  memberId: string,
  trainerId: string,
  payload: unknown,
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${memberId}`).emit('dietPlan:assigned', payload);
  ioInstance.to(`trainer:${trainerId}`).emit('dietPlan:assigned', payload);
}

export function emitTrainerFeedback(
  memberId: string,
  trainerId: string,
  payload: unknown,
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${memberId}`).emit('trainer:feedback', payload);
  ioInstance.to(`trainer:${trainerId}`).emit('trainer:feedback', payload);
}

export function emitTrainerFeedbackCleared(
  memberId: string,
  trainerId: string,
  payload: { dietPlanId: string },
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${memberId}`).emit('trainer:feedbackCleared', payload);
  ioInstance.to(`trainer:${trainerId}`).emit('trainer:feedbackCleared', payload);
}

export function emitTrainerFeedbackDeleted(
  memberId: string,
  trainerId: string,
  payload: { dietPlanId: string; messageId: string },
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${memberId}`).emit('trainer:feedbackDeleted', payload);
  ioInstance.to(`trainer:${trainerId}`).emit('trainer:feedbackDeleted', payload);
}

export function emitChatMessage(
  memberId: string,
  trainerId: string,
  payload: unknown,
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${memberId}`).emit('chat:message', payload);
  ioInstance.to(`user:${trainerId}`).emit('chat:message', payload);
}

export function emitChatCleared(
  memberId: string,
  trainerId: string,
  payload: { trainerId: string; memberId: string },
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${memberId}`).emit('chat:cleared', payload);
  ioInstance.to(`user:${trainerId}`).emit('chat:cleared', payload);
}

export function emitChatDeleted(
  memberId: string,
  trainerId: string,
  payload: { trainerId: string; memberId: string; messageId: string },
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${memberId}`).emit('chat:deleted', payload);
  ioInstance.to(`user:${trainerId}`).emit('chat:deleted', payload);
}
