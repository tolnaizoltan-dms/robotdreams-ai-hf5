// HF5 seed — a products katalógus feltöltése a HF1-ből átemelt növényadatokkal.
// Az írási kapcsolatot (DATABASE_URL) használja; a táblát a docker init.sql már létrehozta.
import 'dotenv/config';
import pg from 'pg';
import { plants } from '../core/seed-data.js';

const { Pool } = pg;

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Hiányzik a DATABASE_URL. Másold az .env.example-t .env néven.');
  }

  const pool = new Pool({ connectionString });
  try {
    // Biztos, ami biztos: a séma megléte (ha valaki init.sql nélkül indít DB-t).
    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, latin_name TEXT NOT NULL,
        category TEXT NOT NULL, location TEXT NOT NULL, price DECIMAL(10,2) NOT NULL,
        sale_price DECIMAL(10,2), stock INTEGER NOT NULL, light TEXT NOT NULL,
        watering TEXT NOT NULL, difficulty TEXT NOT NULL, current_height_cm INTEGER NOT NULL,
        max_height_cm INTEGER NOT NULL, current_pot_cm INTEGER NOT NULL, pet_safe BOOLEAN NOT NULL,
        kid_safe BOOLEAN NOT NULL, air_purifying BOOLEAN NOT NULL, rating DECIMAL(3,1) NOT NULL,
        reviews_count INTEGER NOT NULL, description TEXT NOT NULL
      )
    `);

    await pool.query('TRUNCATE products RESTART IDENTITY');

    const cols = [
      'name', 'latin_name', 'category', 'location', 'price', 'sale_price', 'stock',
      'light', 'watering', 'difficulty', 'current_height_cm', 'max_height_cm',
      'current_pot_cm', 'pet_safe', 'kid_safe', 'air_purifying', 'rating',
      'reviews_count', 'description',
    ] as const;

    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
    const insertSql = `INSERT INTO products (${cols.join(', ')}) VALUES (${placeholders})`;

    for (const p of plants) {
      await pool.query(insertSql, cols.map((c) => (p as Record<string, unknown>)[c]));
    }

    // A read-only szerepnek explicit SELECT jog (ha init.sql nem futott, pl. újraseedelés):
    await pool.query('GRANT SELECT ON products TO plantbase_ro').catch(() => {
      /* ha nincs ilyen szerep, a demó akkor is menne write-URL-lel — nem végzetes */
    });

    console.log(`Seed kész: ${plants.length} növény betöltve a products táblába.`);
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error('Seed hiba:', e);
  process.exit(1);
});
