# Business case — Plantbase növény-asszisztens a webshopban

> Döntéselőkészítő anyag a vezetői körnek. 6–8 dia, ~5 percre méretezve.
> **Konzisztencia-szabály:** a dia csak olyat állít, amit a PoC igazol. Minden szám **címkézve**:
> *mért / becsült / átalány*. Haszonra óvatos (alsó) becslés, költségre felső.
> Címkék forrása: a szám a PoC naplójából *mért*, iparági/üzemi *becsült*, vagy kerekített *átalány*.

---

## Dia 1 — Egy mondat, amit a szponzor felmond

> **„A vásárló a webshopban azonnal választ kap, melyik növény való a lakásába és hogyan
> gondozza, forrásmegjelöléssel — így az ügyfélszolgálat ismétlődő terhelése a töredékére esik,
> a szakszerű tanácsadás pedig minden vásárlónak jár, nem csak a nagy rendelőknek. Ami rendelést
> vagy reklamációt érint, azt a rendszer emberhez adja.”**

- **Megoldott fájdalmak:** #1 (munkaidőn kívüli válasz), #2 (ismétlődő kérdések), #5 (mindenkinek jár a tanácsadás).
- **Amit NEM old meg:** #7 (szerződéskötési papírmunka), #10 (csendben távozó ügyfél előrejelzése) — külön use case-ek, kívül a scope-on.

---

## Dia 2 — As-is / To-be

Ugyanazok a mértékegységek mindkét oszlopban — a néző maga számol.

| | **As-is (ma)** | **To-be (a widgettel)** |
|---|---|---|
| Csatorna | e-mail / chat, ügyintéző kikeresi | webshop-widget, azonnali válasz |
| Első válasz ideje | ~6 óra *(becsült)* | **azonnal** — 0–24 |
| Emberi kezelési idő | ~9 perc / megkeresés *(becsült)* | ~2 perc, csak az eszkalált eseteknél *(becsült)* |
| Forrás | ügyintéző fejből / keresgél | katalógus + gondozási KB, **forrásmegjelöléssel** |
| Ismétlődés | ugyanaz a ~20 kérdés újra és újra | az agent lezárja, a kolléga a nehéz esetet kapja |
| Bizonytalanság | ügyintézőn múlik | **megjelölve → emberhez** (nem találgat) |

---

## Dia 3 — A szám (egyetlen kiemelt)

> ### ~5,9 M Ft / év ügyfélszolgálati kapacitás-megtakarítás **(BECSÜLT, teljes adopció mellett)**

**Egysoros levezetés:**
1 100 megkeresés/hó *(becsült)* × 60% agenttel lezárva *(becsült, óvatos)* × 7 megspórolt perc/eset
≈ **77 óra/hó** × 6 400 Ft/óra *(átalány, terhelt óradíj)* ≈ **493 000 Ft/hó ≈ 5,9 M Ft/év**.

- **Haszonra óvatos:** 60% deflectiont számolunk (nem 70-et), a maradék 1 perc a felügyeleté.
- **Ramp-up miatt az 1. év realizált megtakarítása kisebb: ~3,3 M Ft** *(becsült — lásd Dia 4/6)*.
- **Soft hasznok** (gyorsabb első válasz, kevesebb elpusztult növény → kevesebb reklamáció, jobb NPS,
  nagyobb konverzió) csak a narratívába — **nem** a számba.

> A PoC azt bizonyítja, hogy a **mechanizmus** működik (élő, forrásalapú válasz + eszkaláció).
> A 60% deflection **cél**, a mérési terv méri, a 4. heti döntési pont feltételként köti.

---

## Dia 4 — Költség és idő (felső becslés)

| Tétel | Összeg *(felső becslés)* |
|---|---|
| Bevezetés (widget beépítése az éles webshopba, tesztelés) | ~0,8 M Ft *(átalány)* |
| Integráció / adat / jogosultság | ~0,3 M Ft *(átalány)* |
| Betanítás + párhuzamos üzem (ügyfélszolgálat) | ~0,4 M Ft *(átalány)* |
| **Egyszeri, 1. év összesen** | **~1,5–1,8 M Ft** |
| Modellhasználat (LLM) | ~60 000 Ft/év *(becsült — Haiku 4.5: $1/$5 per 1M token, ~$0,01/megkeresés)* |
| Üzemeltetés / hosting / karbantartás | ~0,3 M Ft/év *(átalány)* |
| **Éves folyó** | **~0,4 M Ft/év** |

**Ramp-up (kimondva):** 1. hó ~20% adopció (≈0 nettó megtakarítás) → 3. hó 55% → 6. hó 85% →
9. hótól teljes. Ezért az **1. évi realizált** megtakarítás (~3,3 M Ft) kisebb az elméletinél (~5,9 M Ft).

---

## Dia 5 — KÖTELEZŐ: Adattérkép (egy ügyfélkérés útja)

Teljes anyag: [`adatterkep.md`](adatterkep.md). Lényeg egy diában:

| Lépés | Adat | Hova | Naplóba | SOHA nem küldjük ki |
|---|---|---|---|---|
| Vásárló kérdést ír | szabadszöveg (esetleg PII) | customer belépő | kérdés (PII-redakcióval) | — |
| Agent keres | prompt + publikus katalógus/KB | LLM provider (EU) | hivatkozott források, költség | **ügyfél-DB, rendelés, PII** |
| Katalógus/KB lekérés | read-only SQL + KB-találat | belső Postgres / care_kb | forrás-ID-k | — |
| Válasz | válaszszöveg + források | vissza a vásárlóhoz | válasz + források | — |
| Eszkaláció | handoff rekord | belső store + emberi kapu | eszkaláció ténye, ok | — |

**Kulcs kimondás:** *csak a nyilvános katalógus és a gondozási tudásbázis megy a modellhez; ügyféladat nem.*

---

## Dia 6 — KÖTELEZŐ: Rollout terv

Teljes anyag: [`rollout.md`](rollout.md). Lényeg:

- **1. hét:** 3–5 lelkes felhasználó, kísért használat, a widget a top 30 növényre szűkítve.
- **2–3. hét:** párhuzamos üzem — a régi ügyfélszolgálati folyamat is fut.
- **4. hét — DÖNTÉSI PONT:** bővítünk vagy visszaveszünk.
  *Feltétel:* eszkalációs arány < 35% **és** forráshiányos/téves válasz < 8% *(mintás ellenőrzés)*.
- **2. hónap:** teljes katalógus / teljes webshop.
- **3. hónap:** **gazda kijelölve** (e-commerce / ügyfélszolgálat csapat), riport a vezetőségnek.

---

## Dia 7 — KÖTELEZŐ: Mérési terv

Teljes tábla: [`meresi-terv.md`](meresi-terv.md). Lényeg:

| MIT MÉRÜNK | HONNAN | KINEK |
|---|---|---|
| Válaszidő az ügyfél felé (**#1**) | agent-napló (mért) | folyamatgazda |
| Agenttel lezárt arány / deflection (**#2**) | agent-napló + eszkaláció-számláló (mért) | szponzor |
| Eszkalációs arány | handoff store számlálója (mért) | szponzor |
| **Téves / forráshiányos válasz aránya (az agent HIBÁJA)** | mintás emberi ellenőrzés + „nem segített” gomb *(beépítendő)* | folyamatgazda |
| Elpusztult növény miatti reklamáció (kimeneti hatás) | reklamációs napló (mért) | szponzor |

> Legalább egy metrika a megoldott fájdalmat méri (#1/#2), és **legalább egy az agent HIBÁJÁT**.

---

## Dia 8 — Mit kérünk

> **Kérünk ~1,8 M Ft bevezetési keretet és az ügyfélszolgálat 2 munkatársának heti 4 óráját egy
> 8 hetes pilotra — döntési ponttal a 4. héten.** A pilot után a vezetőség a mért deflection- és
> hiba-metrikák alapján dönt a teljes bevezetésről.

*Egy döntés, egy összeg, egy dátum.*

---

### Amit tudatosan NEM tettünk a business case-be

Modellnév/verzió a számok közé, architektúraábra (az a use case-doksiban van), soft ROI a
kemény szám közé, „AI-transzformáció” felirat, egynél több kérés. A címke végig becsületes:
*mért / becsült / átalány*.
