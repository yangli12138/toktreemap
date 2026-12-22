import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { type Locale, TRANSLATIONS } from '../i18n/translations';
import type { SecretFinding, SecretRuleMeta, SecretSeverity } from '../types';

interface SecretAuditViewProps {
  secrets: SecretFinding[];
  secretRules: SecretRuleMeta[];
  redactEnabled: boolean;
  onToggleRedactEnabled: () => void;
  disabledRuleIds: Set<string>;
  onToggleRule: (ruleId: string) => void;
  disabledFindingIds: Set<string>;
  onToggleFinding: (findingId: string) => void;
  customPatterns: string[];
  onAddCustomPattern: (pattern: string) => void;
  onRemoveCustomPattern: (pattern: string) => void;
  selectedFiles: Set<string>;
  locale: Locale;
}

export function SecretAuditView({
  secrets,
  redactEnabled,
  onToggleRedactEnabled,
  disabledRuleIds,
  onToggleRule,
  disabledFindingIds,
  onToggleFinding,
  customPatterns,
  onAddCustomPattern,
  onRemoveCustomPattern,
  selectedFiles,
  locale,
}: SecretAuditViewProps) {
  const t = TRANSLATIONS[locale];
  const [severityFilter, setSeverityFilter] = useState<'all' | SecretSeverity>('all');
  const [regexInput, setRegexInput] = useState('');
  const [regexError, setRegexError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const res = { all: secrets.length, critical: 0, high: 0, medium: 0 };
    for (const s of secrets) res[s.severity] += 1;
    return res;
  }, [secrets]);

  const filtered = useMemo(() => {
    if (severityFilter === 'all') return secrets;
    return secrets.filter((s) => s.severity === severityFilter);
  }, [secrets, severityFilter]);

  const triggeredRules = useMemo(() => {
    const map = new Map<string, { id: string; name: string; severity: SecretSeverity; count: number }>();
    for (const s of secrets) {
      const existing = map.get(s.ruleId);
      if (existing) existing.count += 1;
      else map.set(s.ruleId, { id: s.ruleId, name: s.ruleName, severity: s.severity, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [secrets]);

  const handleAddPattern = () => {
    const trimmed = regexInput.trim();
    if (!trimmed) return;
    try {
      new RegExp(trimmed);
      onAddCustomPattern(trimmed);
      setRegexInput('');
      setRegexError(null);
    } catch {
      setRegexError('Invalid regular expression');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      {/* Top Shield Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              redactEnabled
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-500/15 text-rose-500'
            }`}
          >
            {redactEnabled ? (
              <ShieldCheck className="w-6 h-6" />
            ) : (
              <ShieldOff className="w-6 h-6" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.shieldTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t.shieldSubtitle}
            </p>
          </div>
        </div>

        <button
          onClick={onToggleRedactEnabled}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer border ${
            redactEnabled
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
              : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 border-rose-500/40'
          }`}
        >
          {redactEnabled ? t.shieldMasterOn : t.shieldMasterOff}
        </button>
      </div>

      {/* Custom Regex Redactor */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5 space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            value={regexInput}
            onChange={(e) => {
              setRegexInput(e.target.value);
              setRegexError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddPattern();
            }}
            placeholder={t.customRegexPlaceholder}
            className="flex-1 px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
          />
          <button
            onClick={handleAddPattern}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 text-white transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.addRegex}
          </button>
        </div>
        {regexError && <p className="text-xs text-rose-500">{regexError}</p>}
        {customPatterns.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {customPatterns.map((pat) => (
              <span
                key={pat}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-indigo-500/12 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 font-mono text-[11px]"
              >
                /{pat}/g
                <button
                  onClick={() => onRemoveCustomPattern(pat)}
                  className="hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Findings Section */}
      {secrets.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
            {t.noSecretsFound}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Severity filter & Triggered rule chips */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['all', `${t.sevAll} (${counts.all})`],
                  ['critical', `${t.sevCritical} (${counts.critical})`],
                  ['high', `${t.sevHigh} (${counts.high})`],
                  ['medium', `${t.sevMedium} (${counts.medium})`],
                ] as const
              ).map(([sev, label]) => (
                <button
                  key={sev}
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer border ${
                    severityFilter === sev
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-transparent'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {triggeredRules.map((rule) => {
                const disabled = disabledRuleIds.has(rule.id);
                return (
                  <button
                    key={rule.id}
                    onClick={() => onToggleRule(rule.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono border transition cursor-pointer ${
                      disabled
                        ? 'bg-slate-100 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800 line-through'
                        : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {rule.name} ({rule.count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Finding Cards */}
          <div className="space-y-2.5">
            {filtered.map((finding) => {
              const ruleOff = disabledRuleIds.has(finding.ruleId);
              const itemOff = disabledFindingIds.has(finding.id);
              const activelyRedacted = redactEnabled && !ruleOff && !itemOff;
              const inSelection = selectedFiles.has(finding.filePath);

              const sevStyle =
                finding.severity === 'critical'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                  : finding.severity === 'high'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
                    : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30';

              return (
                <div
                  key={finding.id}
                  className={`rounded-xl border p-3.5 transition ${
                    activelyRedacted
                      ? 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/70 dark:border-slate-800/50 opacity-70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${sevStyle}`}
                      >
                        {finding.severity}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {finding.ruleName}
                      </span>
                      <span className="font-mono text-xs text-cyan-600 dark:text-cyan-400 truncate">
                        {finding.filePath}:{finding.line}
                      </span>
                      {!inSelection && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400">
                          unselected
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => onToggleFinding(finding.id)}
                      disabled={!redactEnabled || ruleOff}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer disabled:opacity-40 ${
                        activelyRedacted
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {activelyRedacted ? (
                        <>
                          <ShieldAlert className="w-3 h-3" />
                          {t.redacting}
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3" />
                          {t.ignored}
                        </>
                      )}
                    </button>
                  </div>

                  <div className="rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 px-3 py-2 font-mono text-[11.5px] text-slate-700 dark:text-slate-300 overflow-x-auto flex items-center justify-between gap-3">
                    <code className="truncate">{finding.linePreview}</code>
                    <span className="shrink-0 text-[10.5px] px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
                      → {finding.placeholder}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
