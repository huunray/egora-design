// Builds Egora for GitHub Pages and publishes dist/ to the gh-pages branch of the `github` remote.
// Live at https://huunray.github.io/egora-design/  ·  run: npm run deploy:pages
import { execSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = '/egora-design/';
const run = (cmd, cwd) => execSync(cmd, { stdio: 'inherit', cwd, env: { ...process.env, GH_PAGES: '1' } });

run('npx vite build');

// CSS url('/fonts/...') points at public/ and is not rebased by Vite; prefix the base by hand
for (const f of readdirSync('dist/assets').filter((n) => n.endsWith('.css'))) {
  const p = join('dist/assets', f);
  writeFileSync(p, readFileSync(p, 'utf8').replace(/url\((['"]?)\/(fonts|logos|email)\//g, `url($1${BASE}$2/`));
}
copyFileSync('dist/index.html', 'dist/404.html'); // deep links load the app
writeFileSync('dist/.nojekyll', '');

const remote = execSync('git remote get-url github').toString().trim();
rmSync('dist/.git', { recursive: true, force: true });
run('git init -q -b gh-pages', 'dist');
run('git add -A', 'dist');
run(`git commit -q -m "Deploy ${new Date().toISOString()}"`, 'dist');
run(`git push -f ${remote} gh-pages`, 'dist');
rmSync('dist/.git', { recursive: true, force: true });
console.log(`\nLive: https://huunray.github.io${BASE}`);
