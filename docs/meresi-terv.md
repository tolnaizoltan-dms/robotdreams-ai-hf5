# Mérési terv — Plantbase növény-asszisztens

**Szabályok (12. óra / `ora12hw.pdf` 5. pont):**
1. Legalább egy metrika a **megoldott fájdalomhoz** kötődik (azt méri, amit a use case ígért).
2. Legalább egy metrika az agent **HIBÁJÁT** méri, ne csak a sikerét.
3. Minden sorhoz **létező adatforrás** kell. Ha a PoC ma nem naplózza → oda van írva, mit kell beépíteni.

## A mérési tábla (teljes)

| MIT MÉRÜNK | HONNAN LESZ ADAT | HOGYAN RIPORTÁLJUK | KINEK |
|---|---|---|---|
| **Válaszidő az ügyfél felé** (#1 fájdalom: munkaidőn kívüli/gyors válasz) | agent-napló (`logs/*.jsonl` → `latencyMs`, `timestamp`) — **ma is mérve** | heti automatikus összesítő (medián + p90) | folyamatgazda |
| **Agenttel lezárt megkeresések aránya / deflection** (#2 fájdalom) | agent-napló + eszkaláció-számláló (`escalated=false` arány) — **ma is mérve** | havi egy dia a vezetői riportban | szponzor |
| **Eszkalációs arány** (emberhez adott ügyek) | handoff store (`handoffs/*.json` darabszám) / `escalated=true` arány — **ma is mérve** | havi egy dia | szponzor |
| **Eszkaláció oka szerinti bontás** (érzékeny téma vs. bizonytalanság) | napló `reason` mező (`sensitive_topic` / `model_uncertain` / `max_turns`) — **ma is mérve** | havi táblázat | folyamatgazda |
| **Téves vagy forráshiányos válasz aránya (az agent HIBÁJA)** | (a) mintás emberi ellenőrzés a naplóból (heti 30 véletlen eset), (b) ügyfél **„nem segített” visszajelzés** — *(b) beépítendő: visszajelző gomb a widgetbe + a napló bővítése* | heti minta-riport + havi trend | folyamatgazda |
| **Forrásmegjelölés-lefedettség** (hány válasz ment ki forrás nélkül) | agent-napló `sources` mező (üres tömb aránya) — **ma is mérve** | heti | folyamatgazda |
| **Költség / megkeresés** | agent-napló `costUsd` (tokenből számolva) — **ma is mérve** | havi | szponzor |
| **Elpusztult növény miatti reklamáció** (kimeneti hatás) | reklamációs napló (meglévő helpdesk-rendszer) — **külső, meglévő adat** | havi | szponzor |

## Amit be kell építeni (kimondva — ez elfogadott, ha kimondjuk)

- **Ügyfél-visszajelző gomb** („segített / nem segített”) a widget válasza alá, és a napló
  bővítése ezzel a mezővel. → ez adja a hiba-metrika (b) ágát és a valódi „megoldódott-e” jelet.
- Minden más metrika **ma is a naplóból jön** (`logs/<nap>.jsonl`): `latencyMs`, `escalated`,
  `reason`, `sources`, `costUsd`, `timestamp`, `sessionId`.

## Miért nem elég a deflection önmagában?

A deflectiont **nem önmagában** mérjük. A „téves/forráshiányos válasz aránya” + a mintás emberi
ellenőrzés + a „nem segített” visszajelzés + az **ismételt megkeresés** együtt mutatja, hogy
tényleg **megoldás** történt-e, nem lemorzsolódás. A 4. heti döntési pont feltétele ehhez van kötve
(lásd [`rollout.md`](rollout.md)): *deflection célt csak akkor fogadjuk el, ha a hiba-metrika a
küszöb alatt van.*

## Célértékek (a pilot döntési pontjához)

| Metrika | Cél (4. hét) | Címke |
|---|---|---|
| Eszkalációs arány | < 35% | becsült |
| Téves / forráshiányos válasz | < 8% | becsült |
| Forrás nélküli válasz | < 3% | becsült |
| Medián válaszidő | < 10 s | mért (PoC-ban a `latencyMs`) |
