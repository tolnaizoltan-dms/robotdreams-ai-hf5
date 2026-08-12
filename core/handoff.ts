// core/handoff.ts — az eszkalációs store: a rendszer TÉNYLEG embert hív (nem csak kiírja).
//
// Amit ténylegesen csinál:
//  - létrehoz egy handoff rekordot (handoffs/<id>.json) — ez ÉLES (valódi fájl keletkezik);
//  - "értesíti" az emberi kaput: sort ír a handoffs/notifications.log-ba + konzolra — ez MOCK.
// A README egyértelműen jelöli, mi éles és mi mock.
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { EscalationReason, Handoff, Source } from './types.js';

const HANDOFF_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'handoffs');

let counter = 0;

function makeId(timestamp: string): string {
  counter += 1;
  const slug = timestamp.replace(/[:.]/g, '-');
  return `hf-${slug}-${String(counter).padStart(3, '0')}`;
}

export type CreateHandoffInput = {
  timestamp: string;
  sessionId: string;
  customerMessage: string; // már PII-redaktált
  conversation: { role: 'user' | 'assistant'; text: string }[];
  citedSources: Source[];
  reason: EscalationReason;
};

export async function createHandoff(input: CreateHandoffInput): Promise<Handoff> {
  await mkdir(HANDOFF_DIR, { recursive: true });
  const id = makeId(input.timestamp);
  const handoff: Handoff = {
    id,
    createdAt: input.timestamp,
    sessionId: input.sessionId,
    customerMessage: input.customerMessage,
    conversation: input.conversation,
    citedSources: input.citedSources,
    reason: input.reason,
    status: 'open',
  };

  // ÉLES: a rekord fájlba írása.
  await writeFile(
    join(HANDOFF_DIR, `${id}.json`),
    JSON.stringify(handoff, null, 2),
    'utf-8',
  );

  // MOCK: emberi kapu értesítése (PoC-ban sor-fájl + konzol; élesben helpdesk/e-mail lenne).
  const note = `[${input.timestamp}] notified: ügyfélszolgálat — handoff ${id} (ok: ${input.reason})\n`;
  await appendFile(join(HANDOFF_DIR, 'notifications.log'), note, 'utf-8');
  console.log(`🔔 ${note.trim()}`);

  return handoff;
}
