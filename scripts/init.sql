-- HF5 Plantbase — adatbázis inicializálás.
-- A docker-entrypoint-initdb.d ezt EGYSZER futtatja, az üres data dir első indításakor,
-- a plantbase superuserrel, a plantbase adatbázisban.
-- A séma megegyezik a HF1 products táblájával; az adatot a `npm run seed` tölti be.

CREATE TABLE IF NOT EXISTS products (
  id                SERIAL PRIMARY KEY,
  name              TEXT NOT NULL,
  latin_name        TEXT NOT NULL,
  category          TEXT NOT NULL,          -- szobanövény / kerti / pozsgás / kaktusz / fűszer / fa-cserje / lógó / virágzó
  location          TEXT NOT NULL,          -- beltéri / kültéri / mindkettő
  price             DECIMAL(10, 2) NOT NULL,
  sale_price        DECIMAL(10, 2),
  stock             INTEGER NOT NULL,
  light             TEXT NOT NULL,          -- árnyék / alacsony / közepes / erős / direkt nap
  watering          TEXT NOT NULL,          -- ritka / közepes / gyakori / állandóan nedves
  difficulty        TEXT NOT NULL,          -- kezdő / haladó / profi
  current_height_cm INTEGER NOT NULL,
  max_height_cm     INTEGER NOT NULL,
  current_pot_cm    INTEGER NOT NULL,
  pet_safe          BOOLEAN NOT NULL,
  kid_safe          BOOLEAN NOT NULL,
  air_purifying     BOOLEAN NOT NULL,
  rating            DECIMAL(3, 1) NOT NULL,
  reviews_count     INTEGER NOT NULL,
  description       TEXT NOT NULL
);

-- Read-only szerep az agent runSql tooljához (csak SELECT — NFR1).
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'plantbase_ro') THEN
    CREATE ROLE plantbase_ro LOGIN PASSWORD 'plantbase_ro';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE plantbase TO plantbase_ro;
GRANT USAGE ON SCHEMA public TO plantbase_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO plantbase_ro;
-- A jövőbeli táblákra is (biztonság kedvéért):
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO plantbase_ro;
