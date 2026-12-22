import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const studioRoot = path.resolve(scriptDir, '..');
const viteBin = path.join(studioRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const releaseDir = path.join(studioRoot, 'release');
const builtHtml = path.join(releaseDir, 'index.html');
const targetHtml = path.join(releaseDir, '设计系统工作台.html');

const result = spawnSync(process.execPath, [viteBin, 'build', '--mode', 'singlefile'], {
  cwd: studioRoot,
  env: {
    ...process.env,
    VITE_SINGLEFILE: '1',
  },
  stdio: 'inherit',
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

if (!fs.existsSync(builtHtml)) {
  console.error(`Expected single-file build output not found: ${builtHtml}`);
  process.exit(1);
}

const backupHtml = `${targetHtml}.bak`;
let hasBackup = false;
try {
  if (fs.existsSync(targetHtml)) {
    fs.rmSync(backupHtml, { force: true });
    fs.renameSync(targetHtml, backupHtml);
    hasBackup = true;
  }
  fs.renameSync(builtHtml, targetHtml);
  if (hasBackup) {
    fs.rmSync(backupHtml, { force: true });
  }
} catch (err) {
  if (hasBackup && fs.existsSync(backupHtml) && !fs.existsSync(targetHtml)) {
    fs.renameSync(backupHtml, targetHtml);
  }
  console.error(`Failed to replace release output at ${targetHtml}:`, err);
  process.exit(1);
}

console.log(`Release written to ${path.relative(studioRoot, targetHtml)}`);
