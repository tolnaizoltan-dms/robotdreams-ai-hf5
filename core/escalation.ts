// core/escalation.ts — eszkalációs kapu: mikor kell EMBERHEZ adni?
//
// Két kiváltó ok van (a másik, a "nincs megalapozott válasz", az agentből jön — lásd ask-agent.ts):
//  1) érzékeny/üzleti téma: rendelés, reklamáció, szállítás, visszatérítés, számla, garancia, sérülés.
// Fontos: a KATALÓGUS-ár NEM érzékeny (nyilvános), ezért az általános "mennyibe kerül" NEM eszkalál —
// csak a pénzügyi/rendelési viták. A "csomag" szó sem trigger, mert a katalógusban növénycsomagot is
// össze lehet állítani (legit kérés).

const SENSITIVE_PATTERNS: RegExp[] = [
  /rendel/, //  rendelés, rendeltem, megrendelés, rendelésszám
  /reklamáci/,
  /panasz/,
  /visszatérít/,
  /vissza\s*kap/, // vissza akarom kapni, visszakapni
  /vissza\s*küld/, // visszaküldeném
  /vissza\s*vesz/, // visszaveszitek?
  /pénz(t|em|emet|t\s*akar|\s*vissza)/, // pénzt akarok vissza, pénzemet
  /elállás|elállni a vásárlástól/,
  /szállít/, // szállítás, kiszállítás, házhozszállítás
  /futár/,
  /házhoz/,
  /számla|számláz/,
  /garanci|jótállás|szavatoss/,
  /sérült|megsérült|törött|eltört|hibás\s*termék|rossz\s*terméket/,
  /nem\s*(érkezett|kaptam)\s*meg/,
  /utánvét/,
  /csere(ügy|beszéd)?\b.*(termék|rendel)/, // termékcsere
];

export type SensitiveCheck = { sensitive: boolean; matched: string | null };

export function checkSensitive(message: string): SensitiveCheck {
  const text = message.toLowerCase();
  for (const re of SENSITIVE_PATTERNS) {
    const m = text.match(re);
    if (m) return { sensitive: true, matched: m[0] };
  }
  return { sensitive: false, matched: null };
}
