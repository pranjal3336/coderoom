const crypto = require('crypto');
const express = require('express');
const Room = require('../models/Room');
const requireAuth = require('../middleware/auth');
const { flushRoomSave, clearPendingSave } = require('../services/roomBuffer');

const MAX_VERSIONS_PER_ROOM = 20;

const router = express.Router();

router.use(requireAuth);

const generateRoomCode = async () => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const raw = crypto.randomBytes(4).toString('hex');
    const candidate = `${raw.slice(0, 4)}-${raw.slice(4)}`;
    const exists = await Room.exists({ roomCode: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw new Error('Could not generate unique room code');
};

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

const formatVersionsNewestFirst = (versions) => {
  return [...versions].reverse();
};

router.post('/', async (req, res) => {
  try {
    const { title, language, isPublic } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Room title is required' });
    }

    const roomCode = await generateRoomCode();
    const room = await Room.create({
      title: title.trim(),
      roomCode,
      owner: req.user._id,
      language: language || 'javascript',
      isPublic: Boolean(isPublic),
    });

    await room.populate('owner', 'name email');

    return res.status(201).json({ room, role: 'owner' });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to create room' });
  }
});

router.get('/', async (req, res) => {
  try {
    const rooms = await Room.find({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
    })
      .select('-code -notes -versions')
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .sort({ updatedAt: -1 });

    const roomsWithRole = rooms.map((room) => ({
      ...room.toObject(),
      role: getUserRoomRole(room, req.user._id),
    }));

    return res.status(200).json({ rooms: roomsWithRole });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch rooms' });
  }
});

router.post('/join', async (req, res) => {
  try {
    const { roomCode } = req.body;

    if (!roomCode || !roomCode.trim()) {
      return res.status(400).json({ message: 'Room code is required' });
    }

    const normalizedCode = roomCode.trim().toLowerCase();
    await flushRoomSave(normalizedCode);

    const room = await Room.findOne({ roomCode: normalizedCode })
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .populate('versions.savedBy', 'name email');

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    let role = getUserRoomRole(room, req.user._id);

    if (!role) {
      room.members.push({ user: req.user._id, role: 'editor' });
      await room.save();
      await room.populate('members.user', 'name email');
      role = 'editor';
    }

    return res.status(200).json({ room, role });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to join room' });
  }
});

router.get('/:roomCode', async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    await flushRoomSave(roomCode);

    const room = await Room.findOne({ roomCode })
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .populate('versions.savedBy', 'name email');

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const role = getUserRoomRole(room, req.user._id);

    if (!role && !room.isPublic) {
      return res.status(403).json({ message: 'Access denied to this room' });
    }

    return res.status(200).json({ room, role: role || 'viewer' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch room' });
  }
});

router.patch('/:roomCode', async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    await flushRoomSave(roomCode);

    const room = await Room.findOne({ roomCode });

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const role = getUserRoomRole(room, req.user._id);

    if (role !== 'owner' && role !== 'editor') {
      return res.status(403).json({ message: 'Only owners or editors can update this room' });
    }

    const { title, isPublic, language, code, notes } = req.body;

    if ((title !== undefined || isPublic !== undefined) && role !== 'owner') {
      return res.status(403).json({ message: 'Only the room owner can change title or visibility' });
    }

    if (title !== undefined) room.title = title.trim();
    if (isPublic !== undefined) room.isPublic = Boolean(isPublic);
    if (language !== undefined) room.language = language;
    if (code !== undefined) room.code = code;
    if (notes !== undefined) room.notes = notes;

    clearPendingSave(roomCode);
    await room.save();
    await room.populate('owner', 'name email');
    await room.populate('members.user', 'name email');

    return res.status(200).json({ room, role });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to update room' });
  }
});

router.delete('/:roomCode', async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    const room = await Room.findOne({ roomCode });

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const role = getUserRoomRole(room, req.user._id);

    if (role !== 'owner') {
      return res.status(403).json({ message: 'Only the room owner can delete this room' });
    }

    clearPendingSave(roomCode);
    await room.deleteOne();
    return res.status(200).json({ message: 'Room deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete room' });
  }
});

router.get('/:roomCode/versions', async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    const room = await Room.findOne({ roomCode }).populate('versions.savedBy', 'name email');

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const role = getUserRoomRole(room, req.user._id);

    if (!role && !room.isPublic) {
      return res.status(403).json({ message: 'Access denied to this room' });
    }

    return res.status(200).json({ versions: formatVersionsNewestFirst(room.versions) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch versions' });
  }
});

router.post('/:roomCode/versions', async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    await flushRoomSave(roomCode);

    const room = await Room.findOne({ roomCode });

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const role = getUserRoomRole(room, req.user._id);

    if (role !== 'owner' && role !== 'editor') {
      return res.status(403).json({ message: 'Only owners or editors can save snapshots' });
    }

    const { label, code, notes, language } = req.body || {};

    room.versions.push({
      code: code !== undefined ? code : room.code,
      notes: notes !== undefined ? notes : room.notes,
      language: language || room.language,
      label: label && label.trim() ? label.trim() : 'Manual snapshot',
      savedBy: req.user._id,
    });

    if (room.versions.length > MAX_VERSIONS_PER_ROOM) {
      room.versions = room.versions.slice(-MAX_VERSIONS_PER_ROOM);
    }

    await room.save();
    await room.populate('versions.savedBy', 'name email');

    const latestVersion = room.versions[room.versions.length - 1];
    const orderedVersions = formatVersionsNewestFirst(room.versions);
    const io = req.app.get('io');

    if (io) {
      io.to(roomCode).emit('versions-updated', { versions: orderedVersions });
    }

    return res.status(201).json({ version: latestVersion, versions: orderedVersions });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to save version snapshot' });
  }
});

router.post('/:roomCode/versions/:versionId/restore', async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    const room = await Room.findOne({ roomCode });

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const role = getUserRoomRole(room, req.user._id);

    if (role !== 'owner' && role !== 'editor') {
      return res.status(403).json({ message: 'Only owners or editors can restore snapshots' });
    }

    const snapshot = room.versions.id(req.params.versionId);

    if (!snapshot) {
      return res.status(404).json({ message: 'Version snapshot not found' });
    }

    clearPendingSave(roomCode);

    room.code = snapshot.code;
    room.notes = snapshot.notes;
    room.language = snapshot.language;

    await room.save();
    await room.populate('owner', 'name email');
    await room.populate('members.user', 'name email');
    await room.populate('versions.savedBy', 'name email');

    const io = req.app.get('io');

    if (io) {
      io.to(roomCode).emit('version-restored', {
        code: room.code,
        notes: room.notes,
        language: room.language,
        restoredVersionId: snapshot._id,
        restoredBy: {
          id: req.user._id.toString(),
          name: req.user.name,
        },
      });
    }

    return res.status(200).json({
      room,
      restoredVersionId: snapshot._id,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to restore version snapshot' });
  }
});

module.exports = router;
