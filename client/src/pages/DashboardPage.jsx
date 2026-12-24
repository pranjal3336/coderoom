import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  LayoutGrid,
  List,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import CreateRoomModal from '../components/CreateRoomModal';

const LANGUAGE_PILLS = {
  cpp: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  javascript:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  python:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  java: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60',
  typescript:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60',
  html: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  css: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60',
  json: 'bg-lime-50 text-lime-700 border-lime-200 dark:bg-lime-950/50 dark:text-lime-300 dark:border-lime-800/60',
  markdown:
    'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60',
};

const QUICK_START_CHIPS = [
  { label: '+ C++', title: 'DSA Practice', language: 'cpp' },
  { label: '+ JavaScript', title: 'JS Scratchpad', language: 'javascript' },
  { label: '+ Python', title: 'Python Session', language: 'python' },
  { label: '+ Notes', title: 'System Design Notes', language: 'markdown' },
];

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const DashboardPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDefaults, setModalDefaults] = useState({
    title: '',
    language: 'javascript',
  });
  const [copiedCode, setCopiedCode] = useState(null);

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const { data } = await api.get('/rooms');
        setRooms(data.rooms || []);
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to load rooms');
      } finally {
        setLoading(false);
      }
    };

    fetchRooms();
  }, []);

  const openCreateModal = (title = '', language = 'javascript') => {
    setModalDefaults({ title, language });
    setIsModalOpen(true);
    setMobileMenuOpen(false);
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    const trimmed = joinCode.trim().toLowerCase();
    if (!trimmed) {
      toast.error('Enter a room code');
      return;
    }

    setJoining(true);
    try {
      const { data } = await api.post('/rooms/join', { roomCode: trimmed });
      toast.success('Joined room');
      navigate(`/room/${data.room.roomCode}`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not join room');
    } finally {
      setJoining(false);
    }
  };

  const handleCopyCode = async (roomCode) => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(roomCode);
      toast.success('Room code copied');
      setTimeout(() => {
        setCopiedCode((prev) => (prev === roomCode ? null : prev));
      }, 1500);
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleDeleteRoom = async (roomCode) => {
    try {
      await api.delete(`/rooms/${roomCode}`);
      setRooms((prev) => prev.filter((room) => room.roomCode !== roomCode));
      toast.success('Room deleted');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete room');
    }
  };

  const handleRoomCreated = (newRoom) => {
    setRooms((prev) => [newRoom, ...prev]);
  };

  const handleLogout = () => {
    logout();
    toast.success('Signed out');
    navigate('/login');
  };

  const totalCount = rooms.length;
  const ownedCount = rooms.filter((room) => room.role === 'owner').length;
  const joinedCount = rooms.filter((room) => room.role !== 'owner').length;

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleRooms = rooms
    .filter((room) => {
      const matchesFilter =
        activeFilter === 'all' ||
        (activeFilter === 'owned' && room.role === 'owner') ||
        (activeFilter === 'joined' && room.role !== 'owner');

      if (!matchesFilter) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      return (
        room.title.toLowerCase().includes(normalizedSearch) ||
        room.roomCode.toLowerCase().includes(normalizedSearch)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.title.localeCompare(b.title);
      }
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

  const sidebarContent = (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center justify-between mb-5">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
            <Code2 className="w-4 h-4" />
          </span>
          <span className="text-base font-bold tracking-tight text-[#111827] dark:text-neutral-100">
            CodeRoom
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden p-1.5 text-[#6B7280] dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-[#2C2C2E] rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => openCreateModal('', 'javascript')}
        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer mb-5"
      >
        <Plus className="w-4 h-4" />
        New Room
      </button>

      <nav className="space-y-1 mb-5">
        {[
          { key: 'all', label: 'All Rooms', count: totalCount },
          { key: 'owned', label: 'Owned by Me', count: ownedCount },
          { key: 'joined', label: 'Joined Rooms', count: joinedCount },
        ].map((item) => {
          const isActive = activeFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveFilter(item.key);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                isActive
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300'
                  : 'text-[#6B7280] dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-[#2C2C2E] hover:text-[#111827] dark:hover:text-neutral-100'
              }`}
            >
              <span>{item.label}</span>
              <span className="font-mono text-[11px]">{item.count}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#E5E7EB] dark:border-[#2C2C2E] pt-4 mt-1">
        <p className="text-xs font-medium text-[#111827] dark:text-neutral-200 mb-2">
          Join Room
        </p>
        <form onSubmit={handleJoinRoom} className="flex items-center gap-1.5">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Room code"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-100 placeholder-gray-400 dark:placeholder-neutral-500 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
          <button
            type="submit"
            disabled={joining}
            className="px-3 py-1.5 text-xs font-medium text-[#111827] dark:text-neutral-100 bg-gray-100 dark:bg-[#2C2C2E] hover:bg-gray-200 dark:hover:bg-neutral-700 rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
          >
            {joining ? '...' : 'Join'}
          </button>
        </form>
      </div>

      <div className="mt-auto pt-4 space-y-2.5 border-t border-[#E5E7EB] dark:border-[#2C2C2E]">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[#6B7280] dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-[#2C2C2E] rounded-lg transition-colors cursor-pointer"
        >
          <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          {theme === 'light' ? (
            <Moon className="w-3.5 h-3.5" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          )}
        </button>

        {user && (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-full bg-teal-600 text-white flex items-center justify-center text-[11px] font-mono font-semibold shrink-0">
                {getInitials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#111827] dark:text-neutral-100 truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-[#6B7280] dark:text-neutral-400 truncate">
                  {user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 text-[#6B7280] dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-gray-100 dark:hover:bg-[#2C2C2E] rounded-lg transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F7F8FA] dark:bg-[#121212] text-[#111827] dark:text-neutral-100">
      <div className="md:hidden h-14 px-4 bg-white dark:bg-[#1C1C1E] border-b border-[#E5E7EB] dark:border-[#2C2C2E] flex items-center justify-between shrink-0">
        <Link to="/" className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
            <Code2 className="w-4 h-4" />
          </span>
          <span className="text-sm font-bold text-[#111827] dark:text-neutral-100">
            CodeRoom
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#2C2C2E] text-[#6B7280] dark:text-neutral-300 cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#2C2C2E] text-[#111827] dark:text-neutral-200 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </div>

      <aside className="hidden md:block w-64 shrink-0 bg-white dark:bg-[#1C1C1E] border-r border-[#E5E7EB] dark:border-[#2C2C2E] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-black/45 flex">
          <aside className="w-64 bg-white dark:bg-[#1C1C1E] border-r border-[#E5E7EB] dark:border-[#2C2C2E] h-full">
            {sidebarContent}
          </aside>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <main className="flex-1 min-w-0 p-6 md:p-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <h1 className="text-xl font-semibold tracking-tight text-[#111827] dark:text-neutral-100">
              Welcome back, {user?.name || 'Developer'}
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-[#6B7280] dark:text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rooms..."
                  className="w-full sm:w-52 pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-100 placeholder-gray-400 dark:placeholder-neutral-500 shadow-sm focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-100 shadow-sm focus:outline-none focus:border-teal-600"
              >
                <option value="newest">Newest</option>
                <option value="name">Name A–Z</option>
              </select>

              <div className="inline-flex items-center bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg p-0.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-teal-600 text-white'
                      : 'text-[#6B7280] dark:text-neutral-400 hover:text-[#111827] dark:hover:text-neutral-100'
                  }`}
                  title="Grid view"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-teal-600 text-white'
                      : 'text-[#6B7280] dark:text-neutral-400 hover:text-[#111827] dark:hover:text-neutral-100'
                  }`}
                  title="List view"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#6B7280] dark:text-neutral-400 mr-1">
              Quick start:
            </span>
            {QUICK_START_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => openCreateModal(chip.title, chip.language)}
                className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] text-[#111827] dark:text-neutral-200 hover:border-teal-500/60 hover:text-teal-700 dark:hover:text-teal-300 rounded-lg shadow-sm transition-colors cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <section>
            <h2 className="text-xs font-semibold text-[#6B7280] dark:text-neutral-400 mb-3">
              Your Rooms ({visibleRooms.length})
            </h2>

            {loading ? (
              <div className="py-16 text-center text-sm text-[#6B7280] dark:text-neutral-400">
                Loading rooms...
              </div>
            ) : visibleRooms.length === 0 ? (
              <div className="bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-xl p-8 text-center shadow-sm">
                <p className="text-sm font-medium text-[#111827] dark:text-neutral-100 mb-3">
                  {rooms.length === 0 ? 'No rooms yet.' : 'No matching rooms.'}
                </p>
                {rooms.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => openCreateModal('', 'javascript')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create Room
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveFilter('all');
                    }}
                    className="px-3.5 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 rounded-lg cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {visibleRooms.map((room) => {
                  const langPill =
                    LANGUAGE_PILLS[room.language] ||
                    'bg-gray-100 text-gray-700 border-gray-200 dark:bg-[#2C2C2E] dark:text-neutral-300 dark:border-[#3A3A3C]';
                  const memberCount = 1 + (room.members?.length || 0);

                  return (
                    <div
                      key={room._id}
                      className="flex flex-col justify-between min-h-[175px] p-5 rounded-xl bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] shadow-sm hover:shadow-md hover:border-teal-500/50 transition-all"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#111827] dark:text-neutral-100 truncate">
                            {room.title}
                          </h3>
                          <span
                            className={`shrink-0 px-2 py-0.5 text-[11px] font-mono border rounded-md ${
                              room.role === 'owner'
                                ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60'
                                : 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-[#2C2C2E] dark:text-neutral-300 dark:border-[#3A3A3C]'
                            }`}
                          >
                            {room.role}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-3.5">
                          <span
                            className={`px-2.5 py-1 text-xs font-mono border rounded-md ${langPill}`}
                          >
                            {room.language}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleCopyCode(room.roomCode)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-[#F7F8FA] dark:bg-[#121212] hover:bg-gray-100 dark:hover:bg-[#2C2C2E] border border-[#E5E7EB] dark:border-[#2C2C2E] text-[#111827] dark:text-neutral-200 rounded-md transition-colors cursor-pointer"
                            title="Copy room code"
                          >
                            <span>{room.roomCode}</span>
                            {copiedCode === room.roomCode ? (
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3 text-[#6B7280] dark:text-neutral-400" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#E5E7EB] dark:border-[#2C2C2E] pt-3 mt-4">
                        <span className="text-xs text-[#6B7280] dark:text-neutral-400 font-mono">
                          {new Date(room.updatedAt).toLocaleDateString()} · {memberCount}{' '}
                          {memberCount === 1 ? 'member' : 'members'}
                        </span>

                        <div className="flex items-center gap-2">
                          {room.role === 'owner' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRoom(room.roomCode)}
                              className="p-1.5 text-[#6B7280] dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                              title="Delete room"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <Link
                            to={`/room/${room.roomCode}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors"
                          >
                            Open
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleRooms.map((room) => {
                  const langPill =
                    LANGUAGE_PILLS[room.language] ||
                    'bg-gray-100 text-gray-700 border-gray-200 dark:bg-[#2C2C2E] dark:text-neutral-300 dark:border-[#3A3A3C]';
                  const memberCount = 1 + (room.members?.length || 0);

                  return (
                    <div
                      key={room._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] shadow-sm hover:shadow-md hover:border-teal-500/50 transition-all"
                    >
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <h3 className="text-sm font-semibold text-[#111827] dark:text-neutral-100 truncate">
                          {room.title}
                        </h3>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-mono border rounded-md ${
                            room.role === 'owner'
                              ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60'
                              : 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-[#2C2C2E] dark:text-neutral-300 dark:border-[#3A3A3C]'
                          }`}
                        >
                          {room.role}
                        </span>
                        <span className={`px-2 py-0.5 text-xs font-mono border rounded-md ${langPill}`}>
                          {room.language}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(room.roomCode)}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-mono bg-[#F7F8FA] dark:bg-[#121212] hover:bg-gray-100 dark:hover:bg-[#2C2C2E] border border-[#E5E7EB] dark:border-[#2C2C2E] text-[#111827] dark:text-neutral-200 rounded-md cursor-pointer"
                          title="Copy room code"
                        >
                          <span>{room.roomCode}</span>
                          {copiedCode === room.roomCode ? (
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-[#6B7280] dark:text-neutral-400" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span className="text-xs text-[#6B7280] dark:text-neutral-400 font-mono">
                          {new Date(room.updatedAt).toLocaleDateString()} · {memberCount}{' '}
                          {memberCount === 1 ? 'member' : 'members'}
                        </span>

                        {room.role === 'owner' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(room.roomCode)}
                            className="p-1.5 text-[#6B7280] dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                            title="Delete room"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <Link
                          to={`/room/${room.roomCode}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors"
                        >
                          Open
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      <CreateRoomModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={handleRoomCreated}
        initialTitle={modalDefaults.title}
        initialLanguage={modalDefaults.language}
      />
    </div>
  );
};

export default DashboardPage;
