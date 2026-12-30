import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveSchemaPath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'database', 'schema.sql'),
    path.join(__dirname, 'schema.sql'),
    path.resolve(__dirname, '..', 'database', 'schema.sql'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return path.resolve(process.cwd(), 'database', 'schema.sql');
}

async function runMigrations() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.log('DATABASE_URL is not set — skipping PostgreSQL migration (using local store fallback).');
    return;
  }

  const useSsl =
    process.env.DATABASE_SSL === 'true' ||
    databaseUrl.includes('sslmode=require') ||
    databaseUrl.includes('.render.com');
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 15000,
  });

  try {
    const schemaPath = resolveSchemaPath();
    if (!fs.existsSync(schemaPath)) {
      console.warn(`Schema file not found at ${schemaPath}; skipping migration.`);
      return;
    }
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    await pool.query(schemaSql);
    console.log('Redstar PostgreSQL schema migration completed successfully.');
  } finally {
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
