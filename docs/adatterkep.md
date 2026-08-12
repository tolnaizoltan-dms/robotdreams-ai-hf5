# Adattérkép — egy ügyfélkérés útja, teljesen

**Értékelt:** *nincs olyan adatmozgás, ami a diáról / táblából hiányzik.* Az alábbi tábla egyetlen
vásárlói kérdés teljes útját követi a beírástól a válaszig (és eszkalációig).

| Lépés | Milyen adat keletkezik | Hova megy | Mi marad nálunk | Mi kerül naplóba | Amit SOHA nem küldünk ki |
|---|---|---|---|---|---|
| **1. Vásárló kérdést ír** | szabadszöveg (esetleg PII, ha beírja) | a widget frontend → `POST /api/chat` (customer belépő) | — (nincs perzisztens ügyféltárolás) | kérdés szövege **PII-redakcióval** (e-mail, telefonszám maszkolva) | — |
| **2. Eszkalációs pre-check** | mintaillesztés a kérdésen (rendelés/reklamáció/…) | helyben, a szerveren | döntés (érzékeny-e) | ha eszkalál: az eszkaláció ténye + ok | — |
| **3. Agent gondolkodik / keres** | prompt (system + kérdés), embedding nincs (lexikai KB) | LLM provider API (Anthropic, régió: **EU**, DPA szerint) | — | hivatkozott források, token-költség | **ügyfél-DB, rendelés, tranzakció, PII** |
| **4. Katalógus-lekérés** | read-only SQL (SELECT) | belső Postgres (`products`, `plantbase_ro` szerep) | minden termékadat (nyilvános) | a hivatkozott termékek (forrás-ID-k) | — (semmi ügyféladat itt nincs) |
| **5. Gondozási KB-lekérés** | kulcsszavas keresés | belső `care_kb/*.md` (lokális) | minden cikk (nyilvános) | a hivatkozott cikk-szekciók | — |
| **6. Válasz forrásmegjelöléssel** | válaszszöveg + források listája | vissza a vásárlóhoz (widget) | — | válasz + források | — |
| **7. Eszkaláció (ha van)** | handoff rekord (kérdés, beszélgetés, források, ok, időbélyeg, státusz=open) | belső handoff store (`handoffs/*.json`) + emberi kapu (értesítés) | minden (a rekord nálunk) | eszkaláció ténye + ok | — (a modellhez itt sem megy semmi) |
| **8. Naplózás** | napló-sor | `logs/<nap>.jsonl` | minden (a napló nálunk) | kérdés (redaktált), válasz, források, eszkaláció, `costUsd`, `latencyMs`, `sessionId` | — |

## Kulcs kimondások (a dián is jelölve)

- **Csak a nyilvános katalógus és a gondozási tudásbázis megy a modellhez; ügyféladat nem.**
- A `runSql` **fizikailag** csak SELECT-et futtathat a `products` táblán — a kapcsolat a
  `plantbase_ro` **read-only szerep** (nincs INSERT/UPDATE/DELETE joga).
- A vásárló által beírt PII a **naplóba csak redaktálva** kerül; a modellhez a nyers kérdés megy
  (ez a lekérdezés), de **ügyfél-adatbázis adat nem**.
- Eszkalációkor a PII a **meglévő helpdesk-csatornán** halad tovább, nem a modellhez.
- **Megőrzés:** részletes napló 90 nap, utána aggregált (lásd [`kerdeslap.md`](kerdeslap.md) 4. pont).

## Ábra (szöveges)

```
Vásárló ─(kérdés, esetleg PII)─► Widget ─► /api/chat ─► [pre-check]
                                                          │ (érzékeny?) ──igen──► handoff store + emberi kapu
                                                          │                        (PII a helpdesken, NEM a modellhez)
                                                          ▼ nem
                                                     [askAgent-loop] ──prompt+publikus──► LLM provider (EU)
                                                          │  ▲  (SOHA: ügyfél-DB, rendelés, PII)
                                          runSql ─────────┤  └───────── searchCareGuides
                                          (Postgres RO)   │             (care_kb/*.md)
                                                          ▼
                                             válasz + FORRÁSOK ─► Vásárló
                                                          │
                                                          └─► napló (redaktált kérdés, forrás, eszkaláció, költség, idő)
```
