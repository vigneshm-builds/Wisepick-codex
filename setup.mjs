// Installs, checks or removes WisePick. Backs up every file it changes.
//   node setup.mjs preview | install | check | uninstall
//   node setup.mjs compact on | off     (shortens a big chat after a finished answer)
// Add --copy to install from a permanent copy, so the downloaded folder can be deleted afterwards.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DATA, VERSION, findCodex, askLuna, settings, saveSettings, READER } from './plugins/wisepick/server/core.mjs';
import { MARK, ourAgent, compactState, dropLine, setCompact, setEffort } from './plugins/wisepick/server/config.mjs';
import { helpersOn, rulesState, setHelpers, setRules, setTrust, withoutHelpers, withoutRules, withoutTrust } from './plugins/wisepick/server/rules.mjs';
import { titleOf, without } from './plugins/wisepick/server/prompt-hook.mjs';
import { OLD, adopt, copyData, dropOld, isOld } from './plugins/wisepick/server/legacy.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
const BEGIN = '<!-- wisepick:begin -->', END = '<!-- wisepick:end -->';
const ID = 'wisepick@wisepick-local';
// The permanent copy. Not in AppData: Windows hides what the ChatGPT app writes there from every other program, so an install
// started from a Codex chat could not be removed by double-clicking. Versions before 2.1 did use AppData.
const APP = path.join(HOME, 'wisepick-app'), BEFORE = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'WisePick');
const AGENTS = ['basic_worker.toml', 'sol_worker.toml', 'scout.toml', 'deep_thinker.toml'];
const cmd = process.argv[2] || 'preview';
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
function write(f, text) {
  if (read(f) === text) return;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const bak = `${f}.bak-wisepick-${stamp}`; if (fs.existsSync(f) && !fs.existsSync(bak)) fs.copyFileSync(f, bak); // one run keeps the first, untouched version
  fs.writeFileSync(f, text);
}
const strip = t => { const i = t.indexOf(BEGIN), j = t.indexOf(END); return i >= 0 && j > i ? (t.slice(0, i).trimEnd() + '\n' + t.slice(j + END.length).trimStart()).trimStart() : t; };
const codex = findCodex();
const run = (...a) => { if (!codex) return { ok: false, out: '' }; const r = spawnSync(codex, a, { encoding: 'utf8', windowsHide: true, timeout: 60_000 }); return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim() }; };

// The first version put its hook here. Two hooks would clash, so only that entry goes.
function withoutOldHook(text) {
  const doc = JSON.parse(text); let n = 0;
  for (const [ev, groups] of Object.entries(doc.hooks || {})) {
    doc.hooks[ev] = groups.filter(g => { const all = g.hooks || [], rest = all.filter(h => !/token-saving-mods[\\/]+bin[\\/]+tsm\.mjs/.test(h.command || '')); if (rest.length === all.length) return true; n++; g.hooks = rest; return rest.length > 0; });
    if (!doc.hooks[ev].length) delete doc.hooks[ev];
  }
  return n ? JSON.stringify(doc, null, 2) + '\n' : null;
}
// Versions before 2.6 wrote down the first 120 characters of a message, and 2.6.0 still wrote down Luna's reason, which can repeat some of it. An update takes both out.
function forgetMessages() {
  const f = path.join(DATA, 'routes.jsonl'), t = read(f); if (!t) return;
  const out = t.split('\n').flatMap(l => { try { const { prompt, ...r } = JSON.parse(l); if (r.work && r.why) { r.tip = without(r.tip, r.why); delete r.why; } return [JSON.stringify(prompt === undefined || r.title ? r : { ...r, title: r.kind === 'cold' ? prompt : titleOf(r) })]; } catch { return []; } });
  if (out.join('\n').trim() !== t.trim()) fs.writeFileSync(f, out.join('\n') + '\n');
}
// Settings in config.toml that this script owns are marked, so uninstall removes only its own.
const config = path.join(HOME, 'config.toml');
function setHelper(on) {
  let t = dropLine(read(config) || '', 'default_subagent_model');
  // Our heading goes only when nothing of the person's is left under it. Otherwise it stays, without our mark.
  if (!on) t = t.replace(new RegExp(`\\n?\\[agents\\] ${MARK}\\n`), (m, at) => (/^\s*(\[|$)/.test(t.slice(at + m.length)) ? '\n' : '\n[agents]\n'));
  else if (!/default_subagent_model/.test(t)) t = /^\[agents\][^\n]*$/m.test(t) ? t.replace(/^\[agents\][^\n]*$/m, m => `${m}\ndefault_subagent_model = "gpt-6.2-sol" ${MARK}`) : `${t.trimEnd()}\n\n[agents] ${MARK}\ndefault_subagent_model = "gpt-6.2-sol" ${MARK}\n`;
  write(config, on ? t : `${t.trimEnd()}\n`);
}
const hooksFile = path.join(HOME, 'hooks.json'), rules = path.join(HOME, 'AGENTS.md');

// Token Saver was this mod's name before 2.0. Its settings and progress move over, and then the old copy goes.
const hasOld = () => isOld(read(config) || '') || /<!-- token-saver/.test(read(rules) || '');
const adoptMarks = () => { for (const f of [config, rules]) { const t = read(f); if (t) write(f, adopt(t)); } };
function removeOld() {
  run('plugin', 'remove', OLD.id); run('plugin', 'marketplace', 'remove', OLD.market);
  const t = read(config) || ''; if (!isOld(dropOld(t))) write(config, dropOld(t)); else return false;
  const dir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), OLD.folder); // only the copy our own installer made
  try { if (fs.existsSync(path.join(dir, 'plugins', OLD.plugin)) && path.resolve(dir).toLowerCase() !== path.resolve(HERE).toLowerCase()) fs.rmSync(dir, { recursive: true, force: true }); } catch { /* in use: harmless leftovers */ }
  return true;
}
if (!codex && cmd !== 'uninstall') { console.error('Codex was not found on this computer. Install the ChatGPT app from the Microsoft Store, open it and sign in once, then run this again.'); process.exit(1); }
// Before anything is changed: a helper file the person wrote themself stops us. Our own older files do not.
if (cmd === 'preview' || cmd === 'install') for (const a of AGENTS) { const cur = read(path.join(HOME, 'agents', a)); if (cur !== null && cur !== read(path.join(HERE, 'agents', a)) && !ourAgent(a, cur) && !process.argv.includes('--replace-agents')) { console.error(`You already have a different ${path.join(HOME, 'agents', a)}. Nothing was changed. Add --replace-agents to replace it (a backup is kept).`); process.exit(1); } }
if (cmd === 'preview' || cmd === 'install') { const old = read(hooksFile); if (old) try { withoutOldHook(old); } catch { console.error(`${hooksFile} is not valid JSON, so nothing was changed.`); process.exit(1); } }
if (cmd === 'install' && process.argv.includes('--copy')) {
  const to = APP;
  if (path.resolve(to).toLowerCase() !== path.resolve(HERE).toLowerCase()) {
    if (fs.existsSync(to) && !fs.existsSync(path.join(to, 'plugins', 'wisepick'))) { console.error(`${to} already holds something else, so nothing was changed.`); process.exit(1); }
    // The new copy is complete before the old one goes, so a full disk or a crash cannot leave half an app.
    // The time in the name makes these folders ours. A folder with another name, such as a backup the person made, is never deleted.
    const stamp = Date.now(), next = `${to}.new-${stamp}`, before = `${to}.old-${stamp}`, own = new RegExp(`^${path.basename(to).replace(/[.]/g, '\\.')}\\.(new|old)-\\d{13}$`), drop = d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* tried again at the next update */ } };
    try { for (const f of ['.agents', 'agents', 'plugins', 'setup.mjs', 'LICENSE', 'CREDITS.md', 'START HERE.txt', 'Uninstall WisePick.cmd']) if (fs.existsSync(path.join(HERE, f))) fs.cpSync(path.join(HERE, f), path.join(next, f), { recursive: true }); } catch (e) { drop(next); console.error(`The new files could not be copied, so nothing was changed: ${e.message}`); process.exit(1); }
    const had = fs.existsSync(to);
    try { if (had) fs.renameSync(to, before); } catch { // in use, for example by an open app: keep a copy, then put the new files over the old ones
      try { fs.cpSync(to, before, { recursive: true }); } catch (e) { drop(before); drop(next); console.error(`The old version could not be saved, so nothing was changed: ${e.message}`); process.exit(1); }
      try { fs.cpSync(next, to, { recursive: true, force: true }); } catch (e) { let back = true; try { fs.cpSync(before, to, { recursive: true, force: true }); } catch { back = false; } drop(next); if (back) drop(before); console.error(`The new files could not be copied, so ${back ? 'the old version stays' : `only a copy of the old version is left, in ${before}`}: ${e.message}`); process.exit(1); }
      drop(next);
    }
    if (fs.existsSync(next)) { try { fs.renameSync(next, to); } catch (e) { if (!fs.existsSync(to) && fs.existsSync(before)) fs.renameSync(before, to); drop(next); console.error(`The new version could not be put in place, so the old one stays: ${e.message}`); process.exit(1); } }
    const code = spawnSync(process.execPath, [path.join(to, 'setup.mjs'), 'install', ...process.argv.slice(3).filter(a => a !== '--copy')], { stdio: 'inherit' }).status ?? 1;
    // The old version stays until the new one is really in. Code 2: the new one is in, and only something after it failed.
    if (code !== 0 && code !== 2 && had) {
      let back = true; try { fs.cpSync(before, to, { recursive: true, force: true }); } catch { back = false; }
      console.error(back ? 'The update did not finish, so the files of the old version are back. Your old version stays.' : `The update did not finish. Your old version is still in ${before}.`);
      if (!back) process.exit(code);
    }
    drop(before);
    if (code === 0 || code === 2) for (const f of fs.readdirSync(path.dirname(to))) if (own.test(f)) drop(path.join(path.dirname(to), f)); // left by an update that was cut off
    process.exit(code);
  }
}
if (cmd === 'preview' || cmd === 'install') {
  const old = read(hooksFile); let cleaned = null;
  if (old) try { cleaned = withoutOldHook(old); } catch { console.error(`${hooksFile} is not valid JSON, so nothing was changed.`); process.exit(1); }
  console.log(`${cmd === 'preview' ? 'This would' : 'Now'}:
- add the WisePick plugin to Codex, from ${HERE}
- add four helpers in ${path.join(HOME, 'agents')}: basic_worker and sol_worker (Sol), scout (Luna) and deep_thinker (Astra)
- make Sol the model for helpers that do not name one${settings().compact && compactState() !== 'own' ? '\n- let Codex shorten a very long chat after a finished answer (a line in config.toml, with its own switch in Settings)' : ''}
- add a short "WisePick" section${settings().rules ? ', six working rules' : ''}${settings().auto ? ' and the rules for using helpers' : ''} to ${rules}${hasOld() ? '\n- move your settings and progress over from Token Saver (the old name of this mod), then remove that old copy' : ''}${cleaned ? `\n- remove the old token-saving-mods hook from ${hooksFile}` : ''}`);
  if (cmd === 'preview') process.exit(0);
  let add = run('plugin', 'marketplace', 'add', HERE);
  if (!add.ok && /already/i.test(add.out)) { // the name is taken by an earlier copy of WisePick in another folder
    const was = /\[marketplaces\.wisepick-local\][^[]*?source = ['"](?:\\\\\?\\)?([^'"]+)['"]/.exec(read(config) || '')?.[1];
    if (was && path.resolve(was.replace(/\\\\/g, '\\')).toLowerCase() !== path.resolve(HERE).toLowerCase()) { run('plugin', 'marketplace', 'remove', 'wisepick-local'); add = run('plugin', 'marketplace', 'add', HERE); }
  }
  if (!add.ok && !/already/i.test(add.out)) { console.error(`Codex refused the plugin source:\n${add.out}`); process.exit(1); }
  const inst = run('plugin', 'add', ID);
  if (!inst.ok) { if (hasOld()) run('plugin', 'marketplace', 'remove', 'wisepick-local'); console.error(/access is denied/i.test(inst.out) ? 'The ChatGPT app is using the current copy. Quit it fully (also from the system tray) and run this again.' : `Codex could not install the plugin:\n${inst.out}`); process.exit(1); }
  // From here Codex has the new version, so a failure must not bring the old files back.
  process.on('uncaughtException', e => { console.error(`The new version is in, but the setup did not finish: ${e.message}\nQuit the ChatGPT app fully (also from the system tray) and run this again.`); process.exit(2); });
  const hadOld = hasOld(); copyData(HOME, DATA); adoptMarks(); forgetMessages();
  for (const a of AGENTS) write(path.join(HOME, 'agents', a), read(path.join(HERE, 'agents', a)));
  write(rules, `${strip(read(rules) || '').trimEnd()}\n\n${BEGIN}\n${read(path.join(HERE, 'agents', 'AGENTS.block.md')).trim()}\n${END}\n`.trimStart());
  setRules(settings().rules); setHelpers(settings().auto); { let ran = ''; try { ran = JSON.parse(read(path.join(DATA, 'hook-last.json'))).version; } catch { /* a first install */ } setTrust(ran !== VERSION); } // off stays off when the person switched them off in the panel
  if (cleaned) write(hooksFile, cleaned);
  setHelper(true); if (settings().compact) setCompact(true); // off stays off
  if (hadOld && !removeOld()) { console.error('\nWisePick is in, but the old Token Saver could not be removed, so both would run. Quit the ChatGPT app fully (also from the system tray) and run this again.'); process.exit(2); }
  if (HERE.toLowerCase() === APP.toLowerCase() && fs.existsSync(path.join(BEFORE, 'plugins', 'wisepick'))) try { fs.rmSync(BEFORE, { recursive: true, force: true }); } catch { /* in use: harmless leftovers */ }
  console.log(`
Installed. Three steps are left, and only you can do them:
1. Quit the ChatGPT app fully, also from the icon near the clock, and open it again.
2. Open Settings > Hooks > WisePick, read the hook, and click Trust. Until then WisePick gives no advice, and Codex works as usual. If WisePick is not in the list, the app was not fully closed: do step 1 again.
3. Start a new Codex chat and type: Open the WisePick panel
If you do not see the panel: Show tabs (top right), the three dots next to "Open", then WisePick.`);
} else if (cmd === 'check') {
  const line = (ok, t) => console.log(`${ok ? 'OK  ' : 'FAIL'} ${t}`);
  const list = run('plugin', 'list', '--marketplace', 'wisepick-local').out.split('\n').find(l => l.trim().startsWith(ID)) || '';
  line(/installed/i.test(list) && !/not installed|disabled/i.test(list), `Plugin: ${list.trim().replace(/\s+/g, ' ') || 'not installed'}`);
  for (const a of AGENTS) line(read(path.join(HOME, 'agents', a)) !== null, `Helper ${a}`);
  line(/default_subagent_model/.test(read(config) || ''), 'Helpers default to Sol');
  console.log(`${compactState() !== 'off' ? 'ON  ' : 'OFF '} Shorter chats (node setup.mjs compact on)`);
  line((read(rules) || '').includes(BEGIN), 'WisePick section in AGENTS.md');
  console.log(`${{ on: 'ON  ', off: 'OFF ', hidden: 'OFF ' }[rulesState()]} Working rules${rulesState() === 'hidden' ? ' (your AGENTS.override.md replaces them)' : ''}`);
  console.log(`${helpersOn() ? 'ON  ' : 'OFF '} Automatic helpers`);
  try { const r = await askLuna('What is the code word?', '1\tThe code word is maple.'); line(/maple/i.test(r.text), `${READER} answered`); } catch (e) { line(false, `Luna: ${e.message}`); }
} else if (cmd === 'compact') {
  const on = process.argv[3] !== 'off'; saveSettings({ compact: on }); console.log(setCompact(on));
} else if (cmd === 'uninstall') {
  run('plugin', 'remove', ID); run('plugin', 'marketplace', 'remove', 'wisepick-local');
  for (const a of AGENTS) { const f = path.join(HOME, 'agents', a); const cur = read(f); if (cur !== null && (cur === read(path.join(HERE, 'agents', a)) || ourAgent(a, cur))) fs.rmSync(f); }
  adoptMarks(); if (hasOld()) removeOld();
  setHelper(false); setCompact(false); setEffort(false);
  const t = read(rules); const bare = t && withoutTrust(withoutHelpers(withoutRules(strip(t)))); if (t && bare !== t) write(rules, bare);
  try { const f = path.join(HOME, 'wisepick-data', 'coach.json'), s = JSON.parse(fs.readFileSync(f, 'utf8')); delete s.hello; fs.writeFileSync(f, JSON.stringify(s)); } catch { /* nothing saved yet */ } // installing again welcomes again
  // Say it only when it is true: Codex itself is asked whether the plugin is gone.
  const list = run('plugin', 'list'), left = list.out.split('\n').find(l => l.trim().startsWith(ID) && /installed/i.test(l) && !/not installed/i.test(l));
  if (!list.ok || left) { console.error(`${codex ? 'Not finished: Codex ' + (left ? 'still has the WisePick plugin.' : 'did not say whether the WisePick plugin is gone.') : 'Not finished: the ChatGPT app was not found, so the plugin itself could not be removed.'} The helpers, rules and settings that WisePick added are gone. Quit the ChatGPT app fully, also from the icon near the clock, and run this again. Or remove WisePick in the app, under Plugins.`); process.exit(1); }
  console.log(`Removed. Two folders are left, and you can delete both: ${path.join(HOME, 'wisepick-data')} (your activity log and progress) and ${APP} (this uninstaller).`);
} else { console.error('Use: preview, install, check or uninstall'); process.exit(1); }
