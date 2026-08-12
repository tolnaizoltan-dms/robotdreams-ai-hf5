// HF5 közös típusok.

export type SqlResult = {
  rows: Record<string, unknown>[];
  rowCount: number;
};

// Egy forrás, amit a válasz alá kiírunk a widgetben (grounding).
export type Source =
  | { type: 'catalog'; ref: string } // pl. "Katalógus: Anyósnyelv (Dracaena trifasciata)"
  | { type: 'care'; ref: string }; // pl. "Gondozási útmutató: Fény és elhelyezés › Alacsony fényű szoba"

export type EscalationReason =
  | 'sensitive_topic' // rendelés/reklamáció/szállítás/ár/garancia — üzleti/érzékeny ügy
  | 'model_uncertain' // az agent nem talált megalapozott választ, jelezte az átadást
  | 'max_turns'; // az agent elakadt (technikai biztonsági háló)

// A customer agent egy fordulójának eredménye.
export type CustomerAnswer = {
  answer: string;
  sources: Source[];
  escalated: boolean;
  reason: EscalationReason | null;
  handoffId: string | null;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
};

// Egy handoff (emberi átadás) rekord — a handoffs/*.json-ba mentve.
export type Handoff = {
  id: string;
  createdAt: string;
  sessionId: string;
  customerMessage: string; // PII-redakcióval
  conversation: { role: 'user' | 'assistant'; text: string }[];
  citedSources: Source[];
  reason: EscalationReason;
  status: 'open';
};

// Egy naplóbejegyzés — a logs/*.jsonl-be.
export type LogEntry = {
  timestamp: string;
  sessionId: string;
  question: string; // PII-redakcióval
  answer: string;
  sources: Source[];
  escalated: boolean;
  reason: EscalationReason | null;
  handoffId: string | null;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
};
