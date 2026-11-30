import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

// Máy chủ tĩnh cho bản build E2E (dist-e2e/client): làm như Workers Static Assets trên production:
// header lấy từ `_headers` (CSP thật), đường dẫn lạ trả index.html (single-page-application).
// Không dùng `vite preview` vì plugin Cloudflare đọc .wrangler/deploy/config.json, file dùng
// chung với mọi lần build khác trong repo.
// Chạy: node e2e/server/serve.ts <thư mục> <cổng>

const [rootArg = 'dist-e2e/client', portArg = '4473'] = process.argv.slice(2);
const root = resolve(rootArg);
const port = Number(portArg);

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

interface HeaderRule {
  pattern: RegExp;
  headers: [string, string][];
}

/** Đọc `_headers` kiểu Cloudflare: dòng đường dẫn, rồi các dòng thụt vào "Tên: giá trị". */
function parseHeaders(source: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  for (const line of source.split('\n')) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const escaped = line
        .trim()
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      rules.push({ pattern: new RegExp(`^${escaped}$`), headers: [] });
      continue;
    }
    const separator = line.indexOf(':');
    rules.at(-1)?.headers.push([line.slice(0, separator).trim(), line.slice(separator + 1).trim()]);
  }
  return rules;
}

const rules = parseHeaders(await readFile(join(root, '_headers'), 'utf8').catch(() => ''));

function applyHeaders(response: ServerResponse, pathname: string): void {
  for (const rule of rules) {
    if (!rule.pattern.test(pathname)) continue;
    for (const [name, value] of rule.headers) response.setHeader(name, value);
  }
}

async function fileFor(pathname: string): Promise<string | null> {
  const candidate = normalize(join(root, decodeURIComponent(pathname)));
  if (!candidate.startsWith(root)) return null;
  const info = await stat(candidate).catch(() => null);
  return info?.isFile() ? candidate : null;
}

createServer(async (request, response) => {
  const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
  const file = (await fileFor(pathname)) ?? join(root, 'index.html');
  applyHeaders(response, pathname);
  response.setHeader('Content-Type', MIME_TYPES[extname(file)] ?? 'application/octet-stream');
  response.statusCode = 200;
  createReadStream(file).pipe(response);
}).listen(port, () => {
  process.stdout.write(`E2E static server: http://localhost:${port} (${root})\n`);
});
