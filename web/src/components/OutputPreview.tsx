import { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileCode2,
  GitCompare,
  ListOrdered,
  ShieldCheck,
  Sparkles,
  Trees,
} from 'lucide-react';
import { formatTokens, type Locale, TRANSLATIONS } from '../i18n/translations';
import type {
  CompressionMode,
  OutputFormat,
  PackResult,
  PromptRecipe,
  PromptRecipeId,
} from '../types';

interface OutputPreviewProps {
  packResult: PackResult | null;
  packing: boolean;
  selectedFilesCount: number;
  format: OutputFormat;
  onChangeFormat: (f: OutputFormat) => void;
  compression: CompressionMode;
  onChangeCompression: (c: CompressionMode) => void;
  includeTree: boolean;
  onToggleIncludeTree: () => void;
  includeLineNumbers: boolean;
  onToggleIncludeLineNumbers: () => void;
  includeGitDiff: boolean;
  onToggleIncludeGitDiff: () => void;
  isGitRepo: boolean;
  recipes: PromptRecipe[];
  promptRecipe: PromptRecipeId;
  onChangePromptRecipe: (r: PromptRecipeId) => void;
  customPrompt: string;
  onChangeCustomPrompt: (p: string) => void;
  onCopy: () => void;
  copied: boolean;
  onDownload: () => void;
  onOpenPresets: () => void;
  locale: Locale;
}

const PREVIEW_CHAR_LIMIT = 40_000;

export function OutputPreview({
  packResult,
  packing,
  selectedFilesCount,
  format,
  onChangeFormat,
  compression,
  onChangeCompression,
  includeTree,
  onToggleIncludeTree,
  includeLineNumbers,
  onToggleIncludeLineNumbers,
  includeGitDiff,
  onToggleIncludeGitDiff,
  isGitRepo,
  recipes,
  promptRecipe,
  onChangePromptRecipe,
  customPrompt,
  onChangeCustomPrompt,
  onCopy,
  copied,
  onDownload,
  onOpenPresets,
  locale,
}: OutputPreviewProps) {
  const t = TRANSLATIONS[locale];
  const [showFull, setShowFull] = useState(false);

  const savedTokens = packResult?.stats.savedTokensByCompression ?? 0;
  const rawTokens = packResult?.stats.rawTokens ?? 0;
  const savedPct = rawTokens > 0 ? Math.round((savedTokens / rawTokens) * 100) : 0;

  const output = packResult?.output ?? '';
  const isTruncated = !showFull && output.length > PREVIEW_CHAR_LIMIT;
  const displayedOutput = isTruncated ? output.slice(0, PREVIEW_CHAR_LIMIT) : output;

  return (
    <div className="h-full flex flex-col min-h-0 p-4 gap-3">
      {/* Configuration Controls */}
      <div className="shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          {/* Format */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.formatLabel}
            </span>
            <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono">
              {(
                [
                  ['xml', 'XML'],
                  ['markdown', 'Markdown'],
                  ['json', 'JSON'],
                  ['plain', 'Plain'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => onChangeFormat(id)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    format === id
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Compression */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.compressionLabel}
            </span>
            <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
              {(
                [
                  ['none', t.compNone],
                  ['compact', t.compCompact],
                  ['outline', t.compOutline],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => onChangeCompression(mode)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    compression === mode
                      ? 'bg-cyan-600 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {savedTokens > 0 && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 tabular-nums">
                {t.savedTokens(formatTokens(savedTokens), savedPct)}
              </span>
            )}
          </div>
        </div>

        {/* Prompt Recipe & Checkboxes */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                {t.recipeLabel}
              </span>
              <select
                value={promptRecipe}
                onChange={(e) => onChangePromptRecipe(e.target.value as PromptRecipeId)}
                className="px-2 py-1 rounded-md text-xs bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {locale === 'zh' ? r.labelZh : r.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={onToggleIncludeTree}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition cursor-pointer ${
                includeTree
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              <Trees className="w-3.5 h-3.5" />
              {t.includeTree}
            </button>

            <button
              onClick={onToggleIncludeLineNumbers}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition cursor-pointer ${
                includeLineNumbers
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              {t.includeLineNumbers}
            </button>

            {isGitRepo && (
              <button
                onClick={onToggleIncludeGitDiff}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition cursor-pointer ${
                  includeGitDiff
                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-700 dark:text-cyan-300'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5" />
                {t.includeGitDiff}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenPresets}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              {t.savePreset}
            </button>
            <button
              onClick={onDownload}
              disabled={!packResult || selectedFilesCount === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              {t.download}
            </button>
            <button
              onClick={onCopy}
              disabled={!packResult || selectedFilesCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer disabled:opacity-40"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t.copied : t.copyContext}
            </button>
          </div>
        </div>

        {/* Custom Prompt input */}
        <input
          type="text"
          value={customPrompt}
          onChange={(e) => onChangeCustomPrompt(e.target.value)}
          placeholder={t.customPromptPlaceholder}
          className="w-full px-3 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
        />
      </div>

      {/* Live Output Preview Box */}
      <div className="flex-1 min-h-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 flex flex-col overflow-hidden">
        {/* Status strip */}
        <div className="shrink-0 px-3.5 py-2 border-b border-slate-800 bg-slate-900/90 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
              <FileCode2 className="w-3.5 h-3.5 text-emerald-400" />
              {packResult?.stats.packedFiles ?? 0} files
            </span>
            <span>
              <strong className="text-emerald-400">
                {formatTokens(packResult?.stats.totalTokens ?? 0)}
              </strong>{' '}
              tokens
            </span>
            <span>{(packResult?.stats.totalLines ?? 0).toLocaleString()} lines</span>
            <span>{(packResult?.stats.totalChars ?? 0).toLocaleString()} chars</span>
          </div>

          <div className="flex items-center gap-2">
            {(packResult?.stats.redactedSecretsCount ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <ShieldCheck className="w-3 h-3" />
                {packResult!.stats.redactedSecretsCount} redacted
              </span>
            )}
            {packing && <span className="text-cyan-400 animate-pulse">{t.generating}</span>}
          </div>
        </div>

        {/* Code surface */}
        <div className="flex-1 overflow-auto p-4">
          {selectedFilesCount === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              {t.emptySelectionPreview}
            </div>
          ) : (
            <>
              <pre className="font-mono text-[12px] leading-relaxed text-slate-200 whitespace-pre-wrap break-words">
                {displayedOutput}
              </pre>
              {isTruncated && (
                <div className="mt-4 p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                  <span>{t.previewTruncated(PREVIEW_CHAR_LIMIT, output.length)}</span>
                  <button
                    onClick={() => setShowFull(true)}
                    className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-400 font-medium cursor-pointer"
                  >
                    {t.showFullOutput}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
