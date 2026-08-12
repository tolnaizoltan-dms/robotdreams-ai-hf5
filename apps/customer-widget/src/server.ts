// apps/customer-widget/src/server.ts
// A widget backendje: statikus fájlok kiszolgálása + egyetlen POST /api/chat végpont,
// ami a MEGLÉVŐ core askCustomerAgent-jét hívja (NEM duplikálja az agent-logikát).
import 'dotenv/config';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MessageParam } from '@anthropic-ai/sdk/resources/messages.js';
import { askCustomerAgent } from '../../../core/index.js';

const PORT = Number(process.env.PORT ?? 3005);
const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

// A beszélgetést csak összefűzni kell — memóriában, sessionId szerint. Nincs ügyfél-login.
const sessions = new Map<string, MessageParam[]>();

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(data);
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf-8');
}

async function serveStatic(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const urlPath = (req.url ?? '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  // Path-traversal védelem: a kért útnak a PUBLIC_DIR-en belül kell maradnia.
  const filePath = normalize(join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const file = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
    res.end(file);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 — nincs ilyen oldal');
  }
}

async function handleChat(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let payload: { sessionId?: string; message?: string };
  try {
    payload = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: 'Érvénytelen JSON.' });
  }

  const message = (payload.message ?? '').trim();
  const sessionId = (payload.sessionId ?? '').trim() || 'anon';
  if (!message) return sendJson(res, 400, { error: 'Üres üzenet.' });

  const history = sessions.get(sessionId) ?? [];
  try {
    const { result, history: updated } = await askCustomerAgent({ message, sessionId, history });
    sessions.set(sessionId, updated);
    return sendJson(res, 200, {
      answer: result.answer,
      sources: result.sources,
      escalated: result.escalated,
      reason: result.reason,
      handoffId: result.handoffId,
    });
  } catch (err) {
    console.error('Agent hiba:', err);
    return sendJson(res, 500, {
      error: 'Váratlan hiba történt. (Fut a Postgres és be van állítva az ANTHROPIC_API_KEY?)',
    });
  }
}

const server = createServer((req, res) => {
  const urlPath = (req.url ?? '/').split('?')[0];

  if (req.method === 'POST' && urlPath === '/api/chat') {
    void handleChat(req, res);
    return;
  }
  if (req.method === 'GET' && urlPath === '/api/health') {
    sendJson(res, 200, { ok: true, mockLlm: process.env.MOCK_LLM === '1', sessions: sessions.size });
    return;
  }
  if (req.method === 'GET') {
    void serveStatic(req, res);
    return;
  }
  res.writeHead(405).end('Method Not Allowed');
});

server.listen(PORT, () => {
  const mode = process.env.MOCK_LLM === '1' ? ' [MOCK_LLM]' : '';
  console.log(`\n🌿 Plantbase widget fut: http://localhost:${PORT}${mode}`);
  console.log(`   Nyisd meg a böngészőben, és beszélgess a chat-buborékkal.\n`);
});
