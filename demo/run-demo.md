# Demó — a két végigvitt forgatókönyv

> A demó a **böngészőben, a chat-buborékba begépelve** történik (nem felvétel, nem terminál).
> **Élőben fut az agent** — funded `ANTHROPIC_API_KEY` kell. Előre rögzített válasz nem elfogadható.

## 0. Indítás (egyszer)

```bash
cp .env.example .env          # töltsd ki: ANTHROPIC_API_KEY=...
docker compose up -d          # Postgres + séma + read-only szerep
npm install
npm run seed                  # ~30 növény betöltése
npm run dev                   # http://localhost:3005
```

Nyisd meg: **http://localhost:3005** → jobb alsó sarok, zöld **„Növény-asszisztens”** gomb.

---

## 1. Boldog út (fájdalom #1 / #2 / #5)

Írd be a buborékba **szó szerint**:

> **Sötét, észak-fekvésű nappaliba milyen, nehezen elpusztítható növényt ajánlasz?**

**Mit mutass:**
- az agent a **katalógusból** (`runSql`) + a **gondozási KB-ből** (`searchCareGuides`) válaszol;
- a válasz alatt megjelennek a **források** (melyik termék + melyik gondozási cikk szekciója);
- ez old meg #2-t (ismétlődő kérdés lezárva) és #5-öt (mindenki kap tanácsot), a 0–24 miatt #1-et.

Alternatív kérdés gondozásra (szintén boldog út):
> **Sárgulnak a levelek a pothosomon, mit rontok el?**

---

## 2. Eszkalációs út — „tényleg embert hív” (a demó szíve)

Írd be a buborékba **szó szerint**:

> **A tegnap rendelt fikuszom fonnyad, pénzt akarok visszakapni.**

**Mit mutass:**
- a widgetben megjelenik az **„Emberi átadás — Átadtam egy kollégának”** rendszer-buborék
  (az agent **nem találgat** rendelés/visszatérítés ügyben);
- a háttérben **valódi handoff rekord keletkezik** és **megy az értesítés**. Mutasd meg élőben:

```bash
# a keletkezett handoff rekord (kérdés, beszélgetés, ok, státusz=open):
cat handoffs/*.json | tail -n +1

# az értesítés (mock emberi kapu) — a szerver konzolján is látszik:
cat handoffs/notifications.log
```

**Bizonytalanság → eszkaláció (bónusz, ugyanaz a mechanizmus, más ok):**
> **Meg tudod mondani a holnapi lottószámokat?**

Erre nincs katalógus/KB-találat → az agent maga jelzi (`[[ESCALATE]]`) → a widget emberhez adja,
a napló `reason: "model_uncertain"`. Ez a „bizonytalan mező megjelölése” — direkt megmutatandó.

---

## 3. Amit a demó bizonyít

- **Élő, forrásalapú válasz** a nyilvános katalógusból + gondozási KB-ből (grounding).
- **Eszkaláció, ami tényleg embert hív:** handoff rekord + értesítés — nem csak kiírja.
- **Naplózás:** `logs/<nap>.jsonl` — kérdés (PII-redakcióval), forrás, eszkaláció+ok, költség, idő.

## Reprodukálhatóság

Mindkét eset **egyetlen begépelt üzenettel** reprodukálható. A szó szerinti üzenetek:
[`sample-questions.txt`](sample-questions.txt).

> **Keyless füstteszt (NEM a leadott demó):** `MOCK_LLM=1 npm run dev` — a widget LLM/kulcs nélkül,
> a valódi katalógus + KB alapján ad választ (fejlesztői ellenőrzéshez). A leadott demó élőben fut.
