// core/run-sql.ts — a MEGLÉVŐ (HF1) read-only SQL tool, változatlan viselkedéssel.
// Csak SELECT lekérdezés a nyilvános products katalóguson (NFR1). A kapcsolat a
// DATABASE_URL_READONLY (plantbase_ro szerep), így adatmódosítás fizikailag sem lehetséges.
import pg from 'pg';
import type { SqlResult } from './types.js';

const { Pool } = pg;

export const runSqlToolDef = {
  name: 'runSql',
  description:
    'Read-only SQL SELECT lekérdezés futtatása a nyilvános products növény-katalóguson. Mindig LIMIT-tel.',
  input_schema: {
    type: 'object' as const,
    properties: {
      query: {
        type: 'string',
        description: 'SQL SELECT lekérdezés a products táblán. Mindig LIMIT-tel.',
      },
    },
    required: ['query'] as string[],
  },
} as const;

function validateSelect(query: string): string {
  const q = query.trim();
  if (!/^select\s/i.test(q)) {
    throw new Error('Csak SELECT lekérdezés engedélyezett (NFR1).');
  }
  // Több utasítás tiltása: pontosvessző után ne legyen újabb érdemi utasítás.
  if (/;\s*\S/.test(q)) {
    throw new Error('Több utasítás nem engedélyezett.');
  }
  return q;
}

let pool: InstanceType<typeof Pool> | null = null;

function getPool(): InstanceType<typeof Pool> {
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL_READONLY });
  }
  return pool;
}

export async function runSql(input: unknown): Promise<SqlResult> {
  const query = validateSelect(
    (input as { query?: unknown })?.query as string,
  );
  const result = await getPool().query(query);
  return {
    rows: result.rows as Record<string, unknown>[],
    rowCount: result.rowCount ?? 0,
  };
}

export async function closePool(): Promise<void> {
  await pool?.end();
  pool = null;
}
