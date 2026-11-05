import fs from 'fs';
import path from 'path';
import pg from 'pg';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Reads DATABASE_URL from backend/.env.local, where the server keys live.
const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, '..', 'backend', '.env.local') });

const { Client } = pg;
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const migrationFiles = [
  'initial_schema.sql',
  'questions_and_tests.sql',
  'attempts_and_progress.sql',
  'scoring_rpc.sql',
  'security_policies.sql',
  'doubts_and_tutor.sql'
];

async function runMigrations() {
  try {
    await client.connect();
    console.log('Connected to database. Running migrations...');

    for (const file of migrationFiles) {
      const filePath = path.join(here, 'migrations', file);
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log(`Executing ${file}...`);
      await client.query(sql);
    }

    console.log('All migrations completed successfully!');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigrations();