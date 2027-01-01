// Exports the web app to dist/, ready for `vercel deploy`.
// Vercel skips every folder named node_modules when uploading, which drops the
// icon fonts Expo exports to assets/node_modules. Move them to assets/vendor.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const link = path.join(dist, '.vercel', 'project.json');

// The export clears dist/, so keep the link to the Vercel project.
const savedLink = fs.existsSync(link) ? fs.readFileSync(link) : null;
try {
  execSync('npx expo export --platform web', { cwd: root, stdio: 'inherit' });
} finally {
  if (savedLink) {
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.writeFileSync(link, savedLink);
  }
}

const from = path.join(dist, 'assets', 'node_modules');
if (fs.existsSync(from)) {
  const to = path.join(dist, 'assets', 'vendor');
  fs.cpSync(from, to, { recursive: true });
  fs.rmSync(from, { recursive: true });

  let changed = 0;
  for (const file of fs.readdirSync(dist, { recursive: true })) {
    if (!/\.(js|css|html|json)$/.test(file)) continue;
    const full = path.join(dist, file);
    const before = fs.readFileSync(full, 'utf8');
    const after = before.replaceAll('assets/node_modules/', 'assets/vendor/');
    if (after !== before) {
      fs.writeFileSync(full, after);
      changed++;
    }
  }
  if (!changed) throw new Error('No asset references were rewritten; icons would be missing.');
  console.log(`Moved assets/node_modules to assets/vendor (${changed} files updated)`);
}
