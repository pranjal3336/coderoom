import { RotateCcw, X } from 'lucide-react';

const VersionHistoryDrawer = ({
  isOpen,
  onClose,
  versions,
  loading,
  canEdit,
  restoringId,
  onRestore,
}) => {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 dark:bg-black/70 flex justify-end">
      <div className="w-full max-w-md bg-white dark:bg-[#1C1C1E] border-l border-[#E5E7EB] dark:border-[#2C2C2E] h-full flex flex-col shadow-xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#2C2C2E]">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#111827] dark:text-neutral-100">
              Version History
            </h2>
            <span className="text-xs font-mono text-[#6B7280] dark:text-neutral-400">
              ({versions.length}/20)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#6B7280] dark:text-neutral-400 hover:text-[#111827] dark:hover:text-neutral-100 rounded-lg hover:bg-gray-100 dark:hover:bg-[#2C2C2E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="text-center py-10 text-xs text-[#6B7280] dark:text-neutral-400">
              Loading snapshots...
            </div>
          ) : versions.length === 0 ? (
            <div className="bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-xl p-6 text-center">
              <p className="text-xs text-[#6B7280] dark:text-neutral-400">
                No snapshots saved yet.
              </p>
            </div>
          ) : (
            versions.map((version) => (
              <div
                key={version._id}
                className="bg-[#F7F8FA] dark:bg-[#121212] border border-[#E5E7EB] dark:border-[#2C2C2E] hover:border-teal-500/50 rounded-xl p-3.5 space-y-2.5 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111827] dark:text-neutral-100 truncate">
                      {version.label || 'Manual snapshot'}
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-neutral-400 mt-0.5">
                      Saved by {version.savedBy?.name || 'Unknown'}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 text-[11px] font-mono bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60 rounded-md">
                    {version.language}
                  </span>
                </div>

                <div className="text-[11px] font-mono text-[#111827] dark:text-neutral-300 bg-white dark:bg-[#1C1C1E] border border-[#E5E7EB] dark:border-[#2C2C2E] rounded-lg px-2.5 py-1.5 truncate">
                  {(version.code || '').split('\n')[0] || '(empty file)'}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-mono text-[#6B7280] dark:text-neutral-400">
                    {new Date(version.createdAt).toLocaleString()}
                  </span>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onRestore(version._id)}
                      disabled={restoringId === version._id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {restoringId === version._id ? 'Restoring...' : 'Restore'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default VersionHistoryDrawer;
