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

export interface SecretFinding {
  id: string;
  ruleId: string;
  ruleName: string;
  category: string;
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

export interface SecretRuleMeta {
  id: string;
  name: string;
  severity: SecretSeverity;
  category: string;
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

export interface LlmModelSpec {
  id: string;
  name: string;
  provider: string;
  contextWindow: number;
  inputCostPerMillion: number;
}

export interface PromptRecipe {
  id: PromptRecipeId;
  labelEn: string;
  labelZh: string;
  prompt: string;
}

export interface ScanApiResponse {
  scan: RepoScanResult;
  models: LlmModelSpec[];
  recipes: PromptRecipe[];
  secretRules: SecretRuleMeta[];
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
