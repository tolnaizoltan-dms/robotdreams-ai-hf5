// core/care-search.ts — könnyű, forrásmegjelöléses lekérdező a gondozási tudásbázis felett.
//
// A HF3 RAG-elvét viszi tovább (retrieval + grounding + forráshivatkozás), de nehéz infra
// (pgvector/Ollama) nélkül: lexikai keresés a `care_kb/*.md` szekciói felett, küszöbbel.
// Ha egyetlen szekció sem éri el a relevancia-küszöböt -> found:false, és az agent NEM találgat.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Source } from './types.js';

const CARE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'care_kb');

// Magyar stopszavak — kiszűrjük őket, hogy a relevancia a tartalmi szavakra épüljön.
const STOPWORDS = new Set([
  'a', 'az', 'egy', 'és', 'vagy', 'de', 'hogy', 'nem', 'is', 'meg', 'ha', 'csak',
  'már', 'még', 'ez', 'azt', 'ezt', 'mint', 'mi', 'mit', 'mik', 'milyen', 'hogyan',
  'kell', 'van', 'lesz', 'volt', 'lehet', 'való', 'ami', 'amit', 'aki', 'ott', 'itt',
  'nekem', 'neki', 'te', 'ön', 'én', 'mi', 'ők', 'ő', 'be', 'ki', 'fel', 'le', 'rá',
  'kb', 'pl', 'stb', 'ilyen', 'olyan', 'ezek', 'azok', 'sok', 'kevés', 'jó', 'rossz',
  'növény', 'növényt', 'növényem', 'növénye', 'növények', // túl általános ebben a KB-ban
]);

type Section = {
  file: string;
  docTitle: string;
  sectionTitle: string;
  body: string;
  freq: Map<string, number>;
};

// Konzervatív magyar tővesítés: a leggyakoribb rag-/jel-toldalékokat vágja le, hogy
// a "macskám" ~ "macska", "vizet" ~ "víz" egyezzen. Csak akkor vág, ha a tő elég hosszú
// marad, és a záró hosszú magánhangzót röviddé alakítja (macská -> macska).
const SUFFIXES = [
  'aimat', 'eimet', 'aink', 'eink', 'unk', 'ünk', 'tok', 'tek', 'tök',
  'nak', 'nek', 'val', 'vel', 'ban', 'ben', 'ból', 'ből', 'nál', 'nél',
  'hoz', 'hez', 'höz', 'ról', 'ről', 'tól', 'től', 'ként', 'juk', 'jük',
  'ba', 'be', 'ra', 're', 'on', 'en', 'ön', 'an', 'at', 'et', 'ot', 'öt',
  'ak', 'ek', 'ok', 'ök', 'am', 'em', 'om', 'öm', 'ad', 'ed', 'od', 'öd',
  'ja', 'je', 'át', 'ét', 'ig', 'ul', 'ül', 'va', 've', 'ni',
  'm', 't', 'k', 'd',
];

function stem(token: string): string {
  for (const suf of SUFFIXES) {
    if (token.endsWith(suf) && token.length - suf.length >= 4) {
      const base = token.slice(0, -suf.length);
      return base.replace(/á$/, 'a').replace(/é$/, 'e');
    }
  }
  return token;
}

function tokenize(text: string): string[] {
  const lower = text.toLowerCase();
  const matches = lower.match(/[a-záéíóöőúüű0-9]+/g) ?? [];
  return matches
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    .map(stem)
    .filter((t) => t.length >= 3);
}

function buildFreq(tokens: string[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const t of tokens) freq.set(t, (freq.get(t) ?? 0) + 1);
  return freq;
}

function loadSections(): Section[] {
  const sections: Section[] = [];
  let files: string[] = [];
  try {
    files = readdirSync(CARE_DIR).filter((f) => f.endsWith('.md')).sort();
  } catch {
    return sections; // ha nincs KB mappa, üres — a grounding "found:false"-t ad
  }

  for (const file of files) {
    const raw = readFileSync(join(CARE_DIR, file), 'utf-8');
    const lines = raw.split('\n');
    let docTitle = file.replace(/\.md$/, '');
    let sectionTitle = 'Bevezető';
    let buffer: string[] = [];

    const flush = () => {
      const body = buffer.join('\n').trim();
      if (body.length > 0) {
        const tokens = tokenize(`${sectionTitle}\n${body}`);
        sections.push({ file, docTitle, sectionTitle, body, freq: buildFreq(tokens) });
      }
      buffer = [];
    };

    for (const line of lines) {
      if (line.startsWith('# ')) {
        flush();
        docTitle = line.slice(2).trim();
        sectionTitle = docTitle;
      } else if (line.startsWith('## ')) {
        flush();
        sectionTitle = line.slice(3).trim();
      } else {
        buffer.push(line);
      }
    }
    flush();
  }
  return sections;
}

const SECTIONS: Section[] = loadSections();

export type CareHit = { source: Source; snippet: string };

function snippet(body: string, max = 240): string {
  const oneLine = body.replace(/\s+/g, ' ').trim();
  return oneLine.length <= max ? oneLine : oneLine.slice(0, max).trimEnd() + '…';
}

/**
 * Lexikai keresés a gondozási tudásbázisban, relevancia-küszöbbel.
 * Egy szekció akkor releváns, ha legalább 2 különböző tartalmi kulcsszó egyezik,
 * VAGY egyetlen kulcsszó legalább 3-szor szerepel (erős témaegyezés).
 */
export function searchCare(query: string, topK = 3): CareHit[] {
  const terms = Array.from(new Set(tokenize(query)));
  if (terms.length === 0) return [];

  const scored = SECTIONS.map((s) => {
    let score = 0;
    let matched = 0;
    for (const term of terms) {
      const f = s.freq.get(term) ?? 0;
      if (f > 0) {
        matched += 1;
        score += Math.min(f, 3);
      }
    }
    return { s, score, matched };
  });

  const relevant = scored
    .filter((r) => r.matched >= 2 || r.score >= 3)
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .slice(0, topK);

  return relevant.map((r) => ({
    source: {
      type: 'care',
      ref: `Gondozási útmutató: ${r.s.docTitle} › ${r.s.sectionTitle}`,
    },
    snippet: snippet(r.s.body),
  }));
}

export const searchCareGuidesToolDef = {
  name: 'searchCareGuides',
  description:
    'Keresés a gondozási tudásbázisban (fény, öntözés, gyakori hibák, állatbarát/gyerekbarát, átültetés). ' +
    'Gondozási/„hogyan”-kérdéseknél MINDIG ezt hívd, és csak a visszaadott találatokra alapozd a választ. ' +
    'Ha üres a találat, ne találgass.',
  input_schema: {
    type: 'object' as const,
    properties: {
      query: {
        type: 'string',
        description: 'A vásárló gondozási kérdésének kulcsszavai (pl. "sárgul levél túlöntözés").',
      },
    },
    required: ['query'] as string[],
  },
} as const;
