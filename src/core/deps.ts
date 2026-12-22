import path from 'node:path';

const JS_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.json'];

/**
 * Extract raw local import specifiers from source code across popular languages.
 */
export function extractImportSpecifiers(filePath: string, content: string): string[] {
  const ext = path.posix.extname(filePath).toLowerCase();
  const specs = new Set<string>();

  if (['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.vue', '.svelte'].includes(ext)) {
    // import ... from 'spec' / export ... from 'spec'
    const esmRx = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = esmRx.exec(content)) !== null) {
      specs.add(m[1]);
    }
    // require('spec') or import('spec')
    const dynRx = /\b(?:require|import)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((m = dynRx.exec(content)) !== null) {
      specs.add(m[1]);
    }
  } else if (ext === '.py') {
    const fromRx = /^[ \t]*from\s+(\.+[A-Za-z0-9_.]*|[A-Za-z0-9_.]+)\s+import\b/gm;
    let m: RegExpExecArray | null;
    while ((m = fromRx.exec(content)) !== null) {
      specs.add(m[1]);
    }
    const impRx = /^[ \t]*import\s+([A-Za-z0-9_.]+)/gm;
    while ((m = impRx.exec(content)) !== null) {
      specs.add(m[1]);
    }
  } else if (ext === '.rs') {
    const modRx = /^[ \t]*(?:pub\s+)?mod\s+([A-Za-z0-9_]+)\s*;/gm;
    let m: RegExpExecArray | null;
    while ((m = modRx.exec(content)) !== null) {
      specs.add(`./${m[1]}`);
    }
    const useRx = /^[ \t]*(?:pub\s+)?use\s+(?:crate|super)::([A-Za-z0-9_:]+)/gm;
    while ((m = useRx.exec(content)) !== null) {
      specs.add(`crate::${m[1]}`);
    }
  } else if (['.c', '.h', '.cpp', '.hpp', '.cc', '.cxx'].includes(ext)) {
    const incRx = /^[ \t]*#include\s+"([^"]+)"/gm;
    let m: RegExpExecArray | null;
    while ((m = incRx.exec(content)) !== null) {
      specs.add(`./${m[1]}`);
    }
  } else if (['.css', '.scss', '.less'].includes(ext)) {
    const cssRx = /@(?:import|use|forward)\s+['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = cssRx.exec(content)) !== null) {
      specs.add(m[1]);
    }
  } else if (ext === '.go') {
    const goSingle = /^[ \t]*import\s+"([^"]+)"/gm;
    let m: RegExpExecArray | null;
    while ((m = goSingle.exec(content)) !== null) {
      specs.add(m[1]);
    }
    const goBlock = /import\s*\(([\s\S]*?)\)/g;
    while ((m = goBlock.exec(content)) !== null) {
      const inner = /"([^"]+)"/g;
      let im: RegExpExecArray | null;
      while ((im = inner.exec(m[1])) !== null) {
        specs.add(im[1]);
      }
    }
  }

  return Array.from(specs);
}

/**
 * Resolve a raw import specifier against the scanned set of POSIX repository file paths.
 */
export function resolveSpecifier(
  fromFile: string,
  spec: string,
  allFilesSet: Set<string>,
): string | null {
  const fromDir = path.posix.dirname(fromFile);
  const ext = path.posix.extname(fromFile).toLowerCase();

  // JS/TS/CSS/C/Rust relative paths or @/ alias
  if (spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('@/') || spec.startsWith('~/')) {
    let base: string;
    if (spec.startsWith('@/') || spec.startsWith('~/')) {
      const rest = spec.slice(2);
      const candidates = [`src/${rest}`, `web/src/${rest}`, rest];
      for (const c of candidates) {
        const hit = tryResolveJsLike(c, allFilesSet);
        if (hit) return hit;
      }
      return null;
    }
    base = path.posix.normalize(path.posix.join(fromDir === '.' ? '' : fromDir, spec));
    const hit = tryResolveJsLike(base, allFilesSet);
    if (hit) return hit;
    if (allFilesSet.has(`${base}.rs`)) return `${base}.rs`;
    if (allFilesSet.has(`${base}/mod.rs`)) return `${base}/mod.rs`;
    return null;
  }

  // Python relative & local package imports
  if (ext === '.py') {
    if (spec.startsWith('.')) {
      const dotsMatch = spec.match(/^(\.+)(.*)$/);
      if (dotsMatch) {
        const up = Math.max(0, dotsMatch[1].length - 1);
        let dir = fromDir === '.' ? '' : fromDir;
        for (let i = 0; i < up; i++) {
          dir = path.posix.dirname(dir);
          if (dir === '.') dir = '';
        }
        const modPath = dotsMatch[2].replace(/\./g, '/');
        const joined = path.posix.normalize(dir ? `${dir}/${modPath}` : modPath);
        if (allFilesSet.has(`${joined}.py`)) return `${joined}.py`;
        if (allFilesSet.has(`${joined}/__init__.py`)) return `${joined}/__init__.py`;
      }
    } else {
      const modPath = spec.replace(/\./g, '/');
      for (const prefix of ['', 'src/', 'app/']) {
        const candidate = `${prefix}${modPath}`;
        if (allFilesSet.has(`${candidate}.py`)) return `${candidate}.py`;
        if (allFilesSet.has(`${candidate}/__init__.py`)) return `${candidate}/__init__.py`;
      }
    }
  }

  // Rust crate::foo::bar
  if (ext === '.rs' && spec.startsWith('crate::')) {
    const parts = spec.slice('crate::'.length).split('::');
    for (let len = parts.length; len >= 1; len--) {
      const joined = `src/${parts.slice(0, len).join('/')}`;
      if (allFilesSet.has(`${joined}.rs`)) return `${joined}.rs`;
      if (allFilesSet.has(`${joined}/mod.rs`)) return `${joined}/mod.rs`;
    }
  }

  return null;
}

function tryResolveJsLike(base: string, allFilesSet: Set<string>): string | null {
  if (allFilesSet.has(base)) return base;

  // TypeScript NodeNext allows importing `.js` that resolves to `.ts` or `.tsx`
  const strippedJs = base.replace(/\.(m|c)?js$/i, '');
  if (strippedJs !== base) {
    for (const candidateExt of ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx']) {
      if (allFilesSet.has(strippedJs + candidateExt)) {
        return strippedJs + candidateExt;
      }
    }
  }

  for (const ext of JS_EXTENSIONS) {
    if (allFilesSet.has(base + ext)) return base + ext;
  }
  for (const ext of JS_EXTENSIONS) {
    if (allFilesSet.has(`${base}/index${ext}`)) return `${base}/index${ext}`;
  }

  return null;
}

/**
 * Expand a set of files by traversing outgoing imports and/or incoming importers up to `depth` hops.
 */
export function expandDependencies(
  seedFiles: string[],
  graph: Map<string, { imports: string[]; importedBy: string[] }>,
  options?: { depth?: number; direction?: 'imports' | 'importedBy' | 'both' },
): string[] {
  const depth = options?.depth ?? 2;
  const direction = options?.direction ?? 'both';
  const visited = new Set<string>(seedFiles);
  let frontier = [...seedFiles];

  for (let d = 0; d < depth && frontier.length > 0; d++) {
    const next: string[] = [];
    for (const file of frontier) {
      const node = graph.get(file);
      if (!node) continue;
      const neighbors: string[] = [];
      if (direction === 'imports' || direction === 'both') {
        neighbors.push(...node.imports);
      }
      if (direction === 'importedBy' || direction === 'both') {
        neighbors.push(...node.importedBy);
      }
      for (const n of neighbors) {
        if (!visited.has(n)) {
          visited.add(n);
          next.push(n);
        }
      }
    }
    frontier = next;
  }

  return Array.from(visited);
}
