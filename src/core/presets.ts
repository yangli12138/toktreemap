import fs from 'node:fs';
import path from 'node:path';
import type { PromptRecipeId, SavedPreset } from './types.js';

export const CONFIG_FILENAME = '.toktreemap.json';

export interface TokTreemapConfigFile {
  version: number;
  presets: SavedPreset[];
  customRedactPatterns?: string[];
  exclude?: string[];
}

export interface PromptRecipe {
  id: PromptRecipeId;
  labelEn: string;
  labelZh: string;
  prompt: string;
}

export const PROMPT_RECIPES: PromptRecipe[] = [
  {
    id: 'none',
    labelEn: 'None (Raw Context)',
    labelZh: '无（纯代码上下文）',
    prompt: '',
  },
  {
    id: 'bug-hunt',
    labelEn: 'Bug Diagnosis',
    labelZh: 'Bug 定位与排查',
    prompt:
      'Analyze the codebase below to identify bugs, edge cases, race conditions, or error-handling gaps. For each issue, cite the exact file path and line, explain root cause, and propose a minimal safe fix.',
  },
  {
    id: 'code-review',
    labelEn: 'Code Review & Security',
    labelZh: '代码审查与安全审计',
    prompt:
      'Perform a thorough senior-level code review covering correctness, security vulnerabilities, performance bottlenecks, and maintainability. Prioritize high-impact findings with concrete code suggestions.',
  },
  {
    id: 'architecture',
    labelEn: 'Architecture Walkthrough',
    labelZh: '架构梳理与导读',
    prompt:
      'Explain the overall architecture, key modules, data flow, and entry points of the code below. Highlight coupling points and suggest clean extension points for new features.',
  },
  {
    id: 'refactor',
    labelEn: 'Refactor Plan',
    labelZh: '重构方案设计',
    prompt:
      'Propose a pragmatic, incremental refactoring plan for the files below to reduce complexity and improve testability without breaking external behavior.',
  },
  {
    id: 'unit-tests',
    labelEn: 'Generate Unit Tests',
    labelZh: '编写单元测试',
    prompt:
      'Write comprehensive unit tests covering happy paths, boundary conditions, and error states for the core logic below, following the conventions already present in this repository.',
  },
];

export function getPromptRecipeText(id?: PromptRecipeId): string {
  if (!id || id === 'none') return '';
  return PROMPT_RECIPES.find((r) => r.id === id)?.prompt ?? '';
}

export function loadConfigFile(rootDir: string): TokTreemapConfigFile {
  const fullPath = path.join(rootDir, CONFIG_FILENAME);
  try {
    if (!fs.existsSync(fullPath)) {
      return { version: 1, presets: [] };
    }
    const raw = fs.readFileSync(fullPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<TokTreemapConfigFile>;
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      presets: Array.isArray(parsed.presets) ? parsed.presets : [],
      customRedactPatterns: Array.isArray(parsed.customRedactPatterns)
        ? parsed.customRedactPatterns
        : undefined,
      exclude: Array.isArray(parsed.exclude) ? parsed.exclude : undefined,
    };
  } catch {
    return { version: 1, presets: [] };
  }
}

export function savePresetToConfig(rootDir: string, preset: SavedPreset): TokTreemapConfigFile {
  const config = loadConfigFile(rootDir);
  const idx = config.presets.findIndex((p) => p.name === preset.name);
  if (idx >= 0) {
    config.presets[idx] = preset;
  } else {
    config.presets.push(preset);
  }
  const fullPath = path.join(rootDir, CONFIG_FILENAME);
  fs.writeFileSync(fullPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  return config;
}

export function deletePresetFromConfig(rootDir: string, presetName: string): TokTreemapConfigFile {
  const config = loadConfigFile(rootDir);
  config.presets = config.presets.filter((p) => p.name !== presetName);
  const fullPath = path.join(rootDir, CONFIG_FILENAME);
  fs.writeFileSync(fullPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  return config;
}
