// For the person who looks after WisePick.
//   node tools/skills.mjs check      which skills changed on GitHub since they were reviewed (changes nothing)
//   node tools/skills.mjs credits    writes CREDITS.md from the skill list
// It reads public pages without a login. GitHub allows 60 such requests an hour, and one check uses about 30.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { link } from '../plugins/wisepick/server/skills.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), DIR = path.join(ROOT, 'plugins', 'wisepick', 'server');
const json = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const LIST = json('skills.json'), FILES = json('skill-files.json'), all = [...LIST.skills, ...LIST.parts];
const GOALS = { plan: 'Plan', matt: "Matt Pocock's way, step by step", build: 'Build', design: 'Design', debug: 'Debug and test', secure: 'Review and security', ship: 'Save and publish', video: 'Video', write: 'Research and write', learn: 'Learn and extras' };

if (process.argv[2] === 'credits') {
  const out = ['# Credits', '', `WisePick holds none of these skills. It knows where each one lives, and downloads it after you say yes. The skills are their makers' work, under their own licences. Thank you to everyone here.`, '', 'Star counts are from December 2026. Each link opens the exact version that was reviewed.', ''];
  for (const [g, name] of Object.entries(GOALS)) { const of = LIST.skills.filter(s => s.goal === g); if (of.length) out.push(`## ${name}`, '', '| Skill | Made by |', '|---|---|', ...of.map(s => `| [${s.title}](${link(s)}) | ${s.by} |`), ''); }
  out.push('## Code', '', 'The list of what a project already has (`plugins/wisepick/server/map.mjs`) uses the idea and some patterns of "Lean" in [TokenWise](https://github.com/HKUDS/TokenWise). Its licence:', '', '```', fs.readFileSync(path.join(ROOT, 'tools', 'tokenwise-license.txt'), 'utf8').trim(), '```', '');
  fs.writeFileSync(path.join(ROOT, 'CREDITS.md'), out.join('\n')); console.log(`CREDITS.md: ${LIST.skills.length} skills`);
} else if (process.argv[2] === 'check') {
  const trees = new Map(), get = async url => { const r = await fetch(url, { headers: { 'user-agent': 'wisepick-tools' }, signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`GitHub answered ${r.status}`); return r; };
  const tree = repo => { if (!trees.has(repo)) trees.set(repo, get(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`).then(r => r.json())); return trees.get(repo); };
  const rows = await Promise.all(all.map(async s => {
    try {
      if (s.zip) { const b = Buffer.from(await (await get(s.zip.url)).arrayBuffer()); return [s.id, crypto.createHash('sha256').update(b).digest('hex') === s.zip.sha256 ? 'same' : 'CHANGED (package)']; }
      const t = await tree(s.repo || LIST.repo), at = `${s.base}/`, now = new Map(t.tree.filter(x => x.type === 'blob' && x.path.startsWith(at)).map(x => [x.path.slice(at.length), x.sha]));
      if (!now.size) return [s.id, t.truncated ? 'could not check: the repository is too big' : 'MOVED OR REMOVED'];
      const ours = new Map(FILES[s.id]), changed = [...ours].filter(([n, h]) => now.has(n) && now.get(n) !== h).length, gone = [...ours.keys()].filter(n => !now.has(n)).length;
      return [s.id, changed || gone ? `CHANGED: ${changed} of ${ours.size} files changed, ${gone} gone` : 'same'];
    } catch (e) { return [s.id, `could not check: ${e.message}`]; }
  }));
  const same = rows.filter(r => r[1] === 'same').length;
  for (const [id, what] of rows) if (what !== 'same') console.log(`${id.padEnd(44)} ${what}`);
  console.log(`\n${same} of ${rows.length} are still what was reviewed. People keep the reviewed version until skills.json and skill-files.json are changed, so read a changed skill before updating it.`);
} else console.log('Use: node tools/skills.mjs check | credits');
