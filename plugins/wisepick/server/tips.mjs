// Tips that appear by themselves: at most three per chat, only about what is happening right now, and never
// about something the person has opened in Explore, been told, or already uses. All of it is checked here, for free.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const EXPLORE = JSON.parse(fs.readFileSync(path.join(HERE, 'cards.json'), 'utf8'));
const card = id => EXPLORE.cards.find(c => c.id === id);

const SECRET = /\b(sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|xox[abprs]-[\w-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY|\b(my |the )?(password|passcode|api[ _-]?key|secret key|token)\s*(is|to|=|:)\s*["']?(?=\S*\d)(?=\S*[a-z])[^\s"'<>{}()]{8,}(?=["'\s]|$)/i;
export const secret = prompt => SECRET.test(prompt);

// What each sign looks like in a message. Only clear signs: a tip about the wrong thing is worse than none.
const SIGNS = [
  ['git', /^(please |can you |could you )?(undo|revert|roll ?back|go back to)\b|\b(it|this|that|everything|the (app|site|page)) (was working|worked) (before|yesterday|earlier)\b|\byou broke\b/],
  ['small', /\b(why did you|i (didn'?t|did not|never) (ask|tell|want) (for |you to )?)\b.{0,30}\b(change|remove|delete|touch|rewrite|that|this)\b|\byou (also )?changed (too much|other|everything|more than)\b/, 'chat'],
  ['tests', /\b(came|comes|coming|is) back again\b|\b(broke|broken|breaks|stopped working|fails|failing) again\b|\bkeeps? (breaking|coming back|failing)\b|\bsame (bug|error|problem) (again|is back|came back)\b/],
  ['proof', /\bstill (not (working|fixed)|broken|fails|failing|the same|(shows?|gives?|get|getting|have|has|see) (me )?the same|(doesn'?t|does not|isn'?t|is not) (work|working|fixed))\b|\byou said (it|this|that) (was|is|works)\b/, 'chat'],
  ['agents', /\b(from now on|every time you|remember (that|to)|how many times)\b|\bread\b.{0,120}\.md\b.{0,60}\b(before|first)\b|^(please )?(always|never) (use|run|write|add|ask|test|put)\b/],
  ['schedule', /^(please |can you |could you )?(check|run|send|remind|tell|look|list|summari[sz]e|update)\b.{0,120}\bevery (day|morning|evening|night|week|hour|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/],
  ['plugins', /^(please |can you |could you )?(read|find|look|check|search|summari[sz]e|get|open|reply|draft|copy)\b.{0,80}\b(gmail|google (drive|docs|sheets)|slack)\b|\b(drive|docs)\.google\.com\//],
  ['images', /\b(button|text|image|menu|page|layout|header|footer|card|box|icon)s?\b.{0,40}\b(looks? (\w+ )?(wrong|weird|broken|off|bad|ugly|old|messy)\b|overlap\w*|not (centered|aligned)|misaligned|cut off)\b/],
  ['browser', /\b(web ?site|web ?page|page|site|front ?end|form|button)\b.{0,40}\b(not|isn'?t|doesn'?t|does not|won'?t) (work|load|open|show|respond)|\bcheck (if|whether|that)\b.{0,50}\b(site|page|front ?end|interface|form|button)\b.{0,30}\bworks?\b/],
  ['review', /\b(are you sure|is (this|it|that) (right|correct|really done)|did you (miss|forget|break)|double.?check)\b/],
];
// Doing it already is the best proof that somebody knows it.
const USED = { agents: /agents\.md/, git: /\bgit\b|\bcommit\b/, plugins: /\bplugins?\b/, images: /\b(screenshot|picture|image attached|attached)\b/, schedule: /\bscheduled?\b/, plan: /\bplan\b/, review: /\/review|\breview\b/, compact: /\/compact/, browser: /\b(browser|playwright)\b/, side: /\/side|side chat/, tests: /\b(add|write|run|unit) (a |the |some |all )?(\w+ )?tests?\b|\bnpm test\b|\bpytest\b/, secrets: /\.env\b/ };

// The git project a folder belongs to, or ''. Never the home folder or a whole drive.
export function projectRoot(cwd) {
  if (!cwd || !path.isAbsolute(cwd) || /^[\\/]{2}(?![?])/.test(cwd)) return ''; // a network folder could be slow
  let d = path.resolve(cwd);
  while (!fs.existsSync(path.join(d, '.git'))) { const up = path.dirname(d); if (up === d) return ''; d = up; }
  return d === path.dirname(d) || d.toLowerCase() === path.resolve(os.homedir()).toLowerCase() ? '' : d;
}
// How many files hold work that git has not saved. Looks only inside a real project: not at the home folder or a whole drive.
export function unsaved(cwd) {
  try {
    const d = projectRoot(cwd); if (!d) return 0;
    // Started from our own folder, and without the project's fsmonitor, so that nothing in the project gets run.
    const r = spawnSync('git', ['-c', 'core.fsmonitor=false', '-C', d, 'status', '--porcelain', '--ignore-submodules'], { cwd: HERE, encoding: 'utf8', windowsHide: true, timeout: 1500, maxBuffer: 4e6, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
    return r.status === 0 ? r.stdout.split('\n').filter(Boolean).length : 0;
  } catch { return 0; }
}
const MANY = 10; // files
const PER_CHAT = 3; // tips; each one is shown once ever, so they get rarer by themselves

// Returns the tip for this message, or ''. It changes c (the coach's memory), and the caller saves it.
export function tip(c, told, { prompt, hard, first, compacted, quiet, ctx = 0, cwd = '', now }) {
  const p = prompt.toLowerCase().replace(/\s+/g, ' ').trim(), leak = secret(prompt);
  for (const [id, used] of Object.entries(USED)) if (used.test(p) && !(leak && id === 'secrets')) c.known[id] ??= now;
  const fresh = id => !c.known[id] && !c.tips[id] && !c.done.includes(id);
  const say = (id, text = card(id).tip) => { c.tips[id] = now; c.suggest = id; told.tip = (told.tip || 0) + 1; return `${text} More in WisePick > Explore: "${card(id).title}"`; };
  if (leak && !told.secret) { told.secret = 1; return say('secrets'); } // the one thing worth saying even when another tip was shown
  if (quiet || told.tip >= PER_CHAT) return '';
  const typed = p.length <= 1500 ? p : ''; // longer than that is mostly pasted text, which says nothing about the person
  const id = compacted && fresh('compact') ? 'compact' : SIGNS.find(([k, sign, chat]) => (!chat || ctx > 0) && sign.test(typed) && fresh(k))?.[0]
    || (ctx >= 40_000 && p.length <= 140 && /^(so |but |and |okay |ok )?(why|how come|what's|whats|what (is|are|does|do))\b/.test(p) && fresh('side') ? 'side' : null) || (first && hard && fresh('plan') ? 'plan' : null);
  if (id) return say(id);
  const n = fresh('git') ? unsaved(cwd) : 0;
  return n >= MANY ? say('git', `${n} files here have changes that git has not saved. Ask Codex to commit them, so you can go back if something breaks.`) : '';
}
