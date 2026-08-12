// core/ask-agent.ts — a customer-facing agent.
//
// A MEGLÉVŐ HF1 askAgent-loopot (Anthropic SDK, többlépéses tool-hívás) használja újra, kibővítve:
//  - customer system prompt (csak publikus adat, kötelező forrás),
//  - harmadik tool: searchCareGuides (gondozási RAG, forrásmegjelöléssel),
//  - eszkalációs kapu (érzékeny téma pre-check + modell által jelzett bizonytalanság) -> handoff,
//  - kiterjesztett naplózás (session, források, eszkaláció, költség, késleltetés).
import Anthropic from '@anthropic-ai/sdk';
import type { MessageParam } from '@anthropic-ai/sdk/resources/messages.js';
import { runSql, runSqlToolDef } from './run-sql.js';
import { listCategories, listCategoriesToolDef } from './list-categories.js';
import { searchCare, searchCareGuidesToolDef } from './care-search.js';
import { checkSensitive } from './escalation.js';
import { createHandoff } from './handoff.js';
import { estimateCostUsd } from './cost.js';
import { redactPii, writeLog } from './logger.js';
import { CUSTOMER_SYSTEM_PROMPT, ESCALATION_MARKER } from './prompts.js';
import type { CustomerAnswer, EscalationReason, Source } from './types.js';

const MAX_TURNS = 8;

const HANDOFF_TEXT: Record<EscalationReason, string> = {
  sensitive_topic:
    'Ezt az ügyet átadtam egy kollégának — hamarosan jelentkezik. 🌿 Rendeléssel, szállítással, visszatérítéssel, számlával vagy reklamációval kapcsolatban munkatársunk tud pontosan segíteni. Addig is szívesen segítek növényválasztásban vagy gondozásban!',
  model_uncertain:
    'Erre most nem találtam biztos választ a katalógusunkban és a gondozási útmutatóinkban, ezért átadtam egy kollégának, aki pontosan tud segíteni. 🌿 Közben kérdezhetsz növényválasztásról vagy gondozásról is!',
  max_turns:
    'Ez az ügy összetettebb, mint amit itt biztosan meg tudok oldani, ezért átadtam egy kollégának. 🌿',
};

export type AskCustomerInput = {
  message: string;
  sessionId: string;
  history: MessageParam[];
};

export type AskCustomerOutput = {
  result: CustomerAnswer;
  history: MessageParam[];
};

function dedupeSources(sources: Source[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const s of sources) {
    const key = `${s.type}:${s.ref}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

function catalogSourcesFromRows(rows: Record<string, unknown>[]): Source[] {
  const out: Source[] = [];
  for (const row of rows.slice(0, 5)) {
    const name = row['name'];
    if (typeof name === 'string') {
      const latin = row['latin_name'];
      const ref = typeof latin === 'string' ? `Katalógus: ${name} (${latin})` : `Katalógus: ${name}`;
      out.push({ type: 'catalog', ref });
    }
  }
  if (out.length === 0 && rows.length > 0) {
    out.push({ type: 'catalog', ref: 'Katalógus: products (nyilvános termékadatok)' });
  }
  return out;
}

// A HF1 loop customer-változata. Visszaadja a nyers választ + forrásokat + eszkalációs jelzést.
async function runAgentLoop(
  messages: MessageParam[],
): Promise<{
  answer: string;
  sources: Source[];
  escalatedByModel: boolean;
  reachedMaxTurns: boolean;
  inputTokens: number;
  outputTokens: number;
}> {
  const anthropic = new Anthropic();
  const model = process.env.ANTHROPIC_MODEL ?? 'claude-haiku-4-5';
  const sources: Source[] = [];
  let inputTokens = 0;
  let outputTokens = 0;
  let finalAnswer = '';
  let reachedMaxTurns = true;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await anthropic.messages.create({
      model,
      max_tokens: 1024,
      system: [
        { type: 'text', text: CUSTOMER_SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
      ],
      tools: [runSqlToolDef, listCategoriesToolDef, searchCareGuidesToolDef],
      messages,
    });

    inputTokens += response.usage.input_tokens;
    outputTokens += response.usage.output_tokens;

    if (response.stop_reason === 'end_turn') {
      const textBlock = response.content.find((b) => b.type === 'text');
      finalAnswer = textBlock?.type === 'text' ? textBlock.text : '';
      reachedMaxTurns = false;
      break;
    }

    if (response.stop_reason === 'tool_use') {
      messages.push({ role: 'assistant', content: response.content });
      const toolResults: Array<{ type: 'tool_result'; tool_use_id: string; content: string }> = [];

      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;
        let content: string;
        try {
          if (block.name === 'runSql') {
            const result = await runSql(block.input);
            sources.push(...catalogSourcesFromRows(result.rows));
            content = JSON.stringify(result.rows);
          } else if (block.name === 'listCategories') {
            content = JSON.stringify(await listCategories());
          } else if (block.name === 'searchCareGuides') {
            const query = (block.input as { query?: string }).query ?? '';
            const hits = searchCare(query);
            sources.push(...hits.map((h) => h.source));
            content = JSON.stringify(
              hits.length > 0
                ? hits.map((h) => ({ source: h.source.ref, snippet: h.snippet }))
                : { note: 'Nincs releváns találat a gondozási tudásbázisban.' },
            );
          } else {
            content = `Ismeretlen eszköz: ${block.name}`;
          }
        } catch (err) {
          content = `Hiba: ${err instanceof Error ? err.message : String(err)}`;
        }
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content });
      }

      messages.push({ role: 'user', content: toolResults });
      continue;
    }

    // Váratlan stop_reason (max_tokens, pause_turn): kiszedjük a szöveget és kilépünk.
    const textBlock = response.content.find((b) => b.type === 'text');
    finalAnswer = textBlock?.type === 'text' ? textBlock.text : '';
    reachedMaxTurns = false;
    break;
  }

  const escalatedByModel = finalAnswer.includes(ESCALATION_MARKER);
  return {
    answer: escalatedByModel ? '' : finalAnswer.trim(),
    sources: dedupeSources(sources),
    escalatedByModel,
    reachedMaxTurns: reachedMaxTurns && finalAnswer === '',
    inputTokens,
    outputTokens,
  };
}

// MOCK üzemmód (MOCK_LLM=1): LLM/kulcs nélkül exercise-eli a valódi tooljainkat
// (gondozási keresés + read-only SQL). NEM a leadott demóhoz — csak fejlesztői füstteszt.
async function mockLoop(
  message: string,
): Promise<{ answer: string; sources: Source[] }> {
  const sources: Source[] = [];
  const parts: string[] = ['(MOCK válasz — LLM nélkül, a valódi katalógus + gondozási KB alapján.)'];

  try {
    const sql = await runSql({
      query:
        "SELECT name, latin_name, COALESCE(sale_price, price) AS ar, light, watering, stock FROM products WHERE stock > 0 ORDER BY rating DESC LIMIT 3",
    });
    sources.push(...catalogSourcesFromRows(sql.rows));
    const list = sql.rows
      .map((r) => `• ${String(r['name'])} — ${String(r['ar'])} Ft (fény: ${String(r['light'])})`)
      .join('\n');
    if (list) parts.push('Katalógusból:\n' + list);
  } catch (e) {
    parts.push('(A katalógus-lekérdezés nem futott — fut a Postgres? `docker compose up -d && npm run seed`)');
  }

  const care = searchCare(message);
  if (care.length > 0) {
    sources.push(...care.map((h) => h.source));
    parts.push('Gondozás:\n' + care.map((h) => `• ${h.snippet}`).join('\n'));
  }

  return { answer: parts.join('\n\n'), sources: dedupeSources(sources) };
}

export async function askCustomerAgent(input: AskCustomerInput): Promise<AskCustomerOutput> {
  const { message, sessionId } = input;
  const started = Date.now();
  const timestamp = new Date().toISOString();
  const redactedMessage = redactPii(message);

  // A beszélgetés a modellnek: a korábbi történet + az aktuális üzenet.
  const history: MessageParam[] = [...input.history];
  const priorTurns = history
    .filter((m) => typeof m.content === 'string')
    .map((m) => ({ role: m.role as 'user' | 'assistant', text: String(m.content) }));

  let answer = '';
  let sources: Source[] = [];
  let escalated = false;
  let reason: EscalationReason | null = null;
  let handoffId: string | null = null;
  let inputTokens = 0;
  let outputTokens = 0;

  // 1) Érzékeny téma pre-check — az LLM meghívása ELŐTT (determinisztikus, olcsó).
  const sensitive = checkSensitive(message);

  if (sensitive.sensitive) {
    reason = 'sensitive_topic';
    escalated = true;
    answer = HANDOFF_TEXT[reason];
  } else if (process.env.MOCK_LLM === '1') {
    const mock = await mockLoop(message);
    answer = mock.answer;
    sources = mock.sources;
  } else {
    // 2) A MEGLÉVŐ agent-loop (customer változat).
    const runMessages: MessageParam[] = [...history, { role: 'user', content: message }];
    const loop = await runAgentLoop(runMessages);
    inputTokens = loop.inputTokens;
    outputTokens = loop.outputTokens;
    sources = loop.sources;

    if (loop.escalatedByModel) {
      reason = 'model_uncertain';
      escalated = true;
      answer = HANDOFF_TEXT[reason];
    } else if (loop.reachedMaxTurns || loop.answer === '') {
      reason = 'max_turns';
      escalated = true;
      answer = HANDOFF_TEXT[reason];
    } else {
      answer = loop.answer;
    }
  }

  // 3) Eszkaláció esetén: TÉNYLEGES handoff + értesítés.
  if (escalated && reason) {
    const handoff = await createHandoff({
      timestamp,
      sessionId,
      customerMessage: redactedMessage,
      conversation: [...priorTurns, { role: 'user', text: redactedMessage }],
      citedSources: sources,
      reason,
    });
    handoffId = handoff.id;
  }

  const latencyMs = Date.now() - started;
  const costUsd = estimateCostUsd(inputTokens, outputTokens);

  const result: CustomerAnswer = {
    answer,
    sources,
    escalated,
    reason,
    handoffId,
    inputTokens,
    outputTokens,
    costUsd,
    latencyMs,
  };

  // 4) Naplózás (PII-redakcióval).
  await writeLog({
    timestamp,
    sessionId,
    question: redactedMessage,
    answer,
    sources,
    escalated,
    reason,
    handoffId,
    inputTokens,
    outputTokens,
    costUsd,
    latencyMs,
  });

  // 5) A session-történet frissítése (multi-turn): user üzenet + a megjelenített válasz.
  const updatedHistory: MessageParam[] = [
    ...history,
    { role: 'user', content: message },
    { role: 'assistant', content: answer },
  ];

  return { result, history: updatedHistory };
}
