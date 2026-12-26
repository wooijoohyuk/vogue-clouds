// Keep the Worker, dotfiles, local secrets and Git metadata outside the asset directory.
import { copyFileSync, mkdirSync } from 'node:fs';

const files = [
  'index.html',
  'app.js',
  'feeds.js',
  'style.css',
  'cloud.svg',
  'saira.woff2',
  'SAIRA-LICENSE',
  'LICENSE',
];
mkdirSync('.worker-public', { recursive: true });
for (const file of files) copyFileSync(file, '.worker-public/' + file);
