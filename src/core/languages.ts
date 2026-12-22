import path from 'node:path';

export interface LanguageMeta {
  language: string;
  color: string;
  fence: string;
}

const EXT_MAP: Record<string, LanguageMeta> = {
  '.ts': { language: 'TypeScript', color: '#3178c6', fence: 'ts' },
  '.tsx': { language: 'TSX', color: '#38bdf8', fence: 'tsx' },
  '.mts': { language: 'TypeScript', color: '#3178c6', fence: 'ts' },
  '.cts': { language: 'TypeScript', color: '#3178c6', fence: 'ts' },
  '.js': { language: 'JavaScript', color: '#f7df1e', fence: 'js' },
  '.jsx': { language: 'JSX', color: '#facc15', fence: 'jsx' },
  '.mjs': { language: 'JavaScript', color: '#f7df1e', fence: 'js' },
  '.cjs': { language: 'JavaScript', color: '#f7df1e', fence: 'js' },
  '.py': { language: 'Python', color: '#3572a5', fence: 'python' },
  '.go': { language: 'Go', color: '#00add8', fence: 'go' },
  '.rs': { language: 'Rust', color: '#dea584', fence: 'rust' },
  '.java': { language: 'Java', color: '#b07219', fence: 'java' },
  '.kt': { language: 'Kotlin', color: '#a97bff', fence: 'kotlin' },
  '.c': { language: 'C', color: '#64748b', fence: 'c' },
  '.h': { language: 'C/C++ Header', color: '#94a3b8', fence: 'c' },
  '.cpp': { language: 'C++', color: '#f34b7d', fence: 'cpp' },
  '.cc': { language: 'C++', color: '#f34b7d', fence: 'cpp' },
  '.hpp': { language: 'C++', color: '#f34b7d', fence: 'cpp' },
  '.cs': { language: 'C#', color: '#178600', fence: 'csharp' },
  '.rb': { language: 'Ruby', color: '#cc342d', fence: 'ruby' },
  '.php': { language: 'PHP', color: '#777bb4', fence: 'php' },
  '.swift': { language: 'Swift', color: '#f05138', fence: 'swift' },
  '.dart': { language: 'Dart', color: '#00b4ab', fence: 'dart' },
  '.vue': { language: 'Vue', color: '#41b883', fence: 'vue' },
  '.svelte': { language: 'Svelte', color: '#ff3e00', fence: 'svelte' },
  '.html': { language: 'HTML', color: '#e34c26', fence: 'html' },
  '.css': { language: 'CSS', color: '#a855f7', fence: 'css' },
  '.scss': { language: 'SCSS', color: '#c6538c', fence: 'scss' },
  '.less': { language: 'Less', color: '#1d365d', fence: 'less' },
  '.json': { language: 'JSON', color: '#10b981', fence: 'json' },
  '.yaml': { language: 'YAML', color: '#ec4899', fence: 'yaml' },
  '.yml': { language: 'YAML', color: '#ec4899', fence: 'yaml' },
  '.toml': { language: 'TOML', color: '#9c4221', fence: 'toml' },
  '.xml': { language: 'XML', color: '#06b6d4', fence: 'xml' },
  '.md': { language: 'Markdown', color: '#6366f1', fence: 'markdown' },
  '.mdx': { language: 'MDX', color: '#818cf8', fence: 'mdx' },
  '.sql': { language: 'SQL', color: '#e38c00', fence: 'sql' },
  '.sh': { language: 'Shell', color: '#89e051', fence: 'bash' },
  '.bash': { language: 'Shell', color: '#89e051', fence: 'bash' },
  '.zsh': { language: 'Shell', color: '#89e051', fence: 'bash' },
  '.ps1': { language: 'PowerShell', color: '#012456', fence: 'powershell' },
  '.dockerfile': { language: 'Dockerfile', color: '#384d54', fence: 'dockerfile' },
  '.graphql': { language: 'GraphQL', color: '#e10098', fence: 'graphql' },
  '.prisma': { language: 'Prisma', color: '#2d3748', fence: 'prisma' },
  '.proto': { language: 'Protobuf', color: '#475569', fence: 'protobuf' },
  '.env': { language: 'Env Config', color: '#f59e0b', fence: 'dotenv' },
  '.txt': { language: 'Text', color: '#64748b', fence: 'text' },
};

export function detectLanguage(filePath: string): LanguageMeta {
  const base = path.posix.basename(filePath).toLowerCase();
  if (base === 'dockerfile' || base.startsWith('dockerfile.')) {
    return { language: 'Dockerfile', color: '#0ea5e9', fence: 'dockerfile' };
  }
  if (base === 'makefile') {
    return { language: 'Makefile', color: '#427819', fence: 'makefile' };
  }
  if (base === '.env' || base.startsWith('.env.')) {
    return { language: 'Env Config', color: '#f59e0b', fence: 'dotenv' };
  }
  const ext = path.posix.extname(base);
  return EXT_MAP[ext] ?? { language: 'Other', color: '#64748b', fence: '' };
}
