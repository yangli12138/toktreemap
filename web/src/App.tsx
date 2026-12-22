import { useCallback, useEffect, useMemo, useState } from 'react';
import { Code2, LayoutGrid, Shield } from 'lucide-react';
import { FilePreviewModal } from './components/FilePreviewModal';
import { FileTree } from './components/FileTree';
import { Header } from './components/Header';
import { OutputPreview } from './components/OutputPreview';
import { PresetModal } from './components/PresetModal';
import { SecretAuditView } from './components/SecretAuditView';
import { TreemapView } from './components/TreemapView';
import { type Locale, TRANSLATIONS } from './i18n/translations';
import type {
  CompressionMode,
  LlmModelSpec,
  OutputFormat,
  PackResult,
  PromptRecipe,
  PromptRecipeId,
  RepoScanResult,
  SavedPreset,
  ScanApiResponse,
  SecretRuleMeta,
} from './types';

type ActiveTab = 'treemap' | 'secrets' | 'preview';

function detectInitialLocale(): Locale {
  const saved = localStorage.getItem('toktreemap-locale');
  if (saved === 'en' || saved === 'zh') return saved;
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function App() {
  const [scan, setScan] = useState<RepoScanResult | null>(null);
  const [models, setModels] = useState<LlmModelSpec[]>([]);
  const [recipes, setRecipes] = useState<PromptRecipe[]>([]);
  const [secretRules, setSecretRules] = useState<SecretRuleMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [rescanning, setRescanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // User workspace state
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(() => new Set());
  const [focusedFile, setFocusedFile] = useState<string | null>(null);
  const [previewFilePath, setPreviewFilePath] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('treemap');
  const [selectedModelId, setSelectedModelId] = useState('claude-sonnet');
  const [presetModalOpen, setPresetModalOpen] = useState(false);

  // Pack options
  const [format, setFormat] = useState<OutputFormat>('xml');
  const [compression, setCompression] = useState<CompressionMode>('none');
  const [redactEnabled, setRedactEnabled] = useState(true);
  const [disabledRuleIds, setDisabledRuleIds] = useState<Set<string>>(() => new Set());
  const [disabledFindingIds, setDisabledFindingIds] = useState<Set<string>>(() => new Set());
  const [customPatterns, setCustomPatterns] = useState<string[]>([]);
  const [includeTree, setIncludeTree] = useState(true);
  const [includeLineNumbers, setIncludeLineNumbers] = useState(false);
  const [includeGitDiff, setIncludeGitDiff] = useState(false);
  const [promptRecipe, setPromptRecipe] = useState<PromptRecipeId>('none');
  const [customPrompt, setCustomPrompt] = useState('');

  // Pack result & clipboard state
  const [packResult, setPackResult] = useState<PackResult | null>(null);
  const [packing, setPacking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // UI Preferences
  const [locale, setLocale] = useState<Locale>(detectInitialLocale);
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('toktreemap-theme');
    return saved ? saved === 'dark' : true;
  });

  const t = TRANSLATIONS[locale];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('toktreemap-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('toktreemap-locale', locale);
  }, [locale]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  const fetchScan = useCallback(async (refresh = false) => {
    if (refresh) setRescanning(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/scan${refresh ? '?refresh=1' : ''}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ScanApiResponse;
      setScan(data.scan);
      setModels(data.models);
      setRecipes(data.recipes);
      setSecretRules(data.secretRules);
      setSelectedFiles((prev) => {
        if (!refresh || prev.size === 0) {
          return new Set(data.scan.files.map((f) => f.path));
        }
        const existingSet = new Set(data.scan.files.map((f) => f.path));
        return new Set([...prev].filter((p) => existingSet.has(p)));
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to local TokTreemap server');
    } finally {
      setLoading(false);
      setRescanning(false);
    }
  }, []);

  useEffect(() => {
    fetchScan(false);
  }, [fetchScan]);

  const fileMap = useMemo(() => {
    const map = new Map<string, RepoScanResult['files'][number]>();
    for (const f of scan?.files ?? []) map.set(f.path, f);
    return map;
  }, [scan]);

  const selectedTokens = useMemo(() => {
    if (packResult && activeTab === 'preview' && compression !== 'none') {
      return packResult.stats.totalTokens;
    }
    let total = 0;
    for (const p of selectedFiles) {
      total += fileMap.get(p)?.tokens ?? 0;
    }
    return total;
  }, [selectedFiles, fileMap, packResult, activeTab, compression]);

  const activeSecretsInSelection = useMemo(() => {
    if (!scan) return 0;
    let count = 0;
    for (const s of scan.secrets) {
      if (!selectedFiles.has(s.filePath)) continue;
      if (disabledRuleIds.has(s.ruleId) || disabledFindingIds.has(s.id)) continue;
      count += 1;
    }
    return count;
  }, [scan, selectedFiles, disabledRuleIds, disabledFindingIds]);

  const requestPack = useCallback(async (): Promise<PackResult | null> => {
    if (selectedFiles.size === 0) {
      setPackResult(null);
      return null;
    }
    setPacking(true);
    try {
      const res = await fetch('/api/pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: Array.from(selectedFiles),
          format,
          compression,
          redact: redactEnabled,
          disabledRuleIds: Array.from(disabledRuleIds),
          disabledFindingIds: Array.from(disabledFindingIds),
          customRedactPatterns: customPatterns,
          includeTree,
          includeLineNumbers,
          includeGitDiff,
          promptRecipe,
          customPrompt,
        }),
      });
      if (!res.ok) throw new Error(`Pack failed: ${res.status}`);
      const data = (await res.json()) as PackResult;
      setPackResult(data);
      return data;
    } catch {
      return null;
    } finally {
      setPacking(false);
    }
  }, [
    selectedFiles,
    format,
    compression,
    redactEnabled,
    disabledRuleIds,
    disabledFindingIds,
    customPatterns,
    includeTree,
    includeLineNumbers,
    includeGitDiff,
    promptRecipe,
    customPrompt,
  ]);

  // Auto-refresh live pack preview whenever viewing preview tab or pack options change
  useEffect(() => {
    if (activeTab !== 'preview') return;
    const timer = setTimeout(() => {
      void requestPack();
    }, 120);
    return () => clearTimeout(timer);
  }, [activeTab, requestPack]);

  // Selection mutators
  const toggleFile = useCallback((path: string) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const toggleDir = useCallback(
    (dirPath: string) => {
      if (!scan) return;
      const prefix = dirPath ? dirPath + '/' : '';
      const inDir = scan.files
        .filter((f) => (dirPath ? f.path.startsWith(prefix) : true))
        .map((f) => f.path);
      setSelectedFiles((prev) => {
        const next = new Set(prev);
        const allIn = inDir.every((p) => next.has(p));
        for (const p of inDir) {
          if (allIn) next.delete(p);
          else next.add(p);
        }
        return next;
      });
    },
    [scan],
  );

  const toggleLanguage = useCallback(
    (language: string) => {
      if (!scan) return;
      const matching = scan.files.filter((f) => f.language === language).map((f) => f.path);
      setSelectedFiles((prev) => {
        const next = new Set(prev);
        const allIn = matching.every((p) => next.has(p));
        for (const p of matching) {
          if (allIn) next.delete(p);
          else next.add(p);
        }
        return next;
      });
    },
    [scan],
  );

  const expandDeps = useCallback(
    async (filePath: string) => {
      try {
        const res = await fetch('/api/deps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ files: [filePath], depth: 2, direction: 'both' }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { files: string[] };
        setSelectedFiles((prev) => {
          const next = new Set(prev);
          let added = 0;
          for (const p of data.files) {
            if (!next.has(p)) {
              next.add(p);
              added += 1;
            }
          }
          showToast(
            locale === 'zh'
              ? `已自动追加 ${added} 个关联依赖文件`
              : `Added ${added} related dependency file(s)`,
          );
          return next;
        });
      } catch {
        // Ignore network errors
      }
    },
    [locale, showToast],
  );

  const copyPackedContext = useCallback(async () => {
    if (selectedFiles.size === 0) return;
    setCopying(true);
    try {
      const result = await requestPack();
      if (!result) return;
      let ok = false;
      try {
        await navigator.clipboard.writeText(result.output);
        ok = true;
      } catch {
        // Fallback to host OS clipboard endpoint
        const res = await fetch('/api/copy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: result.output }),
        });
        const data = (await res.json()) as { copied?: boolean };
        ok = Boolean(data.copied);
      }

      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
        showToast(
          locale === 'zh'
            ? `已复制 ${result.stats.packedFiles} 个文件 (${result.stats.totalTokens.toLocaleString()} tokens)`
            : `Copied ${result.stats.packedFiles} files (${result.stats.totalTokens.toLocaleString()} tokens)`,
        );
      }
    } finally {
      setCopying(false);
    }
  }, [selectedFiles.size, requestPack, locale, showToast]);

  const downloadPackedContext = useCallback(async () => {
    const result = packResult ?? (await requestPack());
    if (!result || !scan) return;
    const ext =
      result.format === 'xml'
        ? 'xml'
        : result.format === 'markdown'
          ? 'md'
          : result.format === 'json'
            ? 'json'
            : 'txt';
    const blob = new Blob([result.output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scan.repoName}-context.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }, [packResult, requestPack, scan]);

  const handleSavePreset = async (name: string, description: string) => {
    const preset: SavedPreset = {
      name,
      description: description || undefined,
      files: Array.from(selectedFiles),
      format,
      compression,
      redact: redactEnabled,
      includeTree,
      includeLineNumbers,
      includeGitDiff,
      promptRecipe,
      customPrompt: customPrompt || undefined,
    };
    const res = await fetch('/api/presets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preset),
    });
    if (res.ok) {
      const data = (await res.json()) as { presets: SavedPreset[] };
      setScan((prev) => (prev ? { ...prev, presets: data.presets } : prev));
      showToast(locale === 'zh' ? `已保存预设「${name}」` : `Saved preset "${name}"`);
    }
  };

  const handleDeletePreset = async (name: string) => {
    const res = await fetch(`/api/presets?name=${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = (await res.json()) as { presets: SavedPreset[] };
      setScan((prev) => (prev ? { ...prev, presets: data.presets } : prev));
    }
  };

  const handleApplyPreset = (preset: SavedPreset) => {
    if (preset.files) {
      setSelectedFiles(new Set(preset.files.filter((p) => fileMap.has(p))));
    }
    if (preset.format) setFormat(preset.format);
    if (preset.compression) setCompression(preset.compression);
    if (typeof preset.redact === 'boolean') setRedactEnabled(preset.redact);
    if (typeof preset.includeTree === 'boolean') setIncludeTree(preset.includeTree);
    if (typeof preset.includeLineNumbers === 'boolean')
      setIncludeLineNumbers(preset.includeLineNumbers);
    if (typeof preset.includeGitDiff === 'boolean') setIncludeGitDiff(preset.includeGitDiff);
    if (preset.promptRecipe) setPromptRecipe(preset.promptRecipe);
    if (typeof preset.customPrompt === 'string') setCustomPrompt(preset.customPrompt);
    showToast(
      locale === 'zh' ? `已应用预设「${preset.name}」` : `Applied preset "${preset.name}"`,
    );
  };

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-300 gap-3">
        <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 grid grid-cols-2 gap-1 p-1.5 animate-pulse">
          <span className="rounded-[2px] bg-emerald-400" />
          <span className="rounded-[2px] bg-cyan-400" />
          <span className="rounded-[2px] bg-amber-400" />
          <span className="rounded-[2px] bg-indigo-400" />
        </div>
        <p className="text-xs font-mono text-slate-400">{t.loadingRepo}</p>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950 text-slate-200 p-6">
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-rose-500/5 p-6 text-center space-y-3">
          <h1 className="text-sm font-bold text-rose-400">Connection Error</h1>
          <p className="text-xs font-mono text-slate-400">{error}</p>
          <button
            onClick={() => fetchScan(true)}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const gitChangedCount = scan.files.filter((f) => f.isGitChanged).length;
  const secretsFilesCount = scan.files.filter((f) => f.secretsCount > 0).length;

  return (
    <div className="h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      <Header
        scan={scan}
        models={models}
        selectedModelId={selectedModelId}
        onSelectModel={setSelectedModelId}
        selectedTokens={selectedTokens}
        selectedFilesCount={selectedFiles.size}
        redactEnabled={redactEnabled}
        activeRedactionsInSelection={activeSecretsInSelection}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'en' ? 'zh' : 'en'))}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        onRescan={() => fetchScan(true)}
        rescanning={rescanning}
        onCopyContext={copyPackedContext}
        copied={copied}
        copying={copying}
        onOpenSecrets={() => setActiveTab('secrets')}
        onOpenPresets={() => setPresetModalOpen(true)}
      />

      <div className="flex-1 flex min-h-0">
        <FileTree
          tree={scan.tree}
          files={scan.files}
          fileMap={fileMap}
          selectedFiles={selectedFiles}
          focusedFile={focusedFile}
          onFocusFile={setFocusedFile}
          onToggleFile={toggleFile}
          onToggleDir={toggleDir}
          onSelectAll={() => setSelectedFiles(new Set(scan.files.map((f) => f.path)))}
          onSelectNone={() => setSelectedFiles(new Set())}
          onInvertSelection={() =>
            setSelectedFiles((prev) => {
              const next = new Set<string>();
              for (const f of scan.files) {
                if (!prev.has(f.path)) next.add(f.path);
              }
              return next;
            })
          }
          onSelectGitChanged={() =>
            setSelectedFiles(new Set(scan.files.filter((f) => f.isGitChanged).map((f) => f.path)))
          }
          onExpandDeps={expandDeps}
          onPreviewFile={setPreviewFilePath}
          gitChangedCount={gitChangedCount}
          secretsFilesCount={secretsFilesCount}
          locale={locale}
        />

        {/* Right Main Workspace */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-50/50 dark:bg-[#0b101b]">
          {/* Workspace Tabs */}
          <div className="h-11 shrink-0 px-4 border-b border-slate-200 dark:border-slate-800/90 bg-white/80 dark:bg-slate-950/70 flex items-center justify-between">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'treemap', label: t.tabTreemap, icon: LayoutGrid },
                  {
                    id: 'secrets',
                    label: t.tabSecrets,
                    icon: Shield,
                    badge: scan.totals.totalSecrets,
                  },
                  { id: 'preview', label: t.tabPreview, icon: Code2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                    {'badge' in tab && tab.badge > 0 && (
                      <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 tabular-nums">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="hidden md:flex items-center gap-3 text-[11px] font-mono text-slate-400 tabular-nums">
              <span>{scan.totals.files} files</span>
              <span>·</span>
              <span>{scan.totals.totalLines.toLocaleString()} lines</span>
              <span>·</span>
              <span>{scan.durationMs}ms scan</span>
            </div>
          </div>

          {/* Active Tab Content */}
          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTab === 'treemap' && (
              <TreemapView
                rootTree={scan.tree}
                totalRepoTokens={scan.totals.totalTokens}
                languages={scan.languages}
                selectedFiles={selectedFiles}
                onToggleFile={toggleFile}
                onToggleDir={toggleDir}
                onToggleLanguage={toggleLanguage}
                onFocusFile={setFocusedFile}
                locale={locale}
              />
            )}

            {activeTab === 'secrets' && (
              <SecretAuditView
                secrets={scan.secrets}
                secretRules={secretRules}
                redactEnabled={redactEnabled}
                onToggleRedactEnabled={() => setRedactEnabled((v) => !v)}
                disabledRuleIds={disabledRuleIds}
                onToggleRule={(ruleId) =>
                  setDisabledRuleIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(ruleId)) next.delete(ruleId);
                    else next.add(ruleId);
                    return next;
                  })
                }
                disabledFindingIds={disabledFindingIds}
                onToggleFinding={(id) =>
                  setDisabledFindingIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                customPatterns={customPatterns}
                onAddCustomPattern={(p) =>
                  setCustomPatterns((prev) => (prev.includes(p) ? prev : [...prev, p]))
                }
                onRemoveCustomPattern={(p) =>
                  setCustomPatterns((prev) => prev.filter((item) => item !== p))
                }
                selectedFiles={selectedFiles}
                locale={locale}
              />
            )}

            {activeTab === 'preview' && (
              <OutputPreview
                packResult={packResult}
                packing={packing}
                selectedFilesCount={selectedFiles.size}
                format={format}
                onChangeFormat={setFormat}
                compression={compression}
                onChangeCompression={setCompression}
                includeTree={includeTree}
                onToggleIncludeTree={() => setIncludeTree((v) => !v)}
                includeLineNumbers={includeLineNumbers}
                onToggleIncludeLineNumbers={() => setIncludeLineNumbers((v) => !v)}
                includeGitDiff={includeGitDiff}
                onToggleIncludeGitDiff={() => setIncludeGitDiff((v) => !v)}
                isGitRepo={scan.git.isGitRepo}
                recipes={recipes}
                promptRecipe={promptRecipe}
                onChangePromptRecipe={setPromptRecipe}
                customPrompt={customPrompt}
                onChangeCustomPrompt={setCustomPrompt}
                onCopy={copyPackedContext}
                copied={copied}
                onDownload={downloadPackedContext}
                onOpenPresets={() => setPresetModalOpen(true)}
                locale={locale}
              />
            )}
          </div>
        </main>
      </div>

      {/* Modals & Toast */}
      <PresetModal
        open={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        presets={scan.presets}
        onSavePreset={handleSavePreset}
        onApplyPreset={handleApplyPreset}
        onDeletePreset={handleDeletePreset}
        locale={locale}
      />

      <FilePreviewModal
        filePath={previewFilePath}
        redactEnabled={redactEnabled}
        onClose={() => setPreviewFilePath(null)}
      />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium shadow-xl border border-slate-700/80 dark:border-emerald-400/30">
          {toast}
        </div>
      )}
    </div>
  );
}
