import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';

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

const WorkspaceSidebar = ({
  activeUsers,
  messages,
  typingUsers,
  currentUserId,
  onSendMessage,
  onTyping,
}) => {
  const [draft, setDraft] = useState('');
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  const handleDraftChange = (e) => {
    const nextValue = e.target.value;
    setDraft(nextValue);

    if (!onTyping) {
      return;
    }

    if (nextValue.trim()) {
      onTyping(true);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        onTyping(false);
      }, 1500);
    } else {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      onTyping(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (onTyping) {
      onTyping(false);
    }
    onSendMessage(trimmed);
    setDraft('');
  };

  const typingText =
    typingUsers.length === 1
      ? `${typingUsers[0].name} is typing...`
      : typingUsers.length > 1
        ? `${typingUsers[0].name} and ${typingUsers.length - 1} other typing...`
        : '';

  return (
    <aside className="w-full lg:w-72 xl:w-80 bg-white dark:bg-[#1C1C1E] border-t lg:border-t-0 lg:border-l border-[#E5E7EB] dark:border-[#2C2C2E] flex flex-col min-h-0 h-full">
      <div className="p-3.5 border-b border-[#E5E7EB] dark:border-[#2C2C2E]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-semibold text-[#111827] dark:text-neutral-200">
            Active Users
          </span>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] text-[#6B7280] dark:text-neutral-300">
            {activeUsers.length}
          </span>
        </div>

        <div className="space-y-1.5 max-h-36 overflow-y-auto">
          {activeUsers.length === 0 ? (
            <p className="text-xs text-[#6B7280] dark:text-neutral-500">Connecting...</p>
          ) : (
            activeUsers.map((person) => (
              <div
                key={person.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full ${getAvatarColor(person.name)} text-white flex items-center justify-center text-[10px] font-mono font-semibold shrink-0`}
                  >
                    {getInitials(person.name)}
                  </span>
                  <span className="text-[#111827] dark:text-neutral-200 truncate">
                    {person.name}
                    {person.id === currentUserId ? ' (you)' : ''}
                  </span>
                </div>
                <span
                  className={`shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                    person.role === 'owner'
                      ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60'
                      : 'bg-white text-gray-600 border-gray-200 dark:bg-[#1C1C1E] dark:text-neutral-400 dark:border-[#2C2C2E]'
                  }`}
                >
                  {person.role}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-3.5 py-2.5 border-b border-[#E5E7EB] dark:border-[#2C2C2E] text-xs font-semibold text-[#111827] dark:text-neutral-200">
          Room Chat
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {messages.length === 0 ? (
            <p className="text-xs text-[#6B7280] dark:text-neutral-500 text-center py-6">
              No messages yet.
            </p>
          ) : (
            messages.map((msg) => {
              const isSelf = msg.sender?.id === currentUserId;
              const senderName = msg.sender?.name || 'User';
              return (
                <div
                  key={msg.id}
                  className={`rounded-xl p-2.5 border text-xs ${
                    isSelf
                      ? 'bg-teal-50 border-teal-200 dark:bg-teal-950/40 dark:border-teal-800/60'
                      : 'bg-[#F7F8FA] border-[#E5E7EB] dark:bg-[#242426] dark:border-[#2C2C2E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full ${getAvatarColor(senderName)} text-white flex items-center justify-center text-[9px] font-mono font-semibold shrink-0`}
                      >
                        {getInitials(senderName)}
                      </span>
                      <span className="font-medium text-[#111827] dark:text-neutral-100 truncate">
                        {senderName}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[#6B7280] dark:text-neutral-400 shrink-0">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-[#111827] dark:text-neutral-200 whitespace-pre-wrap break-words leading-relaxed">
                    {msg.message}
                  </p>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {typingText && (
          <div className="px-3.5 py-1 text-[11px] text-teal-600 dark:text-teal-400 font-medium">
            {typingText}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-[#E5E7EB] dark:border-[#2C2C2E] flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={handleDraftChange}
            placeholder="Message room..."
            maxLength={1000}
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-100 placeholder-gray-400 dark:placeholder-neutral-500 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="p-2 text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
            title="Send message"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </aside>
  );
};

export default WorkspaceSidebar;
