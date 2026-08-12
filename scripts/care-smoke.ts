// Füstteszt a gondozási keresőhöz (DB és LLM nélkül fut).
import { searchCare } from '../core/care-search.js';
import { checkSensitive } from '../core/escalation.js';

const careQueries = [
  'sötét északi szobába milyen fény kell',
  'a levél sárgul, túl sok vizet kap?',
  'van macskám, melyik növény biztonságos',
  'mikor kell átültetni a növényt',
];

console.log('=== searchCare ===');
for (const q of careQueries) {
  const hits = searchCare(q);
  console.log(`\nKérdés: "${q}" -> ${hits.length} találat`);
  for (const h of hits) console.log(`  • ${h.source.ref}\n    ${h.snippet.slice(0, 100)}…`);
}

console.log('\n=== checkSensitive (eszkalációs pre-check) ===');
const msgs = [
  'A tegnap rendelt fikuszom fonnyad, pénzt akarok visszakapni',
  'Hol tart a csomagom, mikor hozza a futár?',
  'Milyen árnyékos szobanövényt ajánlasz?', // NEM érzékeny (árnyék != ár)
  'Állíts össze egy csomagot 3 növényből', // NEM érzékeny (növénycsomag)
  'Mennyibe kerül a monstera?', // NEM érzékeny (nyilvános ár)
];
for (const m of msgs) {
  const r = checkSensitive(m);
  console.log(`  [${r.sensitive ? 'ESZKALÁL' : '   ok   '}] ${m}${r.matched ? `  (talált: "${r.matched}")` : ''}`);
}
