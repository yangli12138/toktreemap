import {
  Bookmark,
  Check,
  Copy,
  GitBranch,
  Globe,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sun,
} from 'lucide-react';
import { formatTokens, type Locale, TRANSLATIONS } from '../i18n/translations';
import type { LlmModelSpec, RepoScanResult } from '../types';

interface HeaderProps {
  scan: RepoScanResult;
  models: LlmModelSpec[];
  selectedModelId: string;
  onSelectModel: (id: string) => void;
  selectedTokens: number;
  selectedFilesCount: number;
  redactEnabled: boolean;
  activeRedactionsInSelection: number;
  locale: Locale;
  onToggleLocale: () => void;
  dark: boolean;
  onToggleDark: () => void;
  onRescan: () => void;
  rescanning: boolean;
  onCopyContext: () => void;
  copied: boolean;
  copying: boolean;
  onOpenSecrets: () => void;
  onOpenPresets: () => void;
}

export function Header({
  scan,
  models,
  selectedModelId,
  onSelectModel,
  selectedTokens,
  selectedFilesCount,
  redactEnabled,
  activeRedactionsInSelection,
  locale,
  onToggleLocale,
  dark,
  onToggleDark,
  onRescan,
  rescanning,
  onCopyContext,
  copied,
  copying,
  onOpenSecrets,
  onOpenPresets,
}: HeaderProps) {
  const t = TRANSLATIONS[locale];
  const model = models.find((m) => m.id === selectedModelId) ?? models[0];
  const ratio = model ? selectedTokens / model.contextWindow : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  const rawPct = Math.round(ratio * 100);
  const cost = model ? (selectedTokens / 1_000_000) * model.inputCostPerMillion : 0;

  const meterColor =
    ratio > 1
      ? 'bg-rose-500'
      : ratio > 0.78
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  return (
    <header className="h-14 shrink-0 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-slate-950/95 backdrop-blur px-4 flex items-center justify-between gap-3 z-20">
      {/* Left: Brand & Repo Identity */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-slate-900 border border-slate-700/80 grid grid-cols-2 gap-0.5 p-1 shadow-sm">
            <span className="rounded-[2px] bg-emerald-400" />
            <span className="rounded-[2px] bg-cyan-400" />
            <span className="rounded-[2px] bg-amber-400" />
            <span className="rounded-[2px] bg-indigo-400" />
          </div>
          <div className="leading-tight">
            <div className="font-bold tracking-tight text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              TokTreemap
              <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                LOCAL
              </span>
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
            {scan.repoName}
          </span>
          {scan.git.branch && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 shrink-0">
              <GitBranch className="w-3 h-3 text-cyan-500" />
              {scan.git.branch}
            </span>
          )}
          <button
            onClick={onRescan}
            disabled={rescanning}
            title={t.rescan}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rescanning ? 'animate-spin text-emerald-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Center: Live LLM Token Budget Bar */}
      <div className="hidden lg:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 min-w-[390px]">
        <select
          aria-label="Target LLM Model"
          value={selectedModelId}
          onChange={(e) => onSelectModel(e.target.value)}
          className="text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer pr-1 shrink-0"
        >
          {models.map((m) => (
            <option key={m.id} value={m.id} className="bg-white dark:bg-slate-900">
              {m.name}
            </option>
          ))}
        </select>

        <div className="flex-1 min-w-[185px]">
          <div className="flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums mb-1 whitespace-nowrap">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {formatTokens(selectedTokens)}
              <span className="text-slate-400 dark:text-slate-500 font-normal">
                {' '}/ {model ? formatTokens(model.contextWindow) : '—'}
              </span>
            </span>
            <span
              className={
                ratio > 1
                  ? 'text-rose-500 font-semibold'
                  : ratio > 0.78
                    ? 'text-amber-500 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
              }
            >
              {rawPct}% · ~${cost.toFixed(cost < 0.01 ? 4 : 3)}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${meterColor}`}
              style={{ width: `${Math.max(selectedTokens > 0 ? 2 : 0, pct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Right: Shield Status + Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenSecrets}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
            !redactEnabled && activeRedactionsInSelection > 0
              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40 animate-pulse'
              : activeRedactionsInSelection > 0
                ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/15'
          }`}
        >
          {!redactEnabled && activeRedactionsInSelection > 0 ? (
            <ShieldOff className="w-3.5 h-3.5" />
          ) : activeRedactionsInSelection > 0 ? (
            <ShieldAlert className="w-3.5 h-3.5" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5" />
          )}
          <span className="hidden md:inline tabular-nums">
            {!redactEnabled && activeRedactionsInSelection > 0
              ? t.secretsUnprotected(activeRedactionsInSelection)
              : activeRedactionsInSelection > 0
                ? t.secretsRedacted(activeRedactionsInSelection)
                : t.secretsClean}
          </span>
        </button>

        <button
          onClick={onOpenPresets}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <Bookmark className="w-3.5 h-3.5 text-indigo-500" />
          <span className="hidden xl:inline">{t.presets}</span>
          {scan.presets.length > 0 && (
            <span className="text-[10px] font-mono px-1 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              {scan.presets.length}
            </span>
          )}
        </button>

        <button
          onClick={onToggleLocale}
          title="Switch Language / 切换中英文"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-mono font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5" />
          {locale === 'en' ? '中' : 'EN'}
        </button>

        <button
          onClick={onToggleDark}
          title="Toggle Theme"
          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition cursor-pointer"
        >
          {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          onClick={onCopyContext}
          disabled={selectedFilesCount === 0 || copying}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            copied
              ? 'bg-emerald-500 text-white'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? t.copied : t.copyContext}</span>
          {!copied && selectedFilesCount > 0 && (
            <span className="hidden sm:inline font-mono text-[11px] bg-black/20 px-1.5 py-0.5 rounded tabular-nums">
              {formatTokens(selectedTokens)}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
