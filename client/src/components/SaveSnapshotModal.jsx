import { useState } from 'react';
import { X } from 'lucide-react';

const SaveSnapshotModal = ({ isOpen, onClose, onSave, saving }) => {
  const [label, setLabel] = useState('');

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await onSave(label.trim() || 'Manual snapshot');
    if (ok) {
      setLabel('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 dark:bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-2xl shadow-lg">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#2C2C2E]">
          <h2 className="text-sm font-semibold text-[#111827] dark:text-neutral-100">
            Save Version Snapshot
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#6B7280] dark:text-neutral-400 hover:text-[#111827] dark:hover:text-neutral-100 rounded-lg hover:bg-gray-100 dark:hover:bg-[#2C2C2E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111827] dark:text-neutral-300 mb-1.5">
              Snapshot Label
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Working auth logic"
              maxLength={80}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg text-[#111827] dark:text-neutral-100 placeholder-gray-400 dark:placeholder-neutral-500 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-[#111827] dark:text-neutral-200 bg-gray-100 dark:bg-[#2C2C2E] hover:bg-gray-200 dark:hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Snapshot'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SaveSnapshotModal;
