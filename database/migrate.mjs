import { runSqlFiles } from './run-sql.mjs';

// Order matters: later files depend on tables from earlier ones.
await runSqlFiles({
  label: 'migrate',
  folder: 'migrations',
  files: [
    'initial_schema.sql',
    'questions_and_tests.sql',
    'attempts_and_progress.sql',
    'doubts_and_tutor.sql',
    'scoring_rpc.sql',
    'pyq.sql',
    'doubts_status_workflow.sql',
  ],
});
