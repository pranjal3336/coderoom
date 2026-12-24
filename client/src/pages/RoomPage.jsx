import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  Code2,
  Columns2,
  Copy,
  FileText,
  History,
  Lock,
  Moon,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../api/axios';
import { createSocket } from '../api/socket';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import WorkspaceSidebar from '../components/WorkspaceSidebar';
import VersionHistoryDrawer from '../components/VersionHistoryDrawer';
import SaveSnapshotModal from '../components/SaveSnapshotModal';

const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'cpp', label: 'C++' },
  { value: 'java', label: 'Java' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'json', label: 'JSON' },
  { value: 'markdown', label: 'Markdown' },
];

const AVATAR_COLORS = [
  'bg-teal-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-orange-600',
];

const getAvatarColor = (name = '') => {
  const code = name.charCodeAt(0) || 0;
  return AVATAR_COLORS[code % AVATAR_COLORS.length];
};

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const RoomPage = () => {
  const { roomCode } = useParams();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [room, setRoom] = useState(null);
  const [role, setRole] = useState('viewer');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [activeUsers, setActiveUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [viewMode, setViewMode] = useState('split');
  const [mobileTab, setMobileTab] = useState('code');

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [restoringId, setRestoringId] = useState(null);

  const socketRef = useRef(null);
  const isRemoteCodeUpdate = useRef(false);
  const isRemoteNotesUpdate = useRef(false);
  const latestCodeRef = useRef('');
  const latestNotesRef = useRef('');
  const typingTimersRef = useRef({});

  const normalizedCode = roomCode.trim().toLowerCase();
  const canEdit = role === 'owner' || role === 'editor';

  const handleEditorBeforeMount = (monaco) => {
    monaco.editor.defineTheme('coderoom-charcoal', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#1C1C1E',
        'editorGutter.background': '#1C1C1E',
        'editorLineNumber.foreground': '#71717a',
        'editorLineNumber.activeForeground': '#d4d4d8',
        'editor.lineHighlightBackground': '#242426',
        'editorWidget.background': '#1C1C1E',
        'editorWidget.border': '#2C2C2E',
      },
    });
  };

  useEffect(() => {
    let isMounted = true;

    const loadRoom = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/rooms/${normalizedCode}`);
        if (!isMounted) {
          return;
        }
        const loadedRoom = data.room;
        const initialCode = loadedRoom.code ?? '';
        const initialNotes = loadedRoom.notes ?? '';

        setRoom(loadedRoom);
        setRole(data.role || 'viewer');
        setCode(initialCode);
        setNotes(initialNotes);
        latestCodeRef.current = initialCode;
        latestNotesRef.current = initialNotes;
        setLanguage(loadedRoom.language || 'javascript');
        setVersions([...(loadedRoom.versions || [])].reverse());
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || 'Could not load room');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadRoom();

    return () => {
      isMounted = false;
    };
  }, [normalizedCode]);

  useEffect(() => {
    if (!room) {
      return undefined;
    }

    const token = localStorage.getItem('coderoom_token');
    if (!token) {
      return undefined;
    }

    const socket = createSocket(token);
    socketRef.current = socket;

    const handleConnect = () => {
      socket.emit('join-room', { roomCode: normalizedCode });
    };

    const handleRoomUsers = (users) => {
      setActiveUsers(users || []);
    };

    const handleRemoteCodeChange = (payload) => {
      if (typeof payload?.code !== 'string') {
        return;
      }
      if (payload.code === latestCodeRef.current) {
        return;
      }
      isRemoteCodeUpdate.current = true;
      latestCodeRef.current = payload.code;
      setCode(payload.code);
      requestAnimationFrame(() => {
        isRemoteCodeUpdate.current = false;
      });
    };

    const handleRemoteNotesChange = (payload) => {
      if (typeof payload?.notes !== 'string') {
        return;
      }
      if (payload.notes === latestNotesRef.current) {
        return;
      }
      isRemoteNotesUpdate.current = true;
      latestNotesRef.current = payload.notes;
      setNotes(payload.notes);
      requestAnimationFrame(() => {
        isRemoteNotesUpdate.current = false;
      });
    };

    const handleRemoteLanguageChange = (payload) => {
      if (payload?.language) {
        setLanguage(payload.language);
      }
    };

    const handleChatMessage = (message) => {
      setMessages((prev) => [...prev, message]);
    };

    const handleChatTyping = (payload) => {
      if (!payload?.userId) {
        return;
      }
      if (typingTimersRef.current[payload.userId]) {
        clearTimeout(typingTimersRef.current[payload.userId]);
        delete typingTimersRef.current[payload.userId];
      }

      if (payload.isTyping) {
        setTypingUsers((prev) => {
          if (prev.some((entry) => entry.userId === payload.userId)) {
            return prev;
          }
          return [...prev, { userId: payload.userId, name: payload.name }];
        });

        typingTimersRef.current[payload.userId] = setTimeout(() => {
          setTypingUsers((prev) => prev.filter((entry) => entry.userId !== payload.userId));
          delete typingTimersRef.current[payload.userId];
        }, 2500);
      } else {
        setTypingUsers((prev) => prev.filter((entry) => entry.userId !== payload.userId));
      }
    };

    const handleVersionsUpdated = (payload) => {
      if (Array.isArray(payload?.versions)) {
        setVersions(payload.versions);
      }
    };

    const handleVersionRestored = (payload) => {
      if (typeof payload?.code === 'string' && payload.code !== latestCodeRef.current) {
        isRemoteCodeUpdate.current = true;
        latestCodeRef.current = payload.code;
        setCode(payload.code);
        requestAnimationFrame(() => {
          isRemoteCodeUpdate.current = false;
        });
      }

      if (typeof payload?.notes === 'string' && payload.notes !== latestNotesRef.current) {
        isRemoteNotesUpdate.current = true;
        latestNotesRef.current = payload.notes;
        setNotes(payload.notes);
        requestAnimationFrame(() => {
          isRemoteNotesUpdate.current = false;
        });
      }

      if (payload?.language) {
        setLanguage(payload.language);
      }

      setSaveStatus('Saved');
      if (payload?.restoredBy?.name) {
        toast.info(`${payload.restoredBy.name} restored a snapshot`);
      }
    };

    const handleRoomSaved = () => {
      setSaveStatus('Saved');
    };

    const handleRoomError = (payload) => {
      if (payload?.message) {
        toast.error(payload.message);
      }
    };

    const handleConnectError = () => {
      toast.error('Real-time connection failed');
    };

    socket.on('connect', handleConnect);
    socket.on('room-users', handleRoomUsers);
    socket.on('code-change', handleRemoteCodeChange);
    socket.on('notes-change', handleRemoteNotesChange);
    socket.on('language-change', handleRemoteLanguageChange);
    socket.on('chat-message', handleChatMessage);
    socket.on('chat-typing', handleChatTyping);
    socket.on('versions-updated', handleVersionsUpdated);
    socket.on('version-restored', handleVersionRestored);
    socket.on('room-saved', handleRoomSaved);
    socket.on('room-error', handleRoomError);
    socket.on('connect_error', handleConnectError);

    return () => {
      Object.values(typingTimersRef.current).forEach((timerId) => clearTimeout(timerId));
      typingTimersRef.current = {};
      socket.off('connect', handleConnect);
      socket.off('room-users', handleRoomUsers);
      socket.off('code-change', handleRemoteCodeChange);
      socket.off('notes-change', handleRemoteNotesChange);
      socket.off('language-change', handleRemoteLanguageChange);
      socket.off('chat-message', handleChatMessage);
      socket.off('chat-typing', handleChatTyping);
      socket.off('versions-updated', handleVersionsUpdated);
      socket.off('version-restored', handleVersionRestored);
      socket.off('room-saved', handleRoomSaved);
      socket.off('room-error', handleRoomError);
      socket.off('connect_error', handleConnectError);
      socket.emit('leave-room');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [room, normalizedCode]);

  const handleCodeChange = (value) => {
    const nextCode = value ?? '';
    latestCodeRef.current = nextCode;
    setCode(nextCode);

    if (isRemoteCodeUpdate.current) {
      isRemoteCodeUpdate.current = false;
      return;
    }

    if (!canEdit || !socketRef.current) {
      return;
    }

    setSaveStatus('Saving...');
    socketRef.current.emit('code-change', {
      roomCode: normalizedCode,
      code: nextCode,
    });
  };

  const handleNotesChange = (e) => {
    const nextNotes = e.target.value;
    latestNotesRef.current = nextNotes;
    setNotes(nextNotes);

    if (isRemoteNotesUpdate.current) {
      isRemoteNotesUpdate.current = false;
      return;
    }

    if (!canEdit || !socketRef.current) {
      return;
    }

    setSaveStatus('Saving...');
    socketRef.current.emit('notes-change', {
      roomCode: normalizedCode,
      notes: nextNotes,
    });
  };

  const handleLanguageChange = (e) => {
    const nextLang = e.target.value;
    setLanguage(nextLang);
    if (!canEdit || !socketRef.current) {
      return;
    }
    setSaveStatus('Saving...');
    socketRef.current.emit('language-change', {
      roomCode: normalizedCode,
      language: nextLang,
    });
  };

  const handleSendMessage = (message) => {
    if (!socketRef.current) {
      return;
    }
    socketRef.current.emit('chat-message', {
      roomCode: normalizedCode,
      message,
    });
  };

  const handleChatTyping = (isTyping) => {
    if (!socketRef.current) {
      return;
    }
    socketRef.current.emit('chat-typing', {
      roomCode: normalizedCode,
      isTyping,
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(normalizedCode);
      setCopied(true);
      toast.success('Room code copied');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleOpenHistory = async () => {
    setIsHistoryOpen(true);
    setLoadingVersions(true);
    try {
      const { data } = await api.get(`/rooms/${normalizedCode}/versions`);
      setVersions(data.versions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load version history');
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleSaveSnapshot = async (label) => {
    setSavingSnapshot(true);
    try {
      const { data } = await api.post(`/rooms/${normalizedCode}/versions`, {
        label,
        code: latestCodeRef.current,
        notes: latestNotesRef.current,
        language,
      });
      setVersions(data.versions || []);
      setSaveStatus('Saved');
      toast.success('Snapshot saved');
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save snapshot');
      return false;
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleRestoreSnapshot = async (versionId) => {
    setRestoringId(versionId);
    try {
      await api.post(`/rooms/${normalizedCode}/versions/${versionId}/restore`);
      setIsHistoryOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to restore snapshot');
    } finally {
      setRestoringId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#121212] flex items-center justify-center text-sm text-[#6B7280] dark:text-neutral-400">
        Loading workspace...
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#121212] text-[#111827] dark:text-neutral-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-2xl p-6 space-y-4 shadow-sm">
          <h1 className="text-base font-semibold text-rose-600 dark:text-rose-400">
            Unable to open room
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-neutral-400">
            {error || 'Room not found'}
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const showCodeDesktop = viewMode === 'split' || viewMode === 'code';
  const showNotesDesktop = viewMode === 'split' || viewMode === 'notes';

  return (
    <div className="h-screen bg-[#F7F8FA] dark:bg-[#121212] text-[#111827] dark:text-neutral-100 flex flex-col overflow-hidden">
      <header className="h-14 bg-white dark:bg-[#1C1C1E] border-b border-[#E5E7EB] dark:border-[#2C2C2E] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/"
            className="p-1.5 text-[#6B7280] dark:text-neutral-300 hover:text-[#111827] dark:hover:text-neutral-100 bg-[#F7F8FA] dark:bg-[#121212] hover:bg-gray-100 dark:hover:bg-[#2C2C2E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg transition-colors"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <h1 className="text-sm font-semibold text-[#111827] dark:text-neutral-100 truncate max-w-36 sm:max-w-xs">
            {room.title}
          </h1>

          {!canEdit && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-gray-100 dark:bg-[#2C2C2E] border border-[#E5E7EB] dark:border-[#3A3A3C] text-[#6B7280] dark:text-neutral-300 rounded-md">
              <Lock className="w-3 h-3" />
              Read-only
            </span>
          )}

          <div className="hidden lg:inline-flex items-center bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg p-0.5 ml-2">
            {[
              { id: 'split', label: 'Split', icon: Columns2 },
              { id: 'code', label: 'Code', icon: Code2 },
              { id: 'notes', label: 'Notes', icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setViewMode(item.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === item.id
                      ? 'bg-teal-600 text-white'
                      : 'text-[#6B7280] dark:text-neutral-400 hover:text-[#111827] dark:hover:text-neutral-100'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canEdit ? (
            <select
              value={language}
              onChange={handleLanguageChange}
              className="px-2.5 py-1.5 text-xs font-mono bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-200 focus:outline-none focus:border-teal-600"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          ) : (
            <span className="px-2.5 py-1.5 text-xs font-mono bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-300">
              {language}
            </span>
          )}

          <button
            type="button"
            onClick={handleCopyCode}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono bg-[#F7F8FA] dark:bg-[#121212] hover:bg-gray-100 dark:hover:bg-[#2C2C2E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-200 transition-colors cursor-pointer"
            title="Copy room code"
          >
            <span>{room.roomCode}</span>
            {copied ? (
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3 text-[#6B7280] dark:text-neutral-400" />
            )}
          </button>

          <div
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border ${
              saveStatus === 'Saved'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60'
                : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                saveStatus === 'Saved' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>{saveStatus}</span>
          </div>

          <div className="hidden xl:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E]">
            <div className="flex -space-x-1.5">
              {activeUsers.slice(0, 3).map((person) => (
                <span
                  key={person.id}
                  title={person.name}
                  className={`w-5 h-5 rounded-full ${getAvatarColor(person.name)} text-white border border-white dark:border-[#1C1C1E] flex items-center justify-center text-[9px] font-mono font-semibold`}
                >
                  {getInitials(person.name)}
                </span>
              ))}
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-mono text-[#111827] dark:text-neutral-300 pl-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {activeUsers.length}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 text-[#6B7280] dark:text-neutral-300 hover:text-[#111827] dark:hover:text-neutral-100 bg-[#F7F8FA] dark:bg-[#121212] hover:bg-gray-100 dark:hover:bg-[#2C2C2E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg transition-colors cursor-pointer"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => setIsSnapshotModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Save Snapshot</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] dark:text-neutral-200 bg-[#F7F8FA] dark:bg-[#121212] hover:bg-gray-100 dark:hover:bg-[#2C2C2E] border border-[#E5E7EB] dark:border-[#2C2C2E] hover:border-teal-500/50 rounded-lg transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden md:inline">History</span>
          </button>
        </div>
      </header>

      <div className="flex lg:hidden border-b border-[#E5E7EB] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-4 gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('code')}
          className={`px-3 py-2 text-xs font-medium border-b-2 cursor-pointer ${
            mobileTab === 'code'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-[#6B7280] dark:text-neutral-400'
          }`}
        >
          Code
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('notes')}
          className={`px-3 py-2 text-xs font-medium border-b-2 cursor-pointer ${
            mobileTab === 'notes'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-[#6B7280] dark:text-neutral-400'
          }`}
        >
          Notes
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          className={`px-3 py-2 text-xs font-medium border-b-2 cursor-pointer ${
            mobileTab === 'chat'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-[#6B7280] dark:text-neutral-400'
          }`}
        >
          Users & Chat ({activeUsers.length})
        </button>
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        <div
          className={`flex-1 min-w-0 min-h-0 flex-col bg-white dark:bg-[#1C1C1E] ${
            mobileTab === 'code' ? 'flex' : 'hidden'
          } ${showCodeDesktop ? 'lg:flex' : 'lg:hidden'}`}
        >
          <div className="h-9 px-4 bg-[#F7F8FA] dark:bg-[#18181A] border-b border-[#E5E7EB] dark:border-[#2C2C2E] flex items-center justify-between text-xs text-[#6B7280] dark:text-neutral-400 shrink-0">
            <span className="font-mono text-[#111827] dark:text-neutral-300">
              workspace.{language}
            </span>
            {!canEdit && <span className="text-[11px] font-mono">Viewer mode</span>}
          </div>
          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              language={language}
              value={code}
              theme={theme === 'dark' ? 'coderoom-charcoal' : 'light'}
              beforeMount={handleEditorBeforeMount}
              onChange={handleCodeChange}
              options={{
                readOnly: !canEdit,
                minimap: { enabled: false },
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                fontSize: 13.5,
                wordWrap: 'on',
                scrollBeyondLastLine: false,
                automaticLayout: true,
                padding: { top: 14 },
              }}
            />
          </div>
        </div>

        <section
          className={`bg-white dark:bg-[#1C1C1E] border-t lg:border-t-0 lg:border-l border-[#E5E7EB] dark:border-[#2C2C2E] flex-col min-h-0 flex-1 ${
            viewMode === 'notes' ? 'lg:flex-1' : 'lg:w-72 xl:w-80 lg:flex-none'
          } ${mobileTab === 'notes' ? 'flex' : 'hidden'} ${
            showNotesDesktop ? 'lg:flex' : 'lg:hidden'
          }`}
        >
          <div className="h-9 px-3.5 bg-[#F7F8FA] dark:bg-[#18181A] border-b border-[#E5E7EB] dark:border-[#2C2C2E] flex items-center text-xs font-semibold text-[#111827] dark:text-neutral-200 shrink-0">
            Shared Notes
          </div>
          <textarea
            value={notes}
            onChange={handleNotesChange}
            readOnly={!canEdit}
            placeholder={canEdit ? 'Write notes here...' : 'Read-only notes'}
            className="flex-1 w-full p-3.5 bg-white dark:bg-[#1C1C1E] text-sm text-[#111827] dark:text-neutral-200 placeholder-gray-400 dark:placeholder-neutral-500 resize-none focus:outline-none leading-relaxed"
          />
        </section>

        <div
          className={`min-h-0 flex-1 lg:flex-none lg:flex ${
            mobileTab === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <WorkspaceSidebar
            activeUsers={activeUsers}
            messages={messages}
            typingUsers={typingUsers}
            currentUserId={user?.id}
            onSendMessage={handleSendMessage}
            onTyping={handleChatTyping}
          />
        </div>
      </div>

      <SaveSnapshotModal
        isOpen={isSnapshotModalOpen}
        onClose={() => setIsSnapshotModalOpen(false)}
        onSave={handleSaveSnapshot}
        saving={savingSnapshot}
      />

      <VersionHistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        versions={versions}
        loading={loadingVersions}
        canEdit={canEdit}
        restoringId={restoringId}
        onRestore={handleRestoreSnapshot}
      />
    </div>
  );
};

export default RoomPage;
