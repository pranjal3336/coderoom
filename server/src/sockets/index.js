const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const User = require('../models/User');
const Room = require('../models/Room');
const { getAllowedOrigins } = require('../config/cors');
const { scheduleAutoSave, flushRoomSave } = require('../services/roomBuffer');

const roomUsers = new Map();

const getUserRoomRole = (room, userId) => {
  const targetId = userId.toString();
  const ownerId = (room.owner._id || room.owner).toString();

  if (ownerId === targetId) {
    return 'owner';
  }

  const member = room.members.find(
    (entry) => (entry.user._id || entry.user).toString() === targetId
  );

  return member ? member.role : null;
};

const getActiveUsersForRoom = (roomCode) => {
  const socketMap = roomUsers.get(roomCode);
  if (!socketMap) {
    return [];
  }

  const uniqueUsers = new Map();
  for (const userInfo of socketMap.values()) {
    if (!uniqueUsers.has(userInfo.id)) {
      uniqueUsers.set(userInfo.id, userInfo);
    }
  }

  return Array.from(uniqueUsers.values());
};

const removeSocketFromRoom = async (io, socket) => {
  const currentRoom = socket.data.roomCode;
  if (!currentRoom) {
    return;
  }

  const socketMap = roomUsers.get(currentRoom);
  if (socketMap) {
    socketMap.delete(socket.id);
    if (socketMap.size === 0) {
      roomUsers.delete(currentRoom);
      await flushRoomSave(currentRoom);
    } else {
      io.to(currentRoom).emit('room-users', getActiveUsersForRoom(currentRoom));
    }
  }

  socket.leave(currentRoom);
  socket.data.roomCode = null;
  socket.data.role = null;
};

const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      credentials: true,
    },
  });

  const emitRoomSaved = ({ roomCode, savedAt }) => {
    io.to(roomCode).emit('room-saved', { savedAt });
  };

  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
      const token = socket.handshake.auth?.token || bearerToken;

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId);

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
      };

      next();
    } catch (error) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join-room', async (payload) => {
      try {
        const rawCode = typeof payload === 'string' ? payload : payload?.roomCode;
        if (!rawCode || !rawCode.trim()) {
          return socket.emit('room-error', { message: 'Room code is required' });
        }

        const roomCode = rawCode.trim().toLowerCase();
        const room = await Room.findOne({ roomCode });

        if (!room) {
          return socket.emit('room-error', { message: 'Room not found' });
        }

        const role = getUserRoomRole(room, socket.user.id);
        if (!role && !room.isPublic) {
          return socket.emit('room-error', { message: 'Access denied to this room' });
        }

        if (socket.data.roomCode && socket.data.roomCode !== roomCode) {
          await removeSocketFromRoom(io, socket);
        }

        socket.join(roomCode);
        socket.data.roomCode = roomCode;
        socket.data.role = role || 'viewer';

        if (!roomUsers.has(roomCode)) {
          roomUsers.set(roomCode, new Map());
        }

        roomUsers.get(roomCode).set(socket.id, {
          id: socket.user.id,
          name: socket.user.name,
          email: socket.user.email,
          role: socket.data.role,
        });

        io.to(roomCode).emit('room-users', getActiveUsersForRoom(roomCode));
      } catch (error) {
        socket.emit('room-error', { message: 'Failed to join room' });
      }
    });

    socket.on('leave-room', async () => {
      await removeSocketFromRoom(io, socket);
    });

    socket.on('code-change', (payload) => {
      const rawCode = payload?.roomCode;
      if (!rawCode || typeof payload?.code !== 'string') {
        return;
      }

      const roomCode = rawCode.trim().toLowerCase();
      if (socket.data.roomCode !== roomCode) {
        return;
      }

      if (socket.data.role !== 'owner' && socket.data.role !== 'editor') {
        return socket.emit('room-error', { message: 'Read-only users cannot edit code' });
      }

      socket.to(roomCode).emit('code-change', {
        code: payload.code,
        updatedBy: {
          id: socket.user.id,
          name: socket.user.name,
        },
      });

      scheduleAutoSave(roomCode, { code: payload.code }, emitRoomSaved);
    });

    socket.on('notes-change', (payload) => {
      const rawCode = payload?.roomCode;
      if (!rawCode || typeof payload?.notes !== 'string') {
        return;
      }

      const roomCode = rawCode.trim().toLowerCase();
      if (socket.data.roomCode !== roomCode) {
        return;
      }

      if (socket.data.role !== 'owner' && socket.data.role !== 'editor') {
        return socket.emit('room-error', { message: 'Read-only users cannot edit notes' });
      }

      socket.to(roomCode).emit('notes-change', {
        notes: payload.notes,
        updatedBy: {
          id: socket.user.id,
          name: socket.user.name,
        },
      });

      scheduleAutoSave(roomCode, { notes: payload.notes }, emitRoomSaved);
    });

    socket.on('language-change', (payload) => {
      const rawCode = payload?.roomCode;
      const language = payload?.language;
      if (!rawCode || typeof language !== 'string') {
        return;
      }

      const roomCode = rawCode.trim().toLowerCase();
      if (socket.data.roomCode !== roomCode) {
        return;
      }

      if (socket.data.role !== 'owner' && socket.data.role !== 'editor') {
        return socket.emit('room-error', { message: 'Read-only users cannot change language' });
      }

      socket.to(roomCode).emit('language-change', {
        language,
        updatedBy: {
          id: socket.user.id,
          name: socket.user.name,
        },
      });

      scheduleAutoSave(roomCode, { language }, emitRoomSaved);
    });

    socket.on('chat-message', (payload) => {
      const rawCode = payload?.roomCode;
      const message = typeof payload?.message === 'string' ? payload.message.trim() : '';

      if (!rawCode || !message || message.length > 1000) {
        return;
      }

      const roomCode = rawCode.trim().toLowerCase();
      if (socket.data.roomCode !== roomCode) {
        return;
      }

      io.to(roomCode).emit('chat-message', {
        id: crypto.randomUUID(),
        message,
        sender: {
          id: socket.user.id,
          name: socket.user.name,
        },
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('chat-typing', (payload) => {
      const rawCode = payload?.roomCode;
      if (!rawCode) {
        return;
      }

      const roomCode = rawCode.trim().toLowerCase();
      if (socket.data.roomCode !== roomCode) {
        return;
      }

      socket.to(roomCode).emit('chat-typing', {
        userId: socket.user.id,
        name: socket.user.name,
        isTyping: Boolean(payload?.isTyping),
      });
    });

    socket.on('disconnect', () => {
      removeSocketFromRoom(io, socket);
    });
  });

  return io;
};

module.exports = initSocket;
