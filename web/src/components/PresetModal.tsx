import { useState } from 'react';
import { Bookmark, Play, Plus, Trash2, X } from 'lucide-react';
import { type Locale, TRANSLATIONS } from '../i18n/translations';
import type { SavedPreset } from '../types';

interface PresetModalProps {
  open: boolean;
  onClose: () => void;
  presets: SavedPreset[];
  onSavePreset: (name: string, description: string) => Promise<void>;
  onApplyPreset: (preset: SavedPreset) => void;
  onDeletePreset: (name: string) => Promise<void>;
  locale: Locale;
}

export function PresetModal({
  open,
  onClose,
  presets,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  locale,
}: PresetModalProps) {
  const t = TRANSLATIONS[locale];
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSavePreset(name.trim(), description.trim());
      setName('');
      setDescription('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Bookmark className="w-4 h-4 text-indigo-500" />
            {t.presetModalTitle}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Save new */}
          <div className="space-y-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.presetNamePlaceholder}
              className="w-full px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.presetDescPlaceholder}
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                onClick={handleSave}
                disabled={!name.trim() || saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 transition cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.saveCurrentAsPreset}
              </button>
            </div>
          </div>

          {/* Saved list */}
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {presets.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center leading-relaxed">
                {t.noPresetsYet}
              </p>
            ) : (
              presets.map((preset) => (
                <div
                  key={preset.name}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      {preset.name}
                      {preset.files && (
                        <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {preset.files.length} files
                        </span>
                      )}
                      {preset.format && (
                        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                          {preset.format}
                        </span>
                      )}
                    </div>
                    {preset.description && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {preset.description}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        onApplyPreset(preset);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      {t.loadPreset}
                    </button>
                    <button
                      onClick={() => onDeletePreset(preset.name)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      title={t.deletePreset}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
