const Room = require('../models/Room');

const AUTOSAVE_DELAY_MS = 2500;
const pendingSaves = new Map();

const clearPendingSave = (roomCode) => {
  const existing = pendingSaves.get(roomCode);
  if (!existing) {
    return;
  }

  clearTimeout(existing.timer);
  pendingSaves.delete(roomCode);
};

const flushRoomSave = async (roomCode, onSaved) => {
  const pending = pendingSaves.get(roomCode);
  if (!pending) {
    return null;
  }

  clearTimeout(pending.timer);
  pendingSaves.delete(roomCode);

  const updateFields = {};
  if (pending.code !== undefined) updateFields.code = pending.code;
  if (pending.notes !== undefined) updateFields.notes = pending.notes;
  if (pending.language !== undefined) updateFields.language = pending.language;

  if (Object.keys(updateFields).length === 0) {
    return null;
  }

  try {
    const updatedRoom = await Room.findOneAndUpdate(
      { roomCode },
      { $set: updateFields },
      { returnDocument: 'after' }
    );

    if (updatedRoom && typeof onSaved === 'function') {
      onSaved({
        roomCode,
        savedAt: new Date().toISOString(),
      });
    }

    return updatedRoom;
  } catch (error) {
    console.error(`Auto-save failed for room ${roomCode}:`, error.message);
    return null;
  }
};

const scheduleAutoSave = (roomCode, patch, onSaved) => {
  const existing = pendingSaves.get(roomCode);
  if (existing) {
    clearTimeout(existing.timer);
  }

  const nextEntry = {
    code: patch.code !== undefined ? patch.code : existing?.code,
    notes: patch.notes !== undefined ? patch.notes : existing?.notes,
    language: patch.language !== undefined ? patch.language : existing?.language,
    timer: null,
  };

  nextEntry.timer = setTimeout(() => {
    flushRoomSave(roomCode, onSaved);
  }, AUTOSAVE_DELAY_MS);

  pendingSaves.set(roomCode, nextEntry);
};

module.exports = {
  AUTOSAVE_DELAY_MS,
  scheduleAutoSave,
  flushRoomSave,
  clearPendingSave,
};
