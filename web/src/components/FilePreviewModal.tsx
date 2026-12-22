import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface FilePreviewModalProps {
  filePath: string | null;
  redactEnabled: boolean;
  onClose: () => void;
}

export function FilePreviewModal({ filePath, redactEnabled, onClose }: FilePreviewModalProps) {
  const [content, setContent] = useState<string>('');
  const [findingsCount, setFindingsCount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!filePath) return;
    setLoading(true);
    fetch(`/api/file?path=${encodeURIComponent(filePath)}&redact=${redactEnabled ? '1' : '0'}`)
      .then((r) => r.json())
      .then((data: { content?: string; findingsCount?: number }) => {
        setContent(data.content ?? '');
        setFindingsCount(data.findingsCount ?? 0);
      })
      .catch(() => setContent('Failed to load file preview.'))
      .finally(() => setLoading(false));
  }, [filePath, redactEnabled]);

  if (!filePath) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[82vh] rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-semibold text-slate-100 truncate">
              {filePath}
            </span>
            {redactEnabled && findingsCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                {findingsCount} secret(s) redacted
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {loading ? (
            <div className="text-xs font-mono text-slate-400">Loading...</div>
          ) : (
            <pre className="font-mono text-xs leading-relaxed text-slate-200 whitespace-pre">
              {content}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
