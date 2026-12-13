// Writes deployer.config.json for a Windows PC. Used by start-deployer.bat.
// Usage: node init-config.mjs <root folder> <branch>
// It never overwrites an existing config.
import fs from 'node:fs';
import path from 'node:path';

const root = (process.argv[2] || 'C:/boardprep').replace(/\\/g, '/').replace(/\/$/, '');
const branch = process.argv[3] || 'main';
const file = path.join(process.argv[2] || 'C:/boardprep', 'deployer.config.json');

if (fs.existsSync(file)) { console.log(`Config already exists: ${file}`); process.exit(0); }
fs.mkdirSync(path.dirname(file), { recursive: true });
const cfg = {
  repoDir: `${root}/repo`,
  envFile: `${root}/.env`,
  stateDir: `${root}/deployer-data`,
  remote: 'origin',
  branch,
  pollSeconds: 60,
  livePort: 3000,
  testPort: 3100,
  waitSeconds: 150,
  runUnitTests: true,
  smoke: { database: true, skipPaths: [], accounts: {} },
  notify: { telegramBotToken: '', telegramChatId: '', webhookUrl: '' },
};
fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
console.log(`Created ${file} (watching branch "${branch}").`);
