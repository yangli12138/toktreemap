import type { RedactionRecord, SecretFinding, SecretRule } from './types.js';

const PLACEHOLDER_VALUE_PATTERN =
  /^(your[-_]?|my[-_]?|example|sample|dummy|fake|test[-_]?|mock|placeholder|changeme|change[-_]?me|replace[-_]?me|insert[-_]?|todo|xxx+|000+|12345|abcdef|localhost|null|undefined|true|false|\$\{[^}]+\}|<[^>]+>|\[REDACTED:[^\]]+\])$/i;

export const BUILTIN_SECRET_RULES: SecretRule[] = [
  // Private Keys (multi-line block)
  {
    id: 'private-key',
    name: 'Private Key Block',
    severity: 'critical',
    category: 'auth',
    pattern:
      /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----[\s\S]{16,}?-----END (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g,
  },
  // Cloud providers
  {
    id: 'aws-access-key',
    name: 'AWS Access Key ID',
    severity: 'critical',
    category: 'cloud',
    pattern: /\b((?:AKIA|ASIA|ABIA|ACCA)[0-9A-Z]{16})\b/g,
    secretGroup: 1,
  },
  {
    id: 'aws-secret-key',
    name: 'AWS Secret Access Key',
    severity: 'critical',
    category: 'cloud',
    pattern:
      /(?:aws_secret_access_key|aws_secret_key|awsSecretAccessKey)\s*[:=]\s*['"`]?([A-Za-z0-9/+=]{40})['"`]?/gi,
    secretGroup: 1,
    minEntropy: 3.5,
  },
  {
    id: 'gcp-api-key',
    name: 'Google Cloud / Firebase API Key',
    severity: 'high',
    category: 'cloud',
    pattern: /\b(AIza[0-9A-Za-z\-_]{35})\b/g,
    secretGroup: 1,
  },
  {
    id: 'digitalocean-token',
    name: 'DigitalOcean Access Token',
    severity: 'critical',
    category: 'cloud',
    pattern: /\b(do[pro]_v1_[a-f0-9]{64})\b/g,
    secretGroup: 1,
  },
  // AI Providers
  {
    id: 'openai-key',
    name: 'OpenAI API Key',
    severity: 'critical',
    category: 'ai',
    pattern: /\b(sk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,})\b/g,
    secretGroup: 1,
    minEntropy: 3.3,
  },
  {
    id: 'anthropic-key',
    name: 'Anthropic API Key',
    severity: 'critical',
    category: 'ai',
    pattern: /\b(sk-ant-(?:api\d{2}-)?[A-Za-z0-9_-]{24,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'huggingface-token',
    name: 'Hugging Face Token',
    severity: 'high',
    category: 'ai',
    pattern: /\b(hf_[A-Za-z0-9]{30,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'groq-key',
    name: 'Groq API Key',
    severity: 'high',
    category: 'ai',
    pattern: /\b(gsk_[A-Za-z0-9]{32,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'replicate-token',
    name: 'Replicate API Token',
    severity: 'high',
    category: 'ai',
    pattern: /\b(r8_[A-Za-z0-9]{30,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'xai-key',
    name: 'xAI API Key',
    severity: 'high',
    category: 'ai',
    pattern: /\b(xai-[A-Za-z0-9]{32,})\b/g,
    secretGroup: 1,
  },
  // VCS & Package registries
  {
    id: 'github-token',
    name: 'GitHub Token',
    severity: 'critical',
    category: 'vcs',
    pattern: /\b((?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{36,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'gitlab-token',
    name: 'GitLab Personal Access Token',
    severity: 'critical',
    category: 'vcs',
    pattern: /\b(glpat-[A-Za-z0-9\-_]{20,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'npm-token',
    name: 'npm Access Token',
    severity: 'critical',
    category: 'vcs',
    pattern: /\b(npm_[A-Za-z0-9]{36})\b/g,
    secretGroup: 1,
  },
  {
    id: 'pypi-token',
    name: 'PyPI API Token',
    severity: 'critical',
    category: 'vcs',
    pattern: /\b(pypi-AgEIcHlwaS5vcmc[A-Za-z0-9\-_]{30,})\b/g,
    secretGroup: 1,
  },
  // Collaboration & Payments
  {
    id: 'slack-token',
    name: 'Slack Token / Webhook',
    severity: 'high',
    category: 'auth',
    pattern: /\b(xox[baprs]-[0-9]{10,}-[0-9A-Za-z-]{10,}|https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+)\b/g,
    secretGroup: 1,
  },
  {
    id: 'stripe-key',
    name: 'Stripe Secret / Webhook Key',
    severity: 'critical',
    category: 'payment',
    pattern: /\b((?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{24,}|whsec_[0-9a-zA-Z]{24,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'sendgrid-key',
    name: 'SendGrid API Key',
    severity: 'high',
    category: 'auth',
    pattern: /\b(SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43})\b/g,
    secretGroup: 1,
  },
  {
    id: 'twilio-key',
    name: 'Twilio API Key',
    severity: 'high',
    category: 'auth',
    pattern: /\b(SK[0-9a-fA-F]{32})\b/g,
    secretGroup: 1,
    minEntropy: 3.4,
  },
  // Databases & Auth tokens
  {
    id: 'database-url',
    name: 'Database Connection String with Password',
    severity: 'critical',
    category: 'database',
    pattern: /\b((?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps):\/\/[^:\s'"`]+:([^@\s'"`]{4,})@[^\s'"`]+)/gi,
    secretGroup: 2,
  },
  {
    id: 'jwt-token',
    name: 'JSON Web Token (JWT)',
    severity: 'medium',
    category: 'auth',
    pattern: /\b(eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{16,})\b/g,
    secretGroup: 1,
  },
  {
    id: 'bearer-token',
    name: 'Hardcoded Bearer Token',
    severity: 'high',
    category: 'auth',
    pattern: /Authorization['"`]?\s*[:=]\s*['"`]Bearer\s+([A-Za-z0-9._\-~+/]{20,}=*)['"`]/gi,
    secretGroup: 1,
    minEntropy: 3.4,
  },
  // .env sensitive key-value pairs
  {
    id: 'env-secret',
    name: '.env Sensitive Variable',
    severity: 'high',
    category: 'env',
    filePattern: /(?:^|\/)\.env(?:\.[^/]+)?$/i,
    pattern:
      /^[ \t]*(?:export\s+)?[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASS(?:WORD)?|PWD|AUTH|CREDENTIAL|PRIVATE|CERT|DSN|COOKIE|SIGNING)[A-Z0-9_]*[ \t]*=[ \t]*['"]?([^\r\n'"#]{6,})['"]?/gm,
    secretGroup: 1,
  },
  // Generic hardcoded secret assignments in source code
  {
    id: 'generic-secret-assignment',
    name: 'Hardcoded Secret Assignment',
    severity: 'medium',
    category: 'generic',
    pattern:
      /\b(?:api[_-]?key|api[_-]?secret|access[_-]?token|auth[_-]?token|client[_-]?secret|secret[_-]?key|private[_-]?key|db[_-]?password|database[_-]?password|signing[_-]?secret|webhook[_-]?secret)\b\s*[:=]\s*['"`]([A-Za-z0-9+/=._\-:@!#$%^&*]{12,})['"`]/gi,
    secretGroup: 1,
    minEntropy: 3.3,
  },
];

export function shannonEntropy(value: string): number {
  if (!value) return 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  const len = value.length;
  for (const count of counts.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function isLikelyPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (PLACEHOLDER_VALUE_PATTERN.test(trimmed)) return true;
  if (/^(.)\1{5,}$/.test(trimmed)) return true; // e.g. "aaaaaa" or "******"
  if (/your[_-].*here|replace[_-].*with|put[_-].*here|dummy|example/i.test(trimmed)) {
    return true;
  }
  if (/^\$\{.*\}$|^process\.env\.|^os\.environ/.test(trimmed)) return true;
  return false;
}

export function maskSecret(value: string): string {
  const clean = value.replace(/\r?\n/g, ' ');
  if (clean.length <= 8) {
    return clean.slice(0, 2) + '••••';
  }
  if (clean.length <= 16) {
    return `${clean.slice(0, 4)}••••${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 6)}••••••${clean.slice(-4)}`;
}

function buildLineOffsets(content: string): number[] {
  const offsets = [0];
  for (let i = 0; i < content.length; i++) {
    if (content.charCodeAt(i) === 10) {
      offsets.push(i + 1);
    }
  }
  return offsets;
}

function indexToLineCol(offsets: number[], index: number): { line: number; column: number } {
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid] <= index) lo = mid + 1;
    else hi = mid - 1;
  }
  const lineIdx = Math.max(0, hi);
  return {
    line: lineIdx + 1,
    column: index - offsets[lineIdx] + 1,
  };
}

function getMaskedLinePreview(
  content: string,
  offsets: number[],
  line: number,
  secretValue: string,
  masked: string,
): string {
  const lineStart = offsets[line - 1] ?? 0;
  const nextStart = offsets[line] ?? content.length;
  const rawLine = content.slice(lineStart, nextStart).replace(/\r?\n$/, '');
  const firstSecretLine = secretValue.split(/\r?\n/)[0] ?? secretValue;
  const preview = rawLine.replace(firstSecretLine, masked).trim();
  return preview.length > 140 ? preview.slice(0, 137) + '...' : preview;
}

export function buildCustomRules(patterns?: string[]): SecretRule[] {
  if (!patterns || patterns.length === 0) return [];
  const rules: SecretRule[] = [];
  patterns.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    try {
      rules.push({
        id: `custom-${idx + 1}`,
        name: `Custom Pattern #${idx + 1}`,
        severity: 'high',
        category: 'generic',
        pattern: new RegExp(trimmed, 'g'),
      });
    } catch {
      // Skip invalid user regex gracefully
    }
  });
  return rules;
}

export function scanSecretsInText(
  filePath: string,
  content: string,
  customPatterns?: string[],
): SecretFinding[] {
  if (!content) return [];

  // Skip obvious .env.example / .env.sample / .env.template for env-secret rule to avoid template noise
  const isExampleEnv = /\.env\.(example|sample|template|dist)$/i.test(filePath);
  const rules = [...BUILTIN_SECRET_RULES, ...buildCustomRules(customPatterns)];
  const offsets = buildLineOffsets(content);
  const rawMatches: Array<{
    rule: SecretRule;
    start: number;
    end: number;
    value: string;
  }> = [];

  for (const rule of rules) {
    if (rule.filePattern && !rule.filePattern.test(filePath)) continue;
    if (rule.id === 'env-secret' && isExampleEnv) continue;

    const rx = new RegExp(rule.pattern.source, rule.pattern.flags.includes('g') ? rule.pattern.flags : rule.pattern.flags + 'g');
    let match: RegExpExecArray | null;
    while ((match = rx.exec(content)) !== null) {
      if (match[0].length === 0) {
        rx.lastIndex += 1;
        continue;
      }

      const groupIdx = rule.secretGroup ?? 0;
      const secretVal = match[groupIdx];
      if (!secretVal) continue;

      if (isLikelyPlaceholder(secretVal)) continue;
      if (rule.minEntropy && shannonEntropy(secretVal) < rule.minEntropy) continue;

      let start = match.index;
      if (groupIdx > 0) {
        const innerIdx = match[0].indexOf(secretVal);
        if (innerIdx >= 0) start += innerIdx;
      }
      const end = start + secretVal.length;

      rawMatches.push({ rule, start, end, value: secretVal });
    }
  }

  // Deduplicate overlapping matches: prefer higher severity, then earlier rule / longer match
  const severityRank: Record<SecretRule['severity'], number> = {
    critical: 3,
    high: 2,
    medium: 1,
  };
  rawMatches.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (severityRank[b.rule.severity] !== severityRank[a.rule.severity]) {
      return severityRank[b.rule.severity] - severityRank[a.rule.severity];
    }
    return b.end - a.end;
  });

  const accepted: typeof rawMatches = [];
  for (const candidate of rawMatches) {
    const overlaps = accepted.some(
      (prev) => candidate.start < prev.end && candidate.end > prev.start,
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  const findings: SecretFinding[] = accepted.map((item, idx) => {
    const { line, column } = indexToLineCol(offsets, item.start);
    const maskedValue = maskSecret(item.value);
    const tag = item.rule.id.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    return {
      id: `${filePath}:${line}:${column}:${item.rule.id}:${idx}`,
      ruleId: item.rule.id,
      ruleName: item.rule.name,
      category: item.rule.category,
      severity: item.rule.severity,
      filePath,
      line,
      column,
      matchStart: item.start,
      matchEnd: item.end,
      maskedValue,
      linePreview: getMaskedLinePreview(content, offsets, line, item.value, maskedValue),
      placeholder: `[REDACTED:${tag}]`,
    };
  });

  return findings;
}

export class RedactionSession {
  private readonly valueToTag = new Map<string, string>();
  private readonly ruleCounters = new Map<string, number>();

  redactFile(
    filePath: string,
    content: string,
    findings: SecretFinding[],
    options?: {
      disabledRuleIds?: Set<string>;
      disabledFindingIds?: Set<string>;
    },
  ): { content: string; records: RedactionRecord[] } {
    if (!findings.length) {
      return { content, records: [] };
    }

    const active = findings
      .filter((f) => {
        if (options?.disabledRuleIds?.has(f.ruleId)) return false;
        if (options?.disabledFindingIds?.has(f.id)) return false;
        return true;
      })
      .sort((a, b) => a.matchStart - b.matchStart);

    if (!active.length) {
      return { content, records: [] };
    }

    let cursor = 0;
    let out = '';
    const records: RedactionRecord[] = [];

    for (const f of active) {
      if (f.matchStart < cursor || f.matchEnd > content.length) continue;
      const rawSecret = content.slice(f.matchStart, f.matchEnd);
      const tag = this.getDeterministicPlaceholder(f.ruleId, rawSecret);
      out += content.slice(cursor, f.matchStart) + tag;
      cursor = f.matchEnd;
      records.push({
        placeholder: tag,
        ruleId: f.ruleId,
        ruleName: f.ruleName,
        severity: f.severity,
        filePath,
        line: f.line,
        maskedValue: f.maskedValue,
      });
    }
    out += content.slice(cursor);

    return { content: out, records };
  }

  private getDeterministicPlaceholder(ruleId: string, secretValue: string): string {
    const key = `${ruleId}::${secretValue}`;
    const existing = this.valueToTag.get(key);
    if (existing) return existing;

    const nextNum = (this.ruleCounters.get(ruleId) ?? 0) + 1;
    this.ruleCounters.set(ruleId, nextNum);
    const label = ruleId.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const placeholder = `[REDACTED:${label}#${nextNum}]`;
    this.valueToTag.set(key, placeholder);
    return placeholder;
  }
}
