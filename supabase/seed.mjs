import { runSqlFiles } from './run-sql.mjs';

// Run after migrate.mjs.
await runSqlFiles({
  label: 'seed',
  folder: 'seeds',
  files: ['subjects_and_chapters.sql', 'mock_tests.sql', 'pyq_pdf_links.sql'],
});
