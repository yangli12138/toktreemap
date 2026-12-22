export type SecretSeverity = 'critical' | 'high' | 'medium';

export type OutputFormat = 'xml' | 'markdown' | 'json' | 'plain';

export type CompressionMode = 'none' | 'compact' | 'outline';

export type PromptRecipeId =
  | 'none'
  | 'bug-hunt'
  | 'code-review'
  | 'architecture'
  | 'refactor'
  | 'unit-tests';

export interface SecretRule {
  id: string;
  name: string;
  severity: SecretSeverity;
  category: 'cloud' | 'ai' | 'vcs' | 'payment' | 'auth' | 'database' | 'env' | 'generic';
  pattern: RegExp;
  /** Capture group index that holds the sensitive value to redact (default 0 = full match). */
  secretGroup?: number;
  /** Minimum Shannon entropy required on the captured secret value. */
  minEntropy?: number;
  /** Optional file path predicate (e.g. only run on .env files). */
  filePattern?: RegExp;
}

export interface SecretFinding {
  id: string;
  ruleId: string;
  ruleName: string;
  category: SecretRule['category'];
  severity: SecretSeverity;
  filePath: string;
  line: number;
  column: number;
  matchStart: number;
  matchEnd: number;
  maskedValue: string;
  linePreview: string;
  placeholder: string;
}

export interface FileEntry {
  path: string;
  name: string;
  dir: string;
  ext: string;
  language: string;
  color: string;
  sizeBytes: number;
  lines: number;
  tokens: number;
  isGitChanged: boolean;
  gitStatus?: string;
  secretsCount: number;
  secrets: SecretFinding[];
  imports: string[];
  importedBy: string[];
}

export interface TreeNode {
  type: 'dir' | 'file';
  name: string;
  path: string;
  tokens: number;
  sizeBytes: number;
  lines: number;
  fileCount: number;
  secretsCount: number;
  language?: string;
  color?: string;
  isGitChanged?: boolean;
  children?: TreeNode[];
}

export interface LanguageStat {
  language: string;
  color: string;
  files: number;
  tokens: number;
  bytes: number;
  percentage: number;
}

export interface GitInfo {
  isGitRepo: boolean;
  branch: string | null;
  commitShort: string | null;
  changedFiles: string[];
  statusMap: Record<string, string>;
}

export interface SavedPreset {
  name: string;
  description?: string;
  files?: string[];
  include?: string[];
  exclude?: string[];
  format?: OutputFormat;
  compression?: CompressionMode;
  redact?: boolean;
  includeTree?: boolean;
  includeLineNumbers?: boolean;
  includeGitDiff?: boolean;
  promptRecipe?: PromptRecipeId;
  customPrompt?: string;
}

export interface ScanOptions {
  rootDir: string;
  include?: string[];
  exclude?: string[];
  useGitignore?: boolean;
  includeHidden?: boolean;
  maxFileSizeBytes?: number;
  customRedactPatterns?: string[];
}

export interface RepoScanResult {
  rootDir: string;
  repoName: string;
  scannedAt: string;
  durationMs: number;
  git: GitInfo;
  totals: {
    files: number;
    skippedFiles: number;
    totalTokens: number;
    totalLines: number;
    totalBytes: number;
    totalSecrets: number;
    secretsBySeverity: Record<SecretSeverity, number>;
  };
  languages: LanguageStat[];
  files: FileEntry[];
  tree: TreeNode;
  secrets: SecretFinding[];
  presets: SavedPreset[];
}

export interface PackOptions {
  rootDir: string;
  /** Explicit POSIX-relative file paths to include. If omitted, packs all scanned files matching include/exclude. */
  files?: string[];
  include?: string[];
  exclude?: string[];
  format?: OutputFormat;
  redact?: boolean;
  disabledRuleIds?: string[];
  disabledFindingIds?: string[];
  customRedactPatterns?: string[];
  compression?: CompressionMode;
  includeTree?: boolean;
  includeLineNumbers?: boolean;
  includeGitDiff?: boolean;
  gitDiffBase?: string;
  promptRecipe?: PromptRecipeId;
  customPrompt?: string;
  maxTokens?: number;
  maxFileSizeBytes?: number;
  /** Optional precomputed scan result to avoid re-scanning. */
  scanResult?: RepoScanResult;
}

export interface RedactionRecord {
  placeholder: string;
  ruleId: string;
  ruleName: string;
  severity: SecretSeverity;
  filePath: string;
  line: number;
  maskedValue: string;
}

export interface PackResult {
  output: string;
  format: OutputFormat;
  stats: {
    selectedFiles: number;
    packedFiles: number;
    totalTokens: number;
    rawTokens: number;
    savedTokensByCompression: number;
    totalLines: number;
    totalChars: number;
    redactedSecretsCount: number;
  };
  redactions: RedactionRecord[];
  truncatedFiles: string[];
}

export interface LlmModelSpec {
  id: string;
  name: string;
  provider: string;
  contextWindow: number;
  inputCostPerMillion: number;
}
