// New versions. Asks GitHub once a day for one small public file. The request carries nothing about the person or their work.
// A new version is downloaded and installed only after a click on "Update now", or by itself once the person chose that.
// Trusting the changed hook stays their own click in Codex. Nothing here may do it for them or get around it.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODEX_HOME, DATA, VERSION, newer, settings } from './core.mjs';

export { newer };
export const REPO = 'https://github.com/vigneshm-builds/Wisepick-codex';
const LATEST = 'https://raw.githubusercontent.com/vigneshm-builds/Wisepick-codex/main/latest.json', API = 'https://api.github.com/repos/vigneshm-builds/Wisepick-codex/releases/tags/v', ZIP = 'wisepick-for-codex.zip', TOP = 'WisePick for Codex';
const FILE = path.join(DATA, 'update.json'), STAGE = path.join(DATA, 'update'), LOCK = path.join(DATA, 'update.lock'), MINUTE = 60_000, DAY = 86_400_000;
const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };
const write = o => { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(o)); };
const note = o => write({ ...read(), ...o });
export function clean(j) { // whatever the file says, only a version number and a few short plain lines get through
  if (typeof j?.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(j.version)) return null;
  return { version: j.version, news: (Array.isArray(j.news) ? j.news : []).filter(t => typeof t === 'string').slice(0, 3).map(t => t.replace(/\s+/g, ' ').trim().slice(0, 140)) };
}
export async function check(get = fetch, now = Date.now()) {
  if (!settings().updates || Math.abs(now - (read().at || 0)) < DAY) return; // abs: a clock that was set back must not silence this
  note({ at: now }); // noted first, so several open chats do not all ask
  try {
    const r = await get(LATEST, { signal: AbortSignal.timeout(10_000) }), latest = r.ok && clean(JSON.parse((await r.text()).slice(0, 5000)));
    if (latest) return note({ latest });
  } catch { /* offline, or GitHub did not answer */ }
  note({ at: now - DAY + 60 * MINUTE }); // no answer: again in an hour, not tomorrow
}
export const help = () => (read().latest ? `${REPO}/issues/new/choose` : null); // only once the public page has answered

// Only the copy that setup installed can replace itself. A copy somebody works on, or one from an older setup, gets the download page.
const inside = (f, dir) => { const r = path.relative(dir, f); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
export const can = (here = fileURLToPath(import.meta.url)) => inside(here, path.join(CODEX_HOME, 'plugins', 'cache', 'wisepick-local')) && fs.existsSync(path.join(CODEX_HOME, 'wisepick-app', 'setup.mjs'));
const hookVersion = () => { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'hook-last.json'), 'utf8')).version; } catch { return '0.0.0'; } };
export function update(able = can()) { // what the panel shows, or null
  const o = read(), latest = settings().updates ? clean(o.latest) : null; if (!latest || !newer(latest.version, VERSION)) return null;
  const v = latest.version, state = o.installed === v ? 'installed' : o.failed?.version === v ? 'failed' : 'new';
  return { ...latest, page: `${REPO}/releases/latest`, can: able, state, why: state === 'failed' ? o.failed.why : '', trusted: state === 'installed' && !newer(v, hookVersion()) };
}

// Everything must fit: our own release with this number, the file's size and fingerprint as GitHub states them, only plain files in our folder, and the version inside.
// This catches a broken or swapped download. It cannot help if somebody gets into the GitHub account itself.
export async function stage(version, get = fetch) {
  const was = read().staged; if (was === version && fs.existsSync(path.join(STAGE, version, TOP, 'setup.mjs'))) return path.join(STAGE, version, TOP);
  const no = why => { throw new Error(why); }, r = await get(API + version, { signal: AbortSignal.timeout(15_000), headers: { accept: 'application/vnd.github+json' } });
  if (!r.ok) no(r.status === 404 ? 'The new version is not ready to download yet.' : 'GitHub did not answer as expected.');
  const rel = JSON.parse(await r.text()), a = (rel.assets || []).find(x => x.name === ZIP), sha = /^sha256:([0-9a-f]{64})$/.exec(a?.digest || '')?.[1];
  if (rel.tag_name !== `v${version}` || rel.draft || rel.prerelease || !sha || !(a.size > 0 && a.size < 5_000_000) || a.browser_download_url !== `${REPO}/releases/download/v${version}/${ZIP}`) no('The new version on GitHub is not complete.');
  const z = await get(a.browser_download_url, { signal: AbortSignal.timeout(60_000) }); if (!z.ok) no('The download did not work.');
  const data = Buffer.from(await z.arrayBuffer()); if (data.length !== a.size || crypto.createHash('sha256').update(data).digest('hex') !== sha) no('The download is not the file that GitHub describes.');
  fs.rmSync(STAGE, { recursive: true, force: true }); const dir = path.join(STAGE, version), zip = path.join(STAGE, ZIP); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(zip, data);
  const tar = (...x) => { const t = spawnSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), x, { encoding: 'utf8', windowsHide: true, timeout: 60_000 }); if (t.status !== 0) no('The download could not be unpacked.'); return t.stdout.split(/\r?\n/).filter(Boolean); };
  if (tar('-tf', zip).some(f => !f.startsWith(`${TOP}/`) || /(^|[\\/])\.\.([\\/]|$)|[:\\]/.test(f)) || tar('-tvf', zip).some(l => !/^[-d]/.test(l))) no('The download holds something unexpected.');
  tar('-xf', zip, '-C', dir); fs.rmSync(zip, { force: true });
  const app = path.join(dir, TOP); if (JSON.parse(fs.readFileSync(path.join(app, 'plugins', 'wisepick', '.codex-plugin', 'plugin.json'), 'utf8')).version !== version || !fs.existsSync(path.join(app, 'setup.mjs'))) no('The download holds another version.');
  note({ staged: version }); return app;
}
const run = app => new Promise(ok => { // the same setup a person starts by double-click. It keeps the old version when something goes wrong, and never replaces a helper they wrote.
  let err = ''; const p = spawn(process.execPath, [path.join(app, 'setup.mjs'), 'install', '--copy'], { cwd: app, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, CODEX_HOME, WISEPICK_DATA: DATA, WISEPICK_NO_PAUSE: '1' } });
  p.stderr.on('data', b => { err += b; }); p.on('error', e => ok({ code: 1, err: e.message })); p.on('close', code => ok({ code, err: err.trim() }));
});
const locked = now => { try { return Math.abs(now - fs.statSync(LOCK).mtimeMs) < 5 * MINUTE; } catch { return false; } }; // an old lock is from an update that was cut off
export async function install(version, { get = fetch, go = run, now = Date.now() } = {}) {
  if (!newer(version, VERSION) || read().installed === version || locked(now)) return;
  fs.rmSync(LOCK, { recursive: true, force: true }); try { fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(LOCK); } catch { return; } // another chat was faster
  try {
    const { code, err } = await go(await stage(version, get)); if (code !== 0 && code !== 2) throw new Error(err || 'The setup did not finish.'); // 2: the new version is in, and only something after it failed
    const { failed, staged, ...o } = read(); write({ ...o, installed: version }); fs.rmSync(STAGE, { recursive: true, force: true });
  } catch (e) { note({ failed: { version, at: now, why: String(e.message).slice(0, 400) } }); } finally { fs.rmSync(LOCK, { recursive: true, force: true }); }
}

// Runs once a minute in the panel's server. It downloads first, the hook then says so in the chat, and only after that it installs: once the files changed, the hook is silent until it is trusted.
export async function tick({ get = fetch, go = run, now = Date.now(), able = can() } = {}) {
  if (!able) return; await check(get, now); const u = update(able), o = read(); if (!u || !settings().autoUpdate || u.state === 'installed' || (u.state === 'failed' && Math.abs(now - o.failed.at) < DAY) || locked(now)) return;
  if (o.told?.version === u.version && o.told.auto) { if (now - o.told.at > MINUTE / 2) await install(u.version, { get, go, now }); return; }
  if (o.staged === u.version || Math.abs(now - (o.tried || 0)) < 60 * MINUTE) return;
  note({ tried: now }); try { await stage(u.version, get); } catch { /* the release may still be on its way: again in an hour */ }
}
// One line in the chat for each new version, or ''.
export function updateLine({ now = Date.now(), able = can() } = {}) {
  const u = able && update(able), o = read(), auto = settings().autoUpdate; if (!u || u.state !== 'new' || (o.told?.version === u.version && (o.told.auto || !auto))) return '';
  if (auto && o.staged !== u.version) return '';
  note({ told: { version: u.version, at: now, auto } });
  return auto ? `Version ${u.version} installs itself in a minute. Codex then keeps WisePick off until you trust the new version: open Settings > Hooks > WisePick and click Trust.` : `Version ${u.version} is out. Open the WisePick panel and click "Update now".`;
}
