# Rollout terv — Plantbase növény-asszisztens

Az onboarding-menetrend (12. óra / `ora12` 36. dia) alapján, benne a **döntési ponttal**.

## Menetrend

- **1. hét — szűk kör, kísért használat.**
  3–5 lelkes felhasználó (belső kollégák + néhány visszatérő vásárló), napi visszajelzés.
  A widget a **top 30 növényre** és a meglévő gondozási cikkekre szűkítve. Cél: a nyilvánvaló
  hibák, hiányzó KB-cikkek felszínre hozása.

- **2–3. hét — párhuzamos üzem.**
  A widget minden látogatónak elérhető, de a **régi ügyfélszolgálati folyamat is fut** — a
  vásárló bármikor emberre válthat. Napi mérés a mérési terv metrikáival.

- **4. hét — DÖNTÉSI PONT: bővítünk vagy visszaveszünk.**
  **Feltétel (mindkettő teljesüljön):**
  - eszkalációs arány **< 35%**, **és**
  - téves / forráshiányos válasz **< 8%** (mintás emberi ellenőrzés + „nem segített” visszajelzés).
  Ha nem teljesül → nem bővítünk, a KB-t és a promptot javítjuk, majd újramérünk.

- **2. hónap — teljes bevezetés.**
  Teljes katalógus / teljes webshop, az eljárásrend átírva (a widget az elsődleges első vonal,
  az ember a második).

- **3. hónap — gazda kijelölve, riport.**
  A rendszer **gazdája: az e-commerce / ügyfélszolgálat csapat** (nevesített felelős). Havi riport
  a vezetőségnek a mérési terv metrikáiból.

## A kötelező kimondások

| Kérdés | Válasz |
|---|---|
| **Pilot mérete** | 3–5 fő az 1. héten, majd teljes forgalom párhuzamos üzemben (2–3. hét) |
| **Döntési pont** | 4. hét |
| **Döntési pont feltétele** | eszkaláció < 35% **és** téves/forráshiányos válasz < 8% |
| **Teljes bevezetés** | 2. hónap (teljes katalógus/webshop) |
| **Ki a gazda go-live után** | e-commerce / ügyfélszolgálat csapat (kijelölve a 3. hónapban) |

## Visszaállás (ha kell)

A widget **feature flaggel percek alatt kikapcsolható**; a meglévő helpdesk-folyamat érintetlen.
Nincs visszafordíthatatlan írási művelet az ügyfél felé — a visszaállás = a widget kikapcsolása.
