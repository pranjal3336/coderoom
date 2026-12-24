import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api/axios';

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

const CreateRoomModal = ({
  isOpen,
  onClose,
  onCreated,
  initialTitle = '',
  initialLanguage = 'javascript',
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [language, setLanguage] = useState(initialLanguage);
  const [isPublic, setIsPublic] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTitle(initialTitle);
      setLanguage(initialLanguage || 'javascript');
      setIsPublic(false);
    }
  }, [isOpen, initialTitle, initialLanguage]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter a room title');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/rooms', {
        title: title.trim(),
        language,
        isPublic,
      });
      toast.success('Room created');
      setTitle('');
      setLanguage('javascript');
      setIsPublic(false);
      onCreated({ ...data.room, role: data.role });
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not create room');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 dark:bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-2xl shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB] dark:border-[#2C2C2E]">
          <h2 className="text-sm font-semibold text-[#111827] dark:text-neutral-100">
            Create Room
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#6B7280] dark:text-neutral-400 hover:text-[#111827] dark:hover:text-neutral-100 rounded-lg hover:bg-gray-100 dark:hover:bg-[#2C2C2E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111827] dark:text-neutral-300 mb-1.5">
              Room Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. DSA Practice"
              maxLength={100}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-100 placeholder-gray-400 dark:placeholder-neutral-500 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111827] dark:text-neutral-300 mb-1.5">
              Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-100 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#6B7280] dark:text-neutral-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="rounded border-gray-300 dark:border-[#2C2C2E] accent-teal-600"
            />
            Allow read-only access to anyone with the link
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-[#111827] dark:text-neutral-200 bg-gray-100 dark:bg-[#2C2C2E] hover:bg-gray-200 dark:hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateRoomModal;
