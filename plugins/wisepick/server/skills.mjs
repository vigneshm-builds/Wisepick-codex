// The short list of skills WisePick can add. Every file is pinned to one commit and checked against its hash,
// so what gets installed is exactly what was reviewed. The skills themselves are not in this plugin, only where to get them. Nothing is installed without the person's yes.
import fs from 'node:fs';
import path from 'node:path';
import { OLD } from './legacy.mjs';
import crypto from 'node:crypto';
import os from 'node:os';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CODEX_HOME } from './core.mjs';

const json = f => JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), f), 'utf8'));
const LIST = json('skills.json'), FILES = json('skill-files.json'); // the second holds every file's name and hash
for (const s of [...LIST.skills, ...LIST.parts]) s.files = FILES[s.id];
const ROOT = path.join(CODEX_HOME, 'skills'), OURS = '.wisepick.json';
export const find = id => LIST.skills.find(s => s.id === id);
const entry = id => find(id) || LIST.parts.find(s => s.id === id); // parts are only ever added along with a skill that uses them
export const forNeed = need => LIST.skills.find(s => s.need === need);
const blob = b => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'); // how git names a file's content

export function hasPlugin(name) { // a whole plugin that is installed and on
  try { return new RegExp(`^\\[plugins\\."${name}@[^\\]]*\\]\\s*\\n\\s*enabled\\s*=\\s*true`, 'm').test(fs.readFileSync(path.join(CODEX_HOME, 'config.toml'), 'utf8')); } catch { return false; } // no config yet
}
const ROOTS = () => [ROOT, path.join(os.homedir(), '.agents', 'skills')], ALSO = { 'react-best-practices': ['vercel-react-best-practices'], 'frontend-design': ['anthropic-frontend-design'], 'supabase-best-practices': ['supabase-postgres-best-practices'] }; // the same skill, added under its maker's name
export function pathOf(id) { // the skill's own file on this computer. A skill inside a plugin has none here: Codex finds that one by itself
  for (const r of ROOTS()) for (const n of [id, ...(ALSO[id] || [])]) { const f = path.join(r, n, 'SKILL.md'); if (fs.existsSync(f)) return f.replace(/\\/g, '/'); }
  return null;
}
export function where(id) { // 'ours' (added here), 'yours' (already on this computer) or null
  const s = entry(id); if (!s) return null;
  if ([OURS, OLD.skillMark].some(m => fs.existsSync(path.join(ROOT, id, m)))) return 'ours';
  if (pathOf(id)) return 'yours';
  return s.plugin && hasPlugin(s.plugin) ? 'yours' : null;
}
const from = s => ({ repo: s.repo || LIST.repo, commit: s.commit || LIST.commit });
export function hint(s) { // what Codex must know to use the skill on this computer; Node may exist only inside the ChatGPT app
  let node = ''; if (s.node) { const v = spawnSync('node', ['--version'], { encoding: 'utf8', windowsHide: true, timeout: 5000 }).stdout || ''; if (!(parseInt(v.slice(1), 10) >= s.node)) node = `Node ${s.node} is not on this computer's PATH. Where the skill says node, run & "${process.execPath}" in PowerShell instead.`; }
  return node;
}
const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true, timeout: 5000 }); return r.status === 0 ? `${r.stdout}${r.stderr}` : ''; };
const num = v => (/(\d+)\.(\d+)(?:\.(\d+))?/.exec(v) || []).slice(1).map(n => +(n || 0));
const TOOLS = { node: ['Node.js', 'nodejs.org', () => [run('node', ['--version'])]], python: ['Python', 'python.org', () => [run('python', ['--version']), run('py', ['-3', '--version'])]], ffmpeg: ['FFmpeg', 'ffmpeg.org', () => [run('ffmpeg', ['-version']) && '1.0']] };
export function enough(have, wanted) { // wanted: the lowest version, or one per release line ("22.23.4 24.22.1"); the last one also covers everything newer
  const v = num(have); if (!v.length) return false;
  const least = wanted.map(w => num(w.includes('.') ? w : `${w}.0`)), from = w => (v[0] - w[0] || v[1] - w[1] || v[2] - w[2]) >= 0;
  return !least.length || least.some((w, i) => from(w) && (i === least.length - 1 || v[0] === w[0]));
}
function lacks(tool) { // '' when the program is here and new enough
  const [name, ...wanted] = tool.split(' '), [title, site, get] = TOOLS[name], have = get().filter(Boolean);
  if (have.some(v => enough(v, wanted))) return '';
  return have.length ? `${title} is too old (${num(have[0]).join('.')} here, ${wanted.at(-1)} or newer needed, ${site})` : `${title} (${site})`;
}
export function setup(s) { // what Codex must do after adding a skill that needs more than its own files
  if (!s.setup) return '';
  const missing = (s.tools || []).map(lacks).filter(Boolean), node = (s.tools || []).some(t => t.startsWith('node'));
  return `This skill needs setup: ${s.setup} ${missing.length ? `Missing on this computer: ${missing.join(', ')}.` : s.tools ? 'The programs it needs were found.' : ''} Tell the person in plain words what is missing, help them one step at a time, and ask before you install each program. They sign in and type passwords or keys themselves: never ask for one in this chat.${node ? ' If PowerShell says that running scripts is disabled, use npx.cmd and npm.cmd instead of npx and npm; do not change the Windows setting.' : ''} If they would rather not set it up, carry on without the skill.`;
}
const extra = s => (s.with || []).filter(id => !where(id)); // skills it calls that are not here yet
export const count = s => (s.count || s.files.length) + extra(s).reduce((n, id) => n + entry(id).files.length, 0);
export const brings = s => extra(s).map(id => `"${find(id)?.title || id}"`).join(', '); // also the small parts that have no entry of their own
// For "what skills do I need?": one skill for each kind of job, those already here, and those whose own words are in the message. The whole list would cost more than it helps.
const HAVE = /\bskills? (do|did) (i|we) (already |now |currently )?have\b|\bskills? (that )?(i|we) (already |now |currently )?have\b|\bskills? (are |is )?(already |now |currently )?installed\b/i, DULL = new Set('about which what skill skills need this that have with your project help from when more them they want should would could best good here does'.split(' '));
export function shortlist(prompt = '') {
  const words = [...new Set(prompt.toLowerCase().match(/[a-z]{4,}/g) || [])].filter(w => !DULL.has(w)), fits = s => words.filter(w => `${s.id} ${s.title} ${s.what} ${s.when}`.toLowerCase().includes(w)).length;
  const best = LIST.skills.map(s => [s, fits(s)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s]) => s);
  return LIST.skills.filter(s => s.need || s.id === 'ask-matt' || where(s.id) || best.includes(s));
}
export function advice(prompt = '') {
  if (HAVE.test(prompt)) return 'WisePick: the person asks which skills they have. Answer from your own list of skills in this chat: the name of each and a few words on when it helps. If it is long, group it. They can see and add more in the WisePick panel, under Skills. Recommend none unless they ask.';
  return `WisePick: the person asks which skills would help. These are the ones to choose from (* = already installed, ! = uses a lot of their limit):\n${shortlist(prompt).map(s => `${s.id}${where(s.id) ? '*' : ''}${s.usage === 'high' ? '!' : ''}: ${s.when}`).join('\n')}\nLook at what this project is and what the person is doing, then name at most three that fit, each with one plain sentence on why. If you name one with !, say that it uses a lot of their limit, and name a lighter one if that would do. To start an installed one, they type $ in the message box and pick its name. For one that is not installed, give them this sentence to send: Add the WisePick skill <id>. Do not call offer_skill before they have asked for that skill. If none fits, say so. All ${LIST.skills.length} are in the WisePick panel, under Skills. Install nothing by yourself.`;
}
export const link = s => s.page || `https://github.com/${from(s).repo}/tree/${from(s).commit}/${s.base}`;
// What a skill costs to use, rated by reading it: helpers and repeated rounds cost the most, the length of the skill itself very little.
export const usage = s => s.usage === 'high' ? `Uses a lot of your limit: ${s.uses}` : s.usage === 'medium' ? `Uses more of your limit than a normal request: ${s.uses}` : '';
export const catalog = () => LIST.skills.map(s => ({ id: s.id, title: s.title, what: s.what, when: s.when, by: s.by, goal: s.goal, setup: s.setup || '', usage: s.usage, uses: usage(s), auto: !!s.need, link: link(s), files: count(s), brings: where(s.id) ? '' : brings(s), state: where(s.id), start: s.start || '', command: `$skill-installer install ${link(s)}` }));

async function download(get, url, what, tries = 4) { // GitHub answers 429 when asked too quickly: wait and try again
  let r; for (let i = 0; i < tries; i++) { r = await get(url, { signal: AbortSignal.timeout(30_000) }); if (r.status !== 429 && r.status < 500) break; if (i < tries - 1) await new Promise(ok => setTimeout(ok, 1000 * 2 ** i)); }
  if (!r.ok) throw new Error(`GitHub did not return ${what} (${r.status}).`);
  return Buffer.from(await r.arrayBuffer());
}
export function unzip(b, root) { // reads the zip's own index; refuses any name that would land outside the skill's folder
  const out = []; let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('The package is not a zip file.');
  for (let i = 0, p = b.readUInt32LE(e + 16); i < b.readUInt16LE(e + 10); i++) {
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), full = b.readUInt32LE(p + 24), n = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + n);
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    if (name.endsWith('/')) continue;
    const short = name.slice(root.length);
    if (!name.startsWith(root) || /[\\:]/.test(short) || short.split('/').some(x => !x || x === '.' || x === '..')) throw new Error('The package has a file in an unexpected place.');
    const s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), raw = b.subarray(s, s + size), data = how === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: 20_000_000 }) : how === 0 ? raw : null;
    if (!data || data.length !== full) throw new Error(`${short} could not be unpacked.`);
    out.push([short, data]);
  }
  return out;
}

export async function install(id, get = fetch) {
  const s = find(id); if (!s) throw new Error('That skill is not on the checked list.');
  const added = [];
  try {
    for (const p of s.with || []) if (!where(p)) { await add(entry(p), get); added.push(p); }
    return await add(s, get);
  } catch (e) { for (const p of added) drop(p); throw e; }
}
async function add(s, get) {
  const id = s.id;
  const dir = path.join(ROOT, id);
  if (where(id)) return dir;
  if (fs.existsSync(dir)) throw new Error(`There is already a folder at ${dir}, so nothing was changed.`);
  let files = [];
  if (s.zip) {
    const b = await download(get, s.zip.url, 'the package');
    if (crypto.createHash('sha256').update(b).digest('hex') !== s.zip.sha256) throw new Error('The package is not the file that was checked, so nothing was installed.');
    files = unzip(b, s.zip.root);
  } else for (let i = 0; i < s.files.length; i += 8) files.push(...await Promise.all(s.files.slice(i, i + 8).map(async ([name, hash]) => { // eight at a time
    const at = `${from(s).commit}/${s.base}/${name}`, git = `https://raw.githubusercontent.com/${from(s).repo}/${at}`, copy = `https://cdn.jsdelivr.net/gh/${from(s).repo}@${at}`; // GitHub blocks people who ask for many files, so big skills use its public copy first
    const [one, two] = s.files.length > 12 ? [copy, git] : [git, copy], b = await download(get, one, name, 2).catch(() => download(get, two, name));
    if (blob(b) !== hash) throw new Error(`${name} is not the file that was checked, so nothing was installed.`);
    return [name, b];
  })));
  const tmp = path.join(ROOT, `.tmp-${id}-${process.pid}`); // written aside first, so a failure never leaves half a skill
  try {
    for (const [name, b] of files) { const f = path.join(tmp, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); }
    for (const [name] of files) { // guides inside a skill stay out of every chat's skill list; the skill opens them itself
      const f = path.join(tmp, path.dirname(name), 'agents', 'openai.yaml');
      if (/.\/SKILL\.md$/.test(name) && !fs.existsSync(f)) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'policy:\n  allow_implicit_invocation: false\n'); }
    }
    fs.writeFileSync(path.join(tmp, OURS), JSON.stringify({ id, from: link(s), at: new Date().toISOString() }));
    fs.renameSync(tmp, dir);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return dir;
}
// A few light skills that help from the first day, offered once and added with one yes. Only those that are missing: never a second skill for a job somebody already has one for.
export const starters = () => LIST.starter.filter(s => !where(s.id) && !s.unless?.some(where)).map(s => ({ id: s.id, title: find(s.id).title, short: s.short, by: find(s.id).by }));
export async function installStarters(ids, get = fetch) { // only what the person saw and said yes to; one that fails does not stop the others
  const added = [], failed = [];
  for (const s of starters().filter(x => ids.includes(x.id))) try { await install(s.id, get); added.push(`"${s.title}"`); } catch (e) { failed.push({ title: `"${s.title}"`, why: e.message }); }
  return { added, failed };
}
export function remove(id) {
  if (!find(id) || where(id) !== 'ours') throw new Error('WisePick did not add that skill, so it was left alone.');
  drop(id);
  for (const p of find(id).with || []) if (!find(p) && where(p) === 'ours' && !LIST.skills.some(s => s.with?.includes(p) && where(s.id))) drop(p);
}
const drop = id => fs.rmSync(path.join(ROOT, id), { recursive: true, force: true });
