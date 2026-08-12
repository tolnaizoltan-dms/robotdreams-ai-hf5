// core/logger.ts — a HF1 naplózás kiterjesztve: session, források, eszkaláció, költség, késleltetés.
// A kérdést PII-redakcióval mentjük (e-mail, telefonszám, hosszú számsorok kimaszkolva).
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LogEntry } from './types.js';

const LOGS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'logs');

export function redactPii(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(?:\+?\d[\s-]?){7,}/g, '[telefon]');
}

export async function writeLog(entry: LogEntry): Promise<void> {
  await mkdir(LOGS_DIR, { recursive: true });
  // Napi egy fájl, hogy a heti/havi összesítő könnyen legyűjthető legyen.
  const day = entry.timestamp.slice(0, 10);
  const filepath = join(LOGS_DIR, `${day}.jsonl`);
  await appendFile(filepath, JSON.stringify(entry) + '\n', 'utf-8');
}
