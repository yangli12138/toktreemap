import { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Eye,
  Folder,
  FolderOpen,
  GitBranch,
  MinusSquare,
  Network,
  Search,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import { formatTokens, type Locale, TRANSLATIONS } from '../i18n/translations';
import type { FileEntry, TreeNode } from '../types';

export type SidebarFilter = 'all' | 'selected' | 'git' | 'secrets';

interface FileTreeProps {
  tree: TreeNode;
  files: FileEntry[];
  fileMap: Map<string, FileEntry>;
  selectedFiles: Set<string>;
  focusedFile: string | null;
  onFocusFile: (path: string) => void;
  onToggleFile: (path: string) => void;
  onToggleDir: (dirPath: string) => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
  onInvertSelection: () => void;
  onSelectGitChanged: () => void;
  onExpandDeps: (filePath: string) => void;
  onPreviewFile: (filePath: string) => void;
  gitChangedCount: number;
  secretsFilesCount: number;
  locale: Locale;
}

function collectDescendantPaths(node: TreeNode): string[] {
  if (node.type === 'file') return [node.path];
  const acc: string[] = [];
  for (const child of node.children ?? []) {
    acc.push(...collectDescendantPaths(child));
  }
  return acc;
}

export function FileTree({
  tree,
  files,
  fileMap,
  selectedFiles,
  focusedFile,
  onFocusFile,
  onToggleFile,
  onToggleDir,
  onSelectAll,
  onSelectNone,
  onInvertSelection,
  onSelectGitChanged,
  onExpandDeps,
  onPreviewFile,
  gitChangedCount,
  secretsFilesCount,
  locale,
}: FileTreeProps) {
  const t = TRANSLATIONS[locale];
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SidebarFilter>('all');
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(() => new Set());

  const maxFileTokens = useMemo(
    () => Math.max(1, ...files.map((f) => f.tokens)),
    [files],
  );

  const visibleFileSet = useMemo(() => {
    const q = query.trim().toLowerCase();
    const set = new Set<string>();
    for (const f of files) {
      if (filter === 'selected' && !selectedFiles.has(f.path)) continue;
      if (filter === 'git' && !f.isGitChanged) continue;
      if (filter === 'secrets' && f.secretsCount === 0) continue;
      if (q && !f.path.toLowerCase().includes(q)) continue;
      set.add(f.path);
    }
    return set;
  }, [files, filter, query, selectedFiles]);

  const toggleCollapse = (dirPath: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const renderNode = (node: TreeNode, depth: number): React.ReactNode => {
    if (node.type === 'file') {
      if (!visibleFileSet.has(node.path)) return null;
      const entry = fileMap.get(node.path);
      const isSelected = selectedFiles.has(node.path);
      const isFocused = focusedFile === node.path;
      const hasDeps = entry && (entry.imports.length > 0 || entry.importedBy.length > 0);
      const barWidth = Math.max(4, Math.round((node.tokens / maxFileTokens) * 100));

      return (
        <div
          key={node.path}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          onClick={() => onFocusFile(node.path)}
          className={`group relative flex items-center gap-1.5 pr-2 py-1 text-xs rounded-md cursor-pointer transition ${
            isFocused
              ? 'bg-emerald-500/12 text-slate-900 dark:text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFile(node.path);
            }}
            className="shrink-0 text-slate-400 hover:text-emerald-500 cursor-pointer"
          >
            {isSelected ? (
              <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Square className="w-3.5 h-3.5" />
            )}
          </button>

          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: node.color ?? '#64748b' }}
          />

          <span
            className={`truncate flex-1 font-mono text-[11.5px] ${
              isSelected ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-500'
            }`}
            title={node.path}
          >
            {node.name}
          </span>

          {entry?.isGitChanged && (
            <span
              className="text-[9.5px] font-mono font-bold px-1 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 shrink-0"
              title={`Git: ${entry.gitStatus}`}
            >
              {entry.gitStatus ?? 'M'}
            </span>
          )}

          {node.secretsCount > 0 && (
            <span
              className="inline-flex items-center text-amber-500 shrink-0"
              title={`${node.secretsCount} secret(s)`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
            </span>
          )}

          {hasDeps && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onExpandDeps(node.path);
              }}
              title="Add imported & importing files"
              className="hidden group-hover:inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-600 dark:text-indigo-300 text-[10px] font-mono font-medium shrink-0 cursor-pointer"
            >
              {t.addDeps}
            </button>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="w-8 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden hidden sm:block">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${barWidth}%`,
                  backgroundColor: isSelected ? (node.color ?? '#10b981') : '#475569',
                }}
              />
            </div>
            <span className="font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400 w-10 text-right">
              {formatTokens(node.tokens)}
            </span>
          </div>
        </div>
      );
    }

    // Directory node
    const descendants = collectDescendantPaths(node);
    const visibleDescendants = descendants.filter((p) => visibleFileSet.has(p));
    if (visibleDescendants.length === 0) return null;

    const selectedInDir = descendants.filter((p) => selectedFiles.has(p)).length;
    const allSelected = selectedInDir === descendants.length && descendants.length > 0;
    const partialSelected = selectedInDir > 0 && selectedInDir < descendants.length;
    const isCollapsed = !query && filter === 'all' && collapsedDirs.has(node.path);

    return (
      <div key={node.path || '__root__'}>
        {node.path !== '' && (
          <div
            style={{ paddingLeft: `${depth * 14 + 4}px` }}
            onClick={() => toggleCollapse(node.path)}
            className="flex items-center gap-1.5 pr-2 py-1 text-xs rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer select-none"
          >
            <span className="text-slate-400 shrink-0">
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleDir(node.path);
              }}
              className="shrink-0 text-slate-400 hover:text-emerald-500 cursor-pointer"
            >
              {allSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
              ) : partialSelected ? (
                <MinusSquare className="w-3.5 h-3.5 text-emerald-500/80" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
            </button>

            {isCollapsed ? (
              <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 text-cyan-500/80 shrink-0" />
            )}

            <span className="font-mono text-[11.5px] font-medium text-slate-800 dark:text-slate-200 truncate flex-1">
              {node.name}
            </span>

            {node.secretsCount > 0 && (
              <span className="text-[10px] font-mono px-1 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                {node.secretsCount}
              </span>
            )}

            <span className="font-mono text-[10.5px] tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
              {formatTokens(node.tokens)}
            </span>
          </div>
        )}

        {!isCollapsed &&
          (node.children ?? []).map((child) =>
            renderNode(child, node.path === '' ? depth : depth + 1),
          )}
      </div>
    );
  };

  const focusedEntry = focusedFile ? fileMap.get(focusedFile) : null;

  return (
    <aside className="w-80 shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-slate-50/70 dark:bg-slate-950 flex flex-col min-h-0">
      {/* Search & Filters */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800/80 space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchFiles}
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['all', `${t.filterAll} (${files.length})`],
              ['selected', `${t.filterSelected} (${selectedFiles.size})`],
              ['git', `${t.filterGit} (${gitChangedCount})`],
              ['secrets', `${t.filterSecrets} (${secretsFilesCount})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-medium transition cursor-pointer whitespace-nowrap ${
                filter === id
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Batch selection row */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
          <span className="font-mono tabular-nums">
            {t.filesSelected(selectedFiles.size, files.length)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onSelectAll}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              {t.selectAll}
            </button>
            <span>·</span>
            <button
              onClick={onSelectNone}
              className="hover:text-rose-500 cursor-pointer"
            >
              {t.selectNone}
            </button>
            <span>·</span>
            <button
              onClick={onInvertSelection}
              className="hover:text-cyan-500 cursor-pointer"
            >
              {t.invertSelection}
            </button>
            {gitChangedCount > 0 && (
              <>
                <span>·</span>
                <button
                  onClick={onSelectGitChanged}
                  className="inline-flex items-center gap-0.5 text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  <GitBranch className="w-2.5 h-2.5" />
                  {t.selectGitChanged}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tree list */}
      <div className="flex-1 overflow-y-auto px-1.5 py-2 space-y-0.5">
        {visibleFileSet.size === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-slate-400">
            {t.noFilesMatch}
          </div>
        ) : (
          renderNode(tree, 0)
        )}
      </div>

      {/* Bottom File & Dependency Inspector Strip */}
      {focusedEntry && (
        <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                {t.focusedFile}
              </div>
              <div
                className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate"
                title={focusedEntry.path}
              >
                {focusedEntry.path}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {focusedEntry.language} · {formatTokens(focusedEntry.tokens)} {t.tokens} ·{' '}
                {focusedEntry.lines} {t.lines}
              </div>
            </div>

            <button
              onClick={() => onPreviewFile(focusedEntry.path)}
              title={t.viewSafeCode}
              className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>

          {(focusedEntry.imports.length > 0 || focusedEntry.importedBy.length > 0) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Network className="w-3 h-3 text-indigo-400" />
                  {t.imports}: <strong className="text-slate-700 dark:text-slate-200">{focusedEntry.imports.length}</strong> ·{' '}
                  {t.importedBy}: <strong className="text-slate-700 dark:text-slate-200">{focusedEntry.importedBy.length}</strong>
                </span>
                <button
                  onClick={() => onExpandDeps(focusedEntry.path)}
                  className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {t.selectNeighborhood}
                </button>
              </div>
              <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                {(() => {
                  const allDeps = [
                    ...focusedEntry.imports.map((p) => ({ path: p, dir: 'out' as const })),
                    ...focusedEntry.importedBy.map((p) => ({ path: p, dir: 'in' as const })),
                  ];
                  const shown = allDeps.slice(0, 7);
                  const hiddenCount = allDeps.length - shown.length;
                  return (
                    <>
                      {shown.map(({ path: dep, dir }) => {
                        const active = selectedFiles.has(dep);
                        return (
                          <button
                            key={`${dir}:${dep}`}
                            onClick={() => onToggleFile(dep)}
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] truncate max-w-[130px] border cursor-pointer transition ${
                              active
                                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-indigo-400'
                            }`}
                            title={`${dir === 'out' ? 'Imports' : 'Imported by'}: ${dep}`}
                          >
                            {dir === 'out' ? '→ ' : '← '}
                            {dep.split('/').pop()}
                          </button>
                        );
                      })}
                      {hiddenCount > 0 && (
                        <button
                          onClick={() => onExpandDeps(focusedEntry.path)}
                          className="px-1.5 py-0.5 rounded font-mono text-[10px] bg-indigo-500/12 border border-indigo-500/25 text-indigo-600 dark:text-indigo-300 cursor-pointer"
                        >
                          +{hiddenCount}
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
