import fs from 'fs';
import path from 'path';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Client } = pg;
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const migrationFiles = [
  'security_policies.sql',
  'pyq_policies.sql'
];

async function runPolicies() {
  try {
    await client.connect();
    console.log('Connected to database. Running policies...');

    for (const file of migrationFiles) {
      const filePath = path.join(process.cwd(), 'database', 'policies', file);
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log(`Executing ${file}...`);
      await client.query(sql);
    }

    console.log('All policies completed successfully!');
  } catch (err) {
    console.error('Policy execution failed:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runPolicies();