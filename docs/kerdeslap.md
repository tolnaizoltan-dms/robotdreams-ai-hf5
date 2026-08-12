# Kérdéslap — felkészülés a kötekedőkre

Hat kapott kérdés + két saját, kérdésenként egy bekezdésnyi válasz. A válaszok a **saját PoC-omra**
mutatnak (Plantbase növény-widget, ez a repo), nem általánosságra.

## 1. Milyen személyes adat kerül a rendszerbe, és melyik pontján tűnik el / anonimizálódik?

A gondozási/választási válaszhoz **nem kell ügyfél-PII**: a modellhez csak a nyilvános `products`
katalógus és a `care_kb` gondozási cikkek mennek. A vásárló beírhat PII-t a kérdés szövegébe;
ezt a **naplózás előtt redaktáljuk** (`core/logger.ts → redactPii`: e-mail és telefonszám
kimaszkolva), és **ügyfél-adatbázis adatot a modellnek sosem továbbítunk** — a `runSql` fizikailag
csak a `products` táblát olvashatja. Eszkalációkor a PII a meglévő helpdesk-csatornán megy tovább
(a handoff rekordban és az emberi kapunál), **nem a modellhez**.

## 2. Hol fut a modell, hova utazik az adat, mi az, ami sosem hagyja el a környezetünket?

A modell a választott provider (Anthropic, Claude Haiku 4.5) API-ján fut; a régiót/DPA-t az EU
adatkezelési feltételei szerint kötjük ki. Oda **csak a prompt + a publikus katalógus/KB-részletek**
utaznak. **Soha nem hagyja el a környezetünket:** az ügyfél-DB, a rendelés- és tranzakciótörténet,
a belső SQL — a `runSql` a `plantbase_ro` **read-only** szereppel csak a nyilvános `products`
katalógust olvassa, a gondozási KB pedig lokális markdown (`care_kb/`), ki sem megy.

## 3. Melyik lépésnél hagy jóvá ember, mit lát a döntés előtt, mit tud visszavonni utána?

Az **eszkalációs kapunál** (`core/escalation.ts` + a modell által jelzett bizonytalanság): rendelést,
reklamációt, szállítást, visszatérítést, számlát, garanciát vagy sérült terméket érintő **vagy**
megalapozatlan (nincs katalógus/KB-találat) ügy **emberhez** megy. A kolléga a handoff rekordból
(`handoffs/<id>.json`) **látja a teljes beszélgetést, a hivatkozott forrásokat és az eszkaláció okát**,
és a válasz kiküldése előtt átveszi/felülírja az ügyet. A boldog úton (alacsony kockázatú, forrásból
megalapozott gondozási/választási válasz) a válasz automatikus; a bizonytalannak jelölt eseteket
ember veszi át. Visszavonás: a widget **feature flaggel percek alatt kikapcsolható**, és nincs
visszafordíthatatlan írási művelet az ügyfél felé.

## 4. Mi kerül naplóba, ki fér hozzá, meddig marad meg?

Naplóba kerül (`logs/<nap>.jsonl`): a kérdés **PII-redakcióval**, a válasz, a hivatkozott források,
az eszkaláció ténye és oka, a becsült költség (`costUsd`), a válaszidő (`latencyMs`), az időbélyeg
és a `sessionId` (ami csak a beszélgetés összefűzésére való, nem ügyfél-azonosító). Hozzáfér: az
e-commerce / ügyfélszolgálati **folyamatgazda**. Megőrzés: **90 nap részletes**, utána aggregált
(darabszám, arányok). A beszélgetés tartalmát ezen túl **nem elemezzük**.

## 5. Mi történik, ha az agent téved, és mennyi idő alatt állítható vissza az előző állapot?

A widget **percek alatt kikapcsolható** (feature flag), a meglévő helpdesk-folyamat érintetlen marad
— a visszaállás = a widget kikapcsolása. Téves gondozási tanács a reklamációs úton kezelhető; a
javítás = a **KB-cikk pontosítása** (`care_kb/*.md`) vagy új guardrail a promptban
(`core/prompts.ts`). Mivel a válasz **mindig forrásmegjelöléssel** megy ki, a hibás tanács
visszakövethető a konkrét cikkig. Az ügyfél felé **nincs visszafordíthatatlan írási művelet**
(nem rendel, nem fizet a rendszer).

## 6. Ki lesz a rendszer gazdája a bevezetés után, és miből látja, hogy jól működik?

Gazda: az **e-commerce / ügyfélszolgálat csapat** (a rollout 3. hónapjában kijelölve). Abból látja,
hogy jól működik, amit a **mérési terv** riportál a naplóból: válaszidő, deflection-arány,
eszkalációs arány (és annak oka szerinti bontás), forrásmegjelölés-lefedettség, és a **hiba-metrika**
(téves/forráshiányos válasz aránya mintás ellenőrzésből + a beépítendő „nem segített” visszajelzésből).

---

## Saját 1. — „Honnan tudjátok, hogy a deflection nem attól van, hogy az ügyfél feladja és elmegy?”

Ezért a deflectiont **nem önmagában** mérjük. A mérési tervben a „téves/forráshiányos válasz aránya”,
a **mintás emberi ellenőrzés**, az **ismételt megkeresés** és a beépítendő **„nem segített”
visszajelzés** együtt mutatja, hogy tényleg megoldás történt-e, nem lemorzsolódás. A 4. heti döntési
pont feltétele is ehhez van kötve: a deflection célt **csak akkor** fogadjuk el, ha a hiba-metrika a
küszöb alatt van (< 8%). Emellett a widget bizonytalanság esetén **maga jelöli meg** az ügyet és
emberhez adja (`model_uncertain` ok a naplóban) — vagyis a rendszer inkább átad, mint rosszul lezár.

## Saját 2. — „Mi van, ha az agent magabiztosan rossz gondozási tanácsot ad, mert maga a forrás (KB-cikk) hibás?”

Ez a grounding határa: a rendszer a forrásból idéz, de a **forrás minőségéért folyamat felel** — a
`care_kb` cikkek gazdája/review-ja, és a reklamációs naplóból visszacsatolt hibás cikkek javítása.
Mivel a válasz **mindig forrásmegjelöléssel** megy ki (a widget a válasz alá írja, melyik cikk
melyik szekciója volt a forrás), a hibás tanács **visszakövethető a konkrét cikkig**, és pontosítható.
A guardrail a promptban (`core/prompts.ts`) tiltja a találgatást: ha nincs megalapozott találat, az
agent **nem válaszol, hanem eszkalál** — így a „magabiztos, de forrás nélküli” válasz eleve kizárt;
a „forrás szerinti, de a forrás rossz” eset pedig a KB-review folyamattal kezelt.
