import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpLeft,
  ChevronRight,
  Folder,
  ShieldAlert,
  ZoomIn,
} from 'lucide-react';
import { formatTokens, type Locale, TRANSLATIONS } from '../i18n/translations';
import type { LanguageStat, TreeNode } from '../types';
import { computeSquarifiedTreemap, type TreemapRect } from '../utils/treemap';

type ColorMode = 'language' | 'selection' | 'risk';

interface TreemapViewProps {
  rootTree: TreeNode;
  totalRepoTokens: number;
  languages: LanguageStat[];
  selectedFiles: Set<string>;
  onToggleFile: (path: string) => void;
  onToggleDir: (dirPath: string) => void;
  onToggleLanguage: (language: string) => void;
  onFocusFile: (path: string) => void;
  locale: Locale;
}

function findNodeByPath(root: TreeNode, targetPath: string): TreeNode {
  if (!targetPath) return root;
  const parts = targetPath.split('/');
  let current = root;
  for (const part of parts) {
    const next = (current.children ?? []).find((c) => c.name === part && c.type === 'dir');
    if (!next) return root;
    current = next;
  }
  return current;
}

function collectFiles(node: TreeNode): string[] {
  if (node.type === 'file') return [node.path];
  const out: string[] = [];
  for (const c of node.children ?? []) out.push(...collectFiles(c));
  return out;
}

function dominantDirColor(node: TreeNode): string {
  if (node.type === 'file') return node.color ?? '#64748b';
  const colorTotals = new Map<string, number>();
  const walk = (n: TreeNode) => {
    if (n.type === 'file') {
      const col = n.color ?? '#64748b';
      colorTotals.set(col, (colorTotals.get(col) ?? 0) + n.tokens);
      return;
    }
    for (const ch of n.children ?? []) walk(ch);
  };
  walk(node);
  let best = '#334155';
  let max = -1;
  for (const [col, val] of colorTotals.entries()) {
    if (val > max) {
      max = val;
      best = col;
    }
  }
  return best;
}

export function TreemapView({
  rootTree,
  totalRepoTokens,
  languages,
  selectedFiles,
  onToggleFile,
  onToggleDir,
  onToggleLanguage,
  onFocusFile,
  locale,
}: TreemapViewProps) {
  const t = TRANSLATIONS[locale];
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 800, height: 480 });
  const [currentDir, setCurrentDir] = useState('');
  const [colorMode, setColorMode] = useState<ColorMode>('language');
  const [hovered, setHovered] = useState<{
    node: TreeNode;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const currentNode = useMemo(() => findNodeByPath(rootTree, currentDir), [rootTree, currentDir]);

  const rects: TreemapRect<TreeNode>[] = useMemo(() => {
    const children = currentNode.children ?? [];
    return computeSquarifiedTreemap(
      children.map((ch) => ({
        id: ch.path || ch.name,
        value: Math.max(1, ch.tokens),
        data: ch,
      })),
      size.width,
      size.height,
    );
  }, [currentNode, size.width, size.height]);

  const breadcrumbs = useMemo(() => {
    if (!currentDir) return [];
    const parts = currentDir.split('/');
    return parts.map((name, idx) => ({
      name,
      path: parts.slice(0, idx + 1).join('/'),
    }));
  }, [currentDir]);

  const goUp = () => {
    if (!currentDir) return;
    const parts = currentDir.split('/');
    parts.pop();
    setCurrentDir(parts.join('/'));
  };

  return (
    <div className="flex flex-col h-full min-h-0 p-4 gap-3">
      {/* Toolbar: Breadcrumbs + Color mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 text-xs font-mono min-w-0">
          <button
            onClick={() => setCurrentDir('')}
            className={`px-2 py-1 rounded-md transition cursor-pointer ${
              currentDir === ''
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            {rootTree.name}
          </button>
          {breadcrumbs.map((crumb) => (
            <span key={crumb.path} className="inline-flex items-center gap-1">
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                onClick={() => setCurrentDir(crumb.path)}
                className={`px-2 py-1 rounded-md transition cursor-pointer ${
                  crumb.path === currentDir
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {crumb.name}
              </button>
            </span>
          ))}
          {currentDir && (
            <button
              onClick={goUp}
              className="ml-2 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <ArrowUpLeft className="w-3 h-3" />
              {t.upLevel}
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden xl:inline text-[11px] text-slate-400">
            {t.treemapHint}
          </span>
          <div className="inline-flex items-center rounded-lg p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
            {(
              [
                ['language', t.colorLanguage],
                ['selection', t.colorSelection],
                ['risk', t.colorRisk],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setColorMode(mode)}
                className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                  colorMode === mode
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Squarified Treemap Canvas */}
      <div
        ref={containerRef}
        onMouseLeave={() => setHovered(null)}
        className="relative flex-1 min-h-[260px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900/95 select-none shadow-inner"
      >
        {rects.map((rect) => {
          const node = rect.data;
          const desc = collectFiles(node);
          const selCount = desc.filter((p) => selectedFiles.has(p)).length;
          const isFullySelected = selCount === desc.length && desc.length > 0;
          const isPartial = selCount > 0 && selCount < desc.length;
          const isExcluded = selCount === 0;

          let baseColor = dominantDirColor(node);
          if (colorMode === 'selection') {
            baseColor = isFullySelected
              ? '#10b981'
              : isPartial
                ? '#06b6d4'
                : '#334155';
          } else if (colorMode === 'risk') {
            baseColor =
              node.secretsCount > 0
                ? '#e11d48'
                : isExcluded
                  ? '#1e293b'
                  : '#0f766e';
          }

          const showTitle = rect.w >= 58 && rect.h >= 28;
          const showMeta = rect.w >= 76 && rect.h >= 48;
          const showDirCount = node.type === 'dir' && rect.w >= 110 && rect.h >= 72;
          const isTiny = rect.w < 32 || rect.h < 22;
          const sharePct =
            totalRepoTokens > 0 ? ((node.tokens / totalRepoTokens) * 100).toFixed(1) : '0.0';

          return (
            <div
              key={rect.id}
              onClick={() => {
                if (node.type === 'file') {
                  onToggleFile(node.path);
                  onFocusFile(node.path);
                } else {
                  onToggleDir(node.path);
                }
              }}
              onDoubleClick={(e) => {
                if (node.type === 'dir') {
                  e.stopPropagation();
                  setCurrentDir(node.path);
                }
              }}
              onMouseMove={(e) => {
                const bounds = containerRef.current?.getBoundingClientRect();
                if (!bounds) return;
                setHovered({
                  node,
                  x: e.clientX - bounds.left,
                  y: e.clientY - bounds.top,
                });
              }}
              style={{
                left: `${rect.x}px`,
                top: `${rect.y}px`,
                width: `${Math.max(0, rect.w)}px`,
                height: `${Math.max(0, rect.h)}px`,
                padding: isTiny ? '1px' : '2px',
              }}
              className="absolute box-border overflow-hidden transition-all duration-200"
            >
              <div
                style={{
                  backgroundColor: baseColor,
                  opacity: isExcluded ? 0.28 : isPartial ? 0.68 : 0.9,
                }}
                className={`group relative w-full h-full box-border overflow-hidden flex flex-col justify-between cursor-pointer border transition-all ${
                  isTiny ? 'rounded-[3px] p-0' : 'rounded-md p-2'
                } ${
                  node.secretsCount > 0
                    ? 'border-amber-300/90 ring-1 ring-amber-400/60'
                    : isFullySelected
                      ? 'border-white/25 hover:border-white/70'
                      : 'border-slate-950/60 hover:border-white/50'
                } ${isExcluded ? 'tile-excluded' : ''}`}
              >
                {/* Dark vignette for high text legibility regardless of language hue */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/55 via-slate-950/20 to-slate-950/60" />

                {showTitle && (
                  <div className="relative z-10 flex items-start justify-between gap-1 min-w-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        {node.type === 'dir' && (
                          <Folder className="w-3.5 h-3.5 text-white/90 shrink-0" />
                        )}
                        <span className="font-mono text-xs font-semibold text-white truncate drop-shadow-xs">
                          {node.name}
                          {node.type === 'dir' ? '/' : ''}
                        </span>
                      </div>
                      {showDirCount && (
                        <div className="font-mono text-[10px] text-white/70 mt-0.5">
                          {node.fileCount} files · {node.lines.toLocaleString()} {t.lines}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {node.secretsCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-rose-600/95 text-white text-[10px] font-mono font-bold shadow">
                          <ShieldAlert className="w-2.5 h-2.5" />
                          {node.secretsCount}
                        </span>
                      )}
                      {node.type === 'dir' && rect.w >= 90 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentDir(node.path);
                          }}
                          title="Zoom into folder"
                          className="opacity-0 group-hover:opacity-100 p-0.5 rounded bg-black/45 hover:bg-black/70 text-white transition cursor-pointer"
                        >
                          <ZoomIn className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {showMeta && (
                  <div className="relative z-10 flex items-end justify-between gap-1 text-[10.5px] font-mono tabular-nums text-white/90">
                    <span className="font-semibold">
                      {formatTokens(node.tokens)}
                    </span>
                    <span className="text-white/75">{sharePct}%</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Floating Hover HUD */}
        {hovered && (
          <div
            style={{
              left: `${Math.min(Math.max(12, hovered.x + 14), Math.max(12, size.width - 270))}px`,
              top: `${Math.min(Math.max(12, hovered.y + 14), Math.max(12, size.height - 135))}px`,
            }}
            className="pointer-events-none absolute z-30 w-64 rounded-lg bg-slate-950/95 border border-slate-700/90 shadow-2xl p-3 text-xs text-slate-100 backdrop-blur"
          >
            <div className="font-mono font-semibold text-white truncate mb-1">
              {hovered.node.path || hovered.node.name}
              {hovered.node.type === 'dir' ? '/' : ''}
            </div>
            <div className="grid grid-cols-2 gap-y-1 text-[11px] font-mono tabular-nums text-slate-300">
              <span>Tokens:</span>
              <span className="text-right font-semibold text-emerald-400">
                {formatTokens(hovered.node.tokens)} (
                {totalRepoTokens > 0
                  ? ((hovered.node.tokens / totalRepoTokens) * 100).toFixed(1)
                  : '0'}
                %)
              </span>
              <span>Lines:</span>
              <span className="text-right">{hovered.node.lines.toLocaleString()}</span>
              <span>{hovered.node.type === 'dir' ? 'Files:' : 'Language:'}</span>
              <span className="text-right">
                {hovered.node.type === 'dir'
                  ? hovered.node.fileCount
                  : hovered.node.language}
              </span>
              {hovered.node.secretsCount > 0 && (
                <>
                  <span className="text-amber-400">Secrets:</span>
                  <span className="text-right text-amber-400 font-bold">
                    {hovered.node.secretsCount} detected
                  </span>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Language Distribution Bar */}
      <div className="shrink-0 space-y-2">
        <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
          {languages.map((lang) => (
            <div
              key={lang.language}
              style={{
                width: `${Math.max(0.8, lang.percentage)}%`,
                backgroundColor: lang.color,
              }}
              title={`${lang.language}: ${lang.percentage}% (${formatTokens(lang.tokens)} tokens)`}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {languages.slice(0, 8).map((lang) => (
              <button
                key={lang.language}
                onClick={() => onToggleLanguage(lang.language)}
                title={t.languageFilterHint}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 text-slate-700 dark:text-slate-300 transition cursor-pointer"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: lang.color }}
                />
                <span>{lang.language}</span>
                <span className="text-slate-400 tabular-nums">{lang.percentage}%</span>
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-400 hidden lg:inline">
            {t.languageFilterHint}
          </span>
        </div>
      </div>
    </div>
  );
}
