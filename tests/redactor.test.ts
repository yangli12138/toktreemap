import { describe, expect, it } from 'vitest';
import { RedactionSession, scanSecretsInText } from '../src/core/redactor.js';

// Construct synthetic test fixtures dynamically so secret scanners on our own repo never flag real keys
const FAKE_AWS = 'AKIA' + '7Q2W9E4R6T8Y1U3I';
const FAKE_OPENAI = 'sk-proj-' + 'AbCdEf1234567890XyZ9876543210QwErTy';
const FAKE_GH = 'ghp_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
const FAKE_DB = 'postgres://admin:' + 'Sup3rS3cretP@ss' + '@db.internal.local:5432/prod';
const FAKE_PEM = [
  '-----BEGIN ' + 'RSA PRIVATE KEY-----',
  'MIIEpAIBAAKCAQEA0Z3VS5JJcds3xfn/ygWyF8PbnGy0AHB7Mhgw',
  '-----END ' + 'RSA PRIVATE KEY-----',
].join('\n');

describe('secret redactor', () => {
  it('detects cloud, AI, VCS, database and PEM secrets with deterministic placeholders', () => {
    const sample = `
const aws = "${FAKE_AWS}";
const openai = "${FAKE_OPENAI}";
const openaiAgain = "${FAKE_OPENAI}";
const gh = "${FAKE_GH}";
const dbUrl = "${FAKE_DB}";
const key = \`${FAKE_PEM}\`;
`;
    const findings = scanSecretsInText('src/config.ts', sample);
    const ruleIds = new Set(findings.map((f) => f.ruleId));

    expect(ruleIds.has('aws-access-key')).toBe(true);
    expect(ruleIds.has('openai-key')).toBe(true);
    expect(ruleIds.has('github-token')).toBe(true);
    expect(ruleIds.has('database-url')).toBe(true);
    expect(ruleIds.has('private-key')).toBe(true);

    const session = new RedactionSession();
    const { content, records } = session.redactFile('src/config.ts', sample, findings);

    expect(content).not.toContain(FAKE_AWS);
    expect(content).not.toContain(FAKE_OPENAI);
    expect(content).not.toContain(FAKE_GH);
    expect(content).not.toContain('Sup3rS3cretP@ss');
    expect(content).not.toContain('MIIEpAIBAAKCAQEA');

    // Same secret value should get the same deterministic placeholder #1
    const openaiRecords = records.filter((r) => r.ruleId === 'openai-key');
    expect(openaiRecords).toHaveLength(2);
    expect(openaiRecords[0].placeholder).toBe('[REDACTED:OPENAI_KEY#1]');
    expect(openaiRecords[1].placeholder).toBe('[REDACTED:OPENAI_KEY#1]');
  });

  it('ignores obvious placeholder values and .env.example templates', () => {
    const safeEnv = `
OPENAI_API_KEY=your_api_key_here
DB_PASSWORD=changeme
SECRET_TOKEN=\${SECRET_TOKEN}
`;
    expect(scanSecretsInText('.env', safeEnv)).toHaveLength(0);

    const exampleEnv = `API_KEY=AbCdEfGhIjKlMnOpQrStUvWx`;
    expect(scanSecretsInText('.env.example', exampleEnv)).toHaveLength(0);
    expect(scanSecretsInText('.env', exampleEnv).length).toBeGreaterThan(0);
  });

  it('supports custom user regex patterns and disabling rules', () => {
    const text = 'const internal = "ACME-948271"; const key = "' + FAKE_AWS + '";';
    const findings = scanSecretsInText('src/app.ts', text, ['ACME-[0-9]{6}']);
    expect(findings.some((f) => f.ruleId === 'custom-1')).toBe(true);

    const session = new RedactionSession();
    const { content } = session.redactFile('src/app.ts', text, findings, {
      disabledRuleIds: new Set(['aws-access-key']),
    });
    expect(content).toContain('[REDACTED:CUSTOM_1#1]');
    expect(content).toContain(FAKE_AWS);
  });
});
