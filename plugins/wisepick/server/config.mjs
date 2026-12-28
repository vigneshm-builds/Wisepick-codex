// The one setting in config.toml that both the panel and setup.mjs can change. Lines we add are marked, so only those are ever removed.
import fs from 'node:fs';
import path from 'node:path';
import { CODEX_HOME } from './core.mjs';
import { createHash } from 'node:crypto';
// Helper files from earlier versions, so an update may replace them. When a file in agents/ changes, add the sha256 of the version that was public.
const OLD_AGENTS = { 'deep_thinker.toml': ['697b542e66aaaa74d5c84d2f3f38ab52a7ef1d71c845891900c68e79d60aa5ba'], 'sol_worker.toml': ['15ce8120dfd7aeb8a760428ecd930a6f6c9e61504cd4f27a5c6f2c1043cf9971', '5be756b59f175e0f2737557084d3a7c31bcf97f9ef091cd3995e1344b2e2d570', '28fcd3e644f28ed16c8f9503fa3092f3cb949281435572997b979ce05eb5351c', 'e39e930dcb7377d0b227d944247f4468e29abe4deecc9c0b22611bb19c0e7988'], 'basic_worker.toml': ['675c97d3cfc69863006c2fc7b81ba2fe0a2352d302a72f0f02c3892e9a495073'] };
export const ourAgent = (name, text) => (OLD_AGENTS[name] || []).includes(createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex'));
export const MARK = '# added by wisepick', FULL = 53;
const FILE = path.join(CODEX_HOME, 'config.toml'), KEY = 'model_post_turn_compact_threshold_percent', OLD_KEY = 'model_auto_compact_token_limit';
export const readConfig = () => { try { return fs.readFileSync(FILE, 'utf8'); } catch { return ''; } };
export const dropLine = (t, key) => t.split('\n').filter(l => !(l.startsWith(`${key} =`) && l.includes(MARK))).join('\n');
export function writeConfig(text) {
  if (readConfig() === text) return;
  fs.mkdirSync(CODEX_HOME, { recursive: true });
  if (fs.existsSync(FILE)) fs.copyFileSync(FILE, `${FILE}.bak-wisepick-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  fs.writeFileSync(FILE, text);
}
// Codex sums up a chat after a finished answer, once it is this full. Codex only takes a share of what the model can hold: 53% is about
// 250,000 tokens on Sol and 137,000 on Astra. 0 means off, so a person's own 0 is their choice too.
const found = key => { const l = readConfig().split(/^\s*\[/m)[0].split('\n').find(x => new RegExp(`^\\s*${key}\\s*=`).test(x)); return !l ? 'off' : l.includes(MARK) ? 'on' : 'own'; };
export const compactState = () => (found(OLD_KEY) === 'own' ? 'own' : found(KEY));
export function setCompact(on) {
  if (compactState() === 'own') return 'You already set your own limit, so it was left alone.';
  const t = dropLine(dropLine(readConfig(), OLD_KEY), KEY); // up to 2.12.0 the switch wrote the old key, which could also shorten a chat in the middle of a job
  writeConfig(on ? `${KEY} = ${FULL} ${MARK}\n${t}` : t); // a top-level key must come before any [section]
  return on ? 'On: a chat is shortened after an answer, from about 250,000 tokens on Sol.' : 'Off: Codex uses its own limit again.';
}
// The effort new chats start with. A chat that is open keeps its own, and the app reads this line only when it starts.
const EFFORT = 'model_reasoning_effort', LOW = /^(none|minimal|low|medium)$/;
const effortLine = t => { const top = t.split(/^\s*\[/m)[0], m = new RegExp(`^${EFFORT}[ \\t]*=[ \\t]*["']([\\w-]+)["'][^\\r\\n]*`, 'm').exec(top); return m && { line: m[0], value: m[1], at: m.index }; };
export const effortState = () => { const l = effortLine(readConfig()); return !l ? 'off' : l.line.includes(MARK) ? 'on' : LOW.test(l.value) ? 'own' : 'off'; };
export function setEffort(on) {
  const t = readConfig(), l = effortLine(t), state = effortState(), put = n => t.slice(0, l.at) + n + t.slice(l.at + l.line.length);
  if (on ? state !== 'off' : state !== 'on') return state === 'own' ? 'New chats already start on Medium or lower, so it was left alone.' : 'Nothing to change.';
  if (on) writeConfig(l ? put(`${EFFORT} = "medium" ${MARK}, was "${l.value}"`) : `${EFFORT} = "medium" ${MARK}\n${t}`);
  else { const was = /, was "([\w-]+)"/.exec(l.line)?.[1]; writeConfig(was ? put(`${EFFORT} = "${was}"`) : t.slice(0, l.at) + t.slice(l.at + l.line.length).replace(/^\r?\n/, '')); }
  return on ? 'On: new chats start on Medium once you have restarted the ChatGPT app.' : 'Off: new chats start on your earlier effort once you have restarted the ChatGPT app.';
}
