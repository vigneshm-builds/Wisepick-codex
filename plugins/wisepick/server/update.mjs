// "New version available": asks GitHub once a day for one small public file, and only while the panel is in use.
// The request carries nothing about the person or their work. Nothing is ever downloaded or installed from here.
import fs from 'node:fs';
import path from 'node:path';
import { DATA, VERSION, settings } from './core.mjs';

export const REPO = 'https://github.com/vigneshm-builds/Wisepick-codex';
const LATEST = 'https://raw.githubusercontent.com/vigneshm-builds/Wisepick-codex/main/latest.json';
const FILE = path.join(DATA, 'update.json'), DAY = 86_400_000;
const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };
const write = o => { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(o)); };
export const newer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); return (x[0] - y[0] || x[1] - y[1] || x[2] - y[2]) > 0; };
export function clean(j) { // whatever the file says, only a version number and a few short plain lines get through
  if (typeof j?.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(j.version)) return null;
  return { version: j.version, news: (Array.isArray(j.news) ? j.news : []).filter(t => typeof t === 'string').slice(0, 3).map(t => t.replace(/\s+/g, ' ').trim().slice(0, 140)) };
}
export async function check(get = fetch, now = Date.now()) {
  const was = read(); if (!settings().updates || Math.abs(now - (was.at || 0)) < DAY) return; // abs: a clock that was set back must not silence this
  write({ ...was, at: now }); // noted first, so several open chats do not all ask
  try {
    const r = await get(LATEST, { signal: AbortSignal.timeout(10_000) }); if (!r.ok) return;
    const latest = clean(JSON.parse((await r.text()).slice(0, 5000))); if (latest) write({ at: now, latest });
  } catch { /* offline: try again tomorrow */ }
}
export const help = () => (read().latest ? `${REPO}/issues/new/choose` : null); // only once the public page has answered
export function update() { // what the panel shows, or null
  const latest = settings().updates ? clean(read().latest) : null;
  return latest && newer(latest.version, VERSION) ? { ...latest, page: `${REPO}/releases/latest` } : null;
}
