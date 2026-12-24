// The one setting in config.toml that both the panel and setup.mjs can change. Lines we add are marked, so only those are ever removed.
import fs from 'node:fs';
import path from 'node:path';
import { CODEX_HOME } from './core.mjs';
export const MARK = '# added by wisepick', LIMIT = 150_000;
const FILE = path.join(CODEX_HOME, 'config.toml'), KEY = 'model_auto_compact_token_limit';
export const readConfig = () => { try { return fs.readFileSync(FILE, 'utf8'); } catch { return ''; } };
export const dropLine = (t, key) => t.split('\n').filter(l => !(l.startsWith(`${key} =`) && l.includes(MARK))).join('\n');
export function writeConfig(text) {
  if (readConfig() === text) return;
  fs.mkdirSync(CODEX_HOME, { recursive: true });
  if (fs.existsSync(FILE)) fs.copyFileSync(FILE, `${FILE}.bak-wisepick-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  fs.writeFileSync(FILE, text);
}
export const compactState = () => { const l = readConfig().split('\n').find(x => new RegExp(`^\\s*${KEY}\\s*=`).test(x)); return !l ? 'off' : l.includes(MARK) ? 'on' : 'own'; };
export function setCompact(on) {
  if (compactState() === 'own') return 'You already set your own limit, so it was left alone.';
  const t = dropLine(readConfig(), KEY);
  writeConfig(on ? `${KEY} = ${LIMIT} ${MARK}\n${t}` : t); // a top-level key must come before any [section]
  return on ? 'On: new chats are shortened at about 150,000 tokens.' : 'Off: Codex uses its own limit again.';
}
