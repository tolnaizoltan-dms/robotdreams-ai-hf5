# HF5 — Plantbase növény-asszisztens (customer-facing PoC)

> **Záró házi (12. óra):** működő, **az ügyfél ügyfelei felé forduló** PoC + döntéselőkészítő
> business case. A HF1–HF4-ben megépített rendszerre építve — **nem új rendszer**, hanem annak
> **kifelé fordítása**: ugyanaz az `askAgent`, ugyanaz a read-only `runSql` a nyilvános
> katalóguson, ugyanaz a grounding-elv, csak **új bejárattal**: egy webshop chat-widgettel.

## Mit csinál a use case?

**Növényválasztó és gondozási asszisztens a webshopban.** A vásárló a Plantbase weboldalán egy
beágyazott chat-buborékon keresztül azonnal, **forrásmegjelöléssel** kap választ arra, melyik
növény való a lakásába és hogyan gondozza. Ha az ügy **rendelést/reklamációt** érint, vagy a
rendszer **bizonytalan**, **embert hív** (nem találgat).

Mögötte ugyanaz fut, mint a belső HF1/HF3 rendszerben:
- **`runSql`** (read-only, csak a nyilvános `products` katalógus) — a HF1 agent tool,
- **`searchCareGuides`** — könnyű, forrásmegjelöléses gondozási RAG (a HF3 grounding-elve),
- **`askAgent`-loop** (Anthropic SDK, többlépéses tool-hívás) — a HF1 mag, customer prompttal.

### Melyik fájdalmat oldja meg (a PoC ezt bizonyítja)

- **#1 — munkaidőn kívüli válasz:** a widget 0–24 válaszol. ✅
- **#2 — napi százszor ugyanaz a kérdés:** az ismétlődő választási/gondozási kérdéseket az agent
  zárja le, a kolléga a nehéz eseteket kapja. ✅
- **#5 — személyre szabott kiszolgálás mindenkinek:** a térhez/fényviszonyhoz illő
  növényajánlás eddig VIP-nek járt; most a legkisebb vásárló is megkapja. ✅

### Amit NEM old meg (kimondva — ez értékelt elem)

- **#7 — szerződéskötési papírmunka** és **#10 — csendben távozó ügyfél előrejelzése**
  **kívül esik a scope-on.** Ezek nem a webshop-válaszadásról szólnak, külön use case-ek.
  A widget rendelést, fizetést, szerződést **nem** kezel — az ilyet **emberhez adja**.

## Architektúra — új bejárat a meglévő agenthez

```
[Vásárló böngészőben]
   │  chat-widget (buborék a jobb alsó sarokban)
   ▼
[apps/customer-widget/public]  ──POST /api/chat──►  [apps/customer-widget/src/server.ts]
                                                        │  (vékony HTTP-réteg — hívja a core-t)
                                                        ▼
                                              [core/ask-agent.ts  (askCustomerAgent)]
                                                 ├─ eszkalációs kapu (érzékeny téma pre-check)
                                                 ├─ askAgent-loop (Anthropic SDK)
                                                 │    ├─ runSql  → Postgres (products, read-only)
                                                 │    └─ searchCareGuides → care_kb/*.md (grounding)
                                                 ├─ handoff store + értesítés (embert hív)
                                                 └─ napló (kérdés, források, eszkaláció, költség, idő)
```

## Mi éles és mi mock?

| Elem | Állapot |
|---|---|
| Chat-widget + `POST /api/chat` backend | **éles** |
| `runSql` a valódi Postgres `products` katalóguson (read-only szerep) | **éles** |
| Gondozási RAG (`searchCareGuides`) a `care_kb/*.md` felett, forrásmegjelöléssel | **éles** (lexikai keresés + küszöb; nem pgvector) |
| `askAgent`-loop (Anthropic Haiku 4.5) | **éles** — funded `ANTHROPIC_API_KEY` kell |
| Eszkaláció: **handoff rekord** (`handoffs/<id>.json`) | **éles** (valódi fájl keletkezik) |
| Eszkaláció: **értesítés** az emberi kapuhoz | **mock** (sor-fájl `handoffs/notifications.log` + konzol; élesben helpdesk/e-mail lenne) |
| Naplózás (`logs/<nap>.jsonl`) kérdés/forrás/eszkaláció/költség/idő | **éles** (a kérdés PII-redakcióval) |
| `MOCK_LLM=1` üzemmód | **fejlesztői füstteszt** — NEM a leadott demó (a demó élőben fut) |

## Előfeltételek

- Node.js 20+
- Docker (Postgres-hez)
- **Funded Anthropic API kulcs** ([console.anthropic.com](https://console.anthropic.com)) — a HF1 agent Haiku 4.5-öt hív

## Indítás lépésről lépésre

```bash
# 1. Függőségek
npm install

# 2. Környezet
cp .env.example .env
#   töltsd ki: ANTHROPIC_API_KEY=...   (a többi alapból jó)

# 3. Postgres + séma + read-only szerep (a docker init.sql egyszer létrehozza)
docker compose up -d

# 4. Katalógus feltöltése (~30 növény, a HF1-ből átemelve)
npm run seed

# 5. Widget backend + frontend indítása
npm run dev            # http://localhost:3005

# 6. Nyisd meg böngészőben: http://localhost:3005
#    A jobb alsó sarokban a zöld "Növény-asszisztens" gomb -> chat-buborék.
```

A két demó-forgatókönyv szó szerinti lépései: [`demo/run-demo.md`](demo/run-demo.md).

### Keyless füstteszt (opcionális, nem a demó)

```bash
npm run care:test           # gondozási kereső + eszkalációs pre-check (DB/LLM nélkül)
MOCK_LLM=1 npm run dev       # a widget LLM nélkül, a valódi katalógus + KB alapján
```

## Adat és biztonság (röviden)

- **A modellhez csak a nyilvános katalógus és a gondozási tudásbázis megy** — ügyfél-DB, rendelés,
  tranzakció-történet nem. A `runSql` fizikailag csak a `products` táblát olvashatja
  (`plantbase_ro` read-only szerep, csak SELECT).
- A vásárló beírhat PII-t; a **naplózás előtt redaktáljuk** (e-mail, telefonszám kimaszkolva).
- Eszkalációkor a PII a meglévő helpdesk-csatornán megy tovább, **nem a modellhez**.
- Részletek: [`docs/adatterkep.md`](docs/adatterkep.md) és [`docs/kerdeslap.md`](docs/kerdeslap.md).

## Leadandók (a repóban)

| Leadandó | Hol |
|---|---|
| Futó PoC + README | ez a repo + ez a fájl |
| Business case (6–8 dia) | [`docs/business-case.md`](docs/business-case.md) |
| Mérési terv (teljes tábla) | [`docs/meresi-terv.md`](docs/meresi-terv.md) |
| Adattérkép | [`docs/adatterkep.md`](docs/adatterkep.md) |
| Rollout terv | [`docs/rollout.md`](docs/rollout.md) |
| Kérdéslap (6+2) | [`docs/kerdeslap.md`](docs/kerdeslap.md) |
| Demó-forgatókönyvek | [`demo/run-demo.md`](demo/run-demo.md) |

## Repo-szerkezet

```
robotdreams-ai-hf5/
  core/                       # a MEGLÉVŐ agent mag (HF1-ből átemelve) + az ÚJ elemek
    ask-agent.ts              #   askCustomerAgent — a HF1 loop customer változata
    run-sql.ts                #   read-only SQL tool (products, csak SELECT)   [MEGLÉVŐ]
    list-categories.ts        #   kategória tool                               [MEGLÉVŐ]
    care-search.ts            #   gondozási RAG + searchCareGuides tool        [ÚJ]
    escalation.ts             #   eszkalációs kapu (érzékeny téma pre-check)   [ÚJ]
    handoff.ts                #   handoff store + értesítés (embert hív)       [ÚJ]
    prompts.ts                #   customer system prompt                       [ÚJ]
    logger.ts / cost.ts       #   napló + költségbecslés (kiterjesztve)        [ÚJ/MEGLÉVŐ]
    seed-data.ts / types.ts
  apps/customer-widget/
    public/ (index.html, widget.js, widget.css)   # a webshop-widget frontend  [ÚJ bejárat]
    src/server.ts                                  # POST /api/chat backend     [ÚJ bejárat]
  care_kb/*.md                # gondozási tudásbázis (5 cikk)                   [ÚJ]
  handoffs/ , logs/           # futásidejű store és napló (gitignore-olt)
  scripts/ (init.sql, seed.ts, care-smoke.ts)
  docs/ , demo/               # a leadandó dokumentáció
```
