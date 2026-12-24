const mongoose = require('mongoose');

const versionSnapshotSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
    },
    language: {
      type: String,
      default: 'javascript',
    },
    label: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Manual snapshot',
    },
    savedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['editor'],
      default: 'editor',
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Room title is required'],
      trim: true,
      maxlength: 100,
    },
    roomCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    members: [memberSchema],
    language: {
      type: String,
      default: 'javascript',
      enum: [
        'javascript',
        'typescript',
        'python',
        'cpp',
        'java',
        'html',
        'css',
        'json',
        'markdown',
      ],
    },
    code: {
      type: String,
      default: '// Start coding together...\n',
    },
    notes: {
      type: String,
      default: '',
    },
    versions: [versionSnapshotSchema],
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Room', roomSchema);
