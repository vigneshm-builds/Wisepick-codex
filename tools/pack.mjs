// Builds wisepick-for-codex.zip, the file people download. Usage: node tools/pack.mjs [output.zip]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..'), NAME = 'WisePick for Codex', out = path.resolve(process.argv[2] || path.join(ROOT, 'wisepick-for-codex.zip'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wisepick-pack-'));
for (const f of ['.agents', 'agents', 'plugins', 'setup.mjs', 'LICENSE', 'CREDITS.md', 'START HERE.txt', 'Install WisePick.cmd', 'Uninstall WisePick.cmd']) fs.cpSync(path.join(ROOT, f), path.join(tmp, NAME, f), { recursive: true });
fs.rmSync(out, { force: true });
const r = spawnSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', out, NAME], { cwd: tmp, encoding: 'utf8' });
fs.rmSync(tmp, { recursive: true, force: true });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
console.log(`${out} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
