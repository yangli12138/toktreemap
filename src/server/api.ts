import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUILTIN_SECRET_RULES,
  LLM_MODELS,
  PROMPT_RECIPES,
  RedactionSession,
  deletePresetFromConfig,
  expandDependencies,
  packRepository,
  savePresetToConfig,
  scanRepository,
  scanSecretsInText,
  toPosixPath,
  type PackOptions,
  type RepoScanResult,
  type SavedPreset,
} from '../core/index.js';
import { copyToClipboard } from './clipboard.js';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export interface ServerOptions {
  rootDir: string;
  port?: number;
  host?: string;
  webDistDir?: string;
  include?: string[];
  exclude?: string[];
}

export interface RunningServer {
  server: http.Server;
  url: string;
  port: number;
  host: string;
  close: () => Promise<void>;
}

function getDefaultWebDistDir(): string {
  const currentFile = fileURLToPath(import.meta.url);
  // dist/server/api.js -> dist/web
  return path.resolve(path.dirname(currentFile), '..', 'web');
}

function isAllowedHostHeader(hostHeader: string | undefined, bindHost: string): boolean {
  if (!hostHeader) return true;
  const hostname = hostHeader.split(':')[0]?.toLowerCase() ?? '';
  if (hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]') {
    return true;
  }
  return hostname === bindHost.toLowerCase();
}

function isAllowedOrigin(origin: string | undefined, bindHost: string): boolean {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const h = parsed.hostname.toLowerCase();
    return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === bindHost.toLowerCase();
  } catch {
    return false;
  }
}

async function readJsonBody<T>(req: http.IncomingMessage, maxBytes = 4 * 1024 * 1024): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve((raw ? JSON.parse(raw) : {}) as T);
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });

    req.on('error', reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

export async function startLocalServer(options: ServerOptions): Promise<RunningServer> {
  const rootDir = path.resolve(options.rootDir);
  const host = options.host ?? '127.0.0.1';
  const webDistDir = options.webDistDir ?? getDefaultWebDistDir();

  let cachedScan: RepoScanResult | null = null;
  const getScan = (forceRefresh = false): RepoScanResult => {
    if (!cachedScan || forceRefresh) {
      cachedScan = scanRepository({
        rootDir,
        include: options.include,
        exclude: options.exclude,
      });
    }
    return cachedScan;
  };

  // Pre-warm scan on startup
  getScan(true);

  const secretRuleMeta = BUILTIN_SECRET_RULES.map((r) => ({
    id: r.id,
    name: r.name,
    severity: r.severity,
    category: r.category,
  }));

  const server = http.createServer(async (req, res) => {
    try {
      if (!isAllowedHostHeader(req.headers.host, host)) {
        sendJson(res, 403, { error: 'Forbidden host header' });
        return;
      }

      const method = req.method ?? 'GET';
      const parsedUrl = new URL(req.url ?? '/', `http://${host}`);
      const pathname = parsedUrl.pathname;

      // Guard mutating endpoints against cross-origin browser requests
      if (method !== 'GET' && method !== 'HEAD') {
        if (!isAllowedOrigin(req.headers.origin, host)) {
          sendJson(res, 403, { error: 'Forbidden cross-origin request' });
          return;
        }
      }

      // --- API Routes ---
      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, { ok: true, repoName: getScan().repoName });
        return;
      }

      if (pathname === '/api/scan' && method === 'GET') {
        const refresh = parsedUrl.searchParams.get('refresh') === '1';
        const scan = getScan(refresh);
        sendJson(res, 200, {
          scan,
          models: LLM_MODELS,
          recipes: PROMPT_RECIPES,
          secretRules: secretRuleMeta,
        });
        return;
      }

      if (pathname === '/api/file' && method === 'GET') {
        const rawPath = parsedUrl.searchParams.get('path');
        const redact = parsedUrl.searchParams.get('redact') !== '0';
        if (!rawPath) {
          sendJson(res, 400, { error: 'Missing path parameter' });
          return;
        }
        const normPath = toPosixPath(rawPath);
        const absPath = path.resolve(rootDir, normPath);
        const relCheck = path.relative(rootDir, absPath);
        if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
          sendJson(res, 403, { error: 'Path escapes repository root' });
          return;
        }
        if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
          sendJson(res, 404, { error: 'File not found' });
          return;
        }

        const rawContent = fs.readFileSync(absPath, 'utf8');
        const findings = scanSecretsInText(normPath, rawContent);
        let content = rawContent;
        if (redact && findings.length > 0) {
          const session = new RedactionSession();
          content = session.redactFile(normPath, rawContent, findings).content;
        }

        sendJson(res, 200, {
          path: normPath,
          redacted: redact,
          content,
          findingsCount: findings.length,
        });
        return;
      }

      if (pathname === '/api/pack' && method === 'POST') {
        const body = await readJsonBody<Partial<PackOptions>>(req);
        const result = packRepository({
          rootDir,
          scanResult: getScan(),
          files: Array.isArray(body.files) ? body.files : undefined,
          format: body.format ?? 'xml',
          redact: body.redact ?? true,
          disabledRuleIds: Array.isArray(body.disabledRuleIds) ? body.disabledRuleIds : undefined,
          disabledFindingIds: Array.isArray(body.disabledFindingIds)
            ? body.disabledFindingIds
            : undefined,
          customRedactPatterns: Array.isArray(body.customRedactPatterns)
            ? body.customRedactPatterns
            : undefined,
          compression: body.compression ?? 'none',
          includeTree: body.includeTree ?? true,
          includeLineNumbers: body.includeLineNumbers ?? false,
          includeGitDiff: body.includeGitDiff ?? false,
          gitDiffBase: typeof body.gitDiffBase === 'string' ? body.gitDiffBase : undefined,
          promptRecipe: body.promptRecipe ?? 'none',
          customPrompt: typeof body.customPrompt === 'string' ? body.customPrompt : undefined,
          maxTokens: typeof body.maxTokens === 'number' ? body.maxTokens : undefined,
        });
        sendJson(res, 200, result);
        return;
      }

      if (pathname === '/api/deps' && method === 'POST') {
        const body = await readJsonBody<{
          files?: string[];
          depth?: number;
          direction?: 'imports' | 'importedBy' | 'both';
        }>(req);
        const scan = getScan();
        const graph = new Map(
          scan.files.map((f) => [f.path, { imports: f.imports, importedBy: f.importedBy }]),
        );
        const expanded = expandDependencies(body.files ?? [], graph, {
          depth: Math.min(4, Math.max(1, body.depth ?? 2)),
          direction: body.direction ?? 'both',
        });
        sendJson(res, 200, { files: expanded });
        return;
      }

      if (pathname === '/api/copy' && method === 'POST') {
        const body = await readJsonBody<{ text?: string }>(req, 32 * 1024 * 1024);
        if (typeof body.text !== 'string') {
          sendJson(res, 400, { error: 'Missing text field' });
          return;
        }
        const copied = copyToClipboard(body.text);
        sendJson(res, 200, { copied });
        return;
      }

      if (pathname === '/api/presets' && method === 'POST') {
        const preset = await readJsonBody<SavedPreset>(req);
        if (!preset || typeof preset.name !== 'string' || !preset.name.trim()) {
          sendJson(res, 400, { error: 'Preset name is required' });
          return;
        }
        const config = savePresetToConfig(rootDir, {
          ...preset,
          name: preset.name.trim(),
        });
        cachedScan = null;
        sendJson(res, 200, { presets: config.presets });
        return;
      }

      if (pathname === '/api/presets' && method === 'DELETE') {
        const name = parsedUrl.searchParams.get('name');
        if (!name) {
          sendJson(res, 400, { error: 'Missing preset name' });
          return;
        }
        const config = deletePresetFromConfig(rootDir, name);
        cachedScan = null;
        sendJson(res, 200, { presets: config.presets });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API route not found' });
        return;
      }

      // --- Static Web UI serving ---
      if (!fs.existsSync(webDistDir)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          `<!doctype html><html><body style="font-family:system-ui;padding:2rem;background:#0b101b;color:#e2e8f0">` +
            `<h2>TokTreemap API Server Running</h2>` +
            `<p>Web UI bundle not found at <code>${webDistDir}</code>. Run <code>npm run build:web</code> or <code>npm run dev:web</code>.</p>` +
            `</body></html>`,
        );
        return;
      }

      const safeReqPath = pathname === '/' ? '/index.html' : pathname;
      let targetFile = path.resolve(webDistDir, '.' + safeReqPath);
      const relAsset = path.relative(webDistDir, targetFile);
      if (relAsset.startsWith('..') || path.isAbsolute(relAsset)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
        targetFile = path.join(webDistDir, 'index.html');
      }

      const ext = path.extname(targetFile).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
      const data = fs.readFileSync(targetFile);
      res.writeHead(200, {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal server error';
      sendJson(res, 500, { error: msg });
    }
  });

  const desiredPort = options.port ?? 4321;
  const boundPort = await listenWithFallback(server, host, desiredPort);
  const url = `http://${host}:${boundPort}`;

  return {
    server,
    url,
    port: boundPort,
    host,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

function listenWithFallback(server: http.Server, host: string, startPort: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const maxAttempts = startPort === 0 ? 1 : 25;
    let attempt = 0;

    const tryListen = (port: number) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.removeListener('listening', onListening);
        if (err.code === 'EADDRINUSE' && attempt < maxAttempts - 1) {
          attempt += 1;
          tryListen(startPort + attempt);
          return;
        }
        reject(err);
      };

      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          resolve(addr.port);
        } else {
          resolve(port);
        }
      };

      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, host);
    };

    tryListen(startPort);
  });
}
