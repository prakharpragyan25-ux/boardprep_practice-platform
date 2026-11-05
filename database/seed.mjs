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
  'pyq_pdf_links.sql',
  'subjects_and_chapters.sql',
];

async function runSeedData() {
  try {
    await client.connect();
    console.log('Connected to database. Running seed data...');

    for (const file of migrationFiles) {
      const filePath = path.join(process.cwd(), 'database', 'seeds', file);
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log(`Executing ${file}...`);
      await client.query(sql);
    }

    console.log('All seed data inserted successfully!');
  } catch (err) {
    console.error('Seed data insertion failed:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runSeedData();