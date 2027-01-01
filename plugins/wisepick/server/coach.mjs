// The teaching side: which model suits a job, what to say about it, and when to stay quiet.
import fs from 'node:fs';
import path from 'node:path';
import { DATA } from './core.mjs';
import { nameOf } from './chat.mjs';
import { find, forNeed, hint, starters, where } from './skills.mjs';
import { byItself, order, pick, told as toldSkill } from './use.mjs';
const heavy = s => s.usage === 'high' ? ' It uses a lot of your limit.' : '';
import { EXPLORE, projectRoot, tip } from './tips.mjs';
import { hasDesign, isSetUp } from './scenes.mjs';
import { STYLE, lesson, wantsForm } from './lesson.mjs';
import { explained, remember } from './concepts.mjs';

const FILE = path.join(DATA, 'coach.json'), DAY = 86_400_000;
export const EFFORT = { minimal: 'Minimal', low: 'Light', medium: 'Medium', high: 'High', xhigh: 'Extra High', max: 'Max', ultra: 'Ultra' };
const blank = () => ({ habits: [], lessons: [], done: [], practice: null, asked: {}, told: {}, tips: {}, known: {}, concepts: [], suggest: null });
// Up to 2.4.0 a list of model choices was kept, with the start of each message. Nobody needs it any more, so it goes away with the next save.
export function coach() { try { const { picks, streak, ...c } = JSON.parse(fs.readFileSync(FILE, 'utf8')); return { ...blank(), ...c }; } catch { return blank(); } }
export function save(c) {
  fs.mkdirSync(DATA, { recursive: true });
  const tmp = `${FILE}.${process.pid}`; fs.writeFileSync(tmp, JSON.stringify(c)); fs.renameSync(tmp, FILE);
}

// Every job starts on Sol, also a hard one: it calls Astra when it gets stuck. Starting a hard job on Astra is fine too. Luna is fine for one small, clear step.
export const bestFor = (j, me) => ((j.work === 'hard' || (j.need === 'security' && j.work !== 'basic')) && me === 'Astra' ? 'Astra' : 'Sol');
const ANY = ['learn', 'video', 'slides', 'diagram', 'research', 'write', 'skills']; // jobs where a skill helps even when the work is easy
export function verdict(j, model) {
  const me = nameOf(model), best = bestFor(j, me);
  if (me === 'Terra') return j.work === 'hard' ? 'under' : 'right'; // OpenAI calls it fast and efficient; it costs half of Sol
  if (!['Astra', 'Sol', 'Luna'].includes(me)) return null;
  if (me === best || (me === 'Luna' && j.work === 'basic' && j.steps === 'one')) return 'right';
  return me === 'Astra' ? 'over' : 'under';
}
export const sentence = t => { const s = String(t || '').trim().replace(/[.!]+$/, ''); return s ? s[0].toUpperCase() + s.slice(1) + '.' : ''; };

// Said every time a job goes to another model, so it is never a surprise.
export const switched = (sw, me, why) => `${sw.lead ? 'This is a big job. Astra leads it, and Sol can help with routine parts.' : sw.self ? 'This one looks hard. Sol tries first, and calls Astra only if it gets stuck.' : sw.part ? `Switching: this one is hard, so Astra at High effort does the thinking and ${me} the rest.` : `Switching: Sol at ${sw.effort} effort does this job${me === 'Astra' ? ', because Astra costs 4 times as much for the same amount of text' : ''}.`} ${sentence(why)}`.trim();

// Returns { lines, context } for one prompt. At most two lines. A model that suits the job needs no words.
export function teach(j, { model, effort, sw = null, first, ctx, chat, prompt, now = Date.now(), tips = false, compacted = false, cwd = '', chosen = false, useSkills = false }) {
  const c = coach(), lines = [], me = nameOf(model), why = sentence(j.why), told = c.told[chat] ??= { at: now };
  let context = '';
  if (first && !sw && !chosen) { // "use Astra" is a decision, so it gets no advice. Later prompts sit in a chat whose model is already chosen, so only the first one is about the choice
    const v = verdict(j, model), best = bestFor(j, me);
    if (v === 'over') { // the reasons once a week, then only the point
      lines.push(now < (c.asked.over || 0) ? `Sol can do this. For the same amount of text, it costs a quarter of Astra's price. ${why}` : `Sol can handle this. ${why} Astra costs 4 times as much for the same amount of text, so start on Sol next time. When Sol gets stuck on a hard job, it calls Astra by itself.`);
      if (!(now < (c.asked.over || 0))) c.asked.over = now + 7 * DAY;
    }
    if (v === 'under') lines.push(`${best} suits this better. ${why} Pick ${best} when you start your next task like this.`);
  }
  if (sw) lines.push(switched(sw, me, j.why) + (first && sw.lead ? ' To use less of your limit, start jobs like this on Sol.' : first && !sw.part && !sw.self ? ` For a new chat like this, pick ${sw.to} under the message box.` : ''));
  const rank = { minimal: 0, low: 1, medium: 2, high: 3, xhigh: 4, max: 5, ultra: 6 }, has = rank[effort], want = rank[j.effort];
  if (has !== undefined && !told.effort && (!sw || sw.self || sw.lead)) { // a helper brings its own effort
    if (j.work === 'hard' && has < 3) { lines.push(`${sw ? '' : 'This one is hard, so '}High effort may help. Yours is ${EFFORT[effort]}. Click the model name under the message box and move the slider.`); told.effort = 1; }
  }
  if (ctx >= 80_000 && !told.big) { lines.push(`This chat holds about ${Math.round(ctx / 1000)}k tokens and re-sends them at every step. Start a new chat for your next task.`); told.big = 1; }
  let offer = 0;
  const own = j.need === 'ui' && !j.scene && hasDesign(projectRoot(cwd)); // a project with its own design rules does not need a design skill for one more page
  const s = own || starterDue(c) ? null : j.scene ? find(j.scene) : j.steps === 'many' && (j.work !== 'basic' || ANY.includes(j.need)) && j.need ? (j.need === 'ui' && !j.big && UI.map(find).find(x => where(x.id))) || forNeed(j.need) : null; // somebody who has a design skill needs no second one, except for a big page
  if (s && where(s.id) && !(useSkills && byItself(s.id)) && !prompt.includes(`$${s.id}`) && !(now < (c.asked[`use:${s.id}`] || 0))) { // installed skills are easy to forget, so name the one that fits
    c.asked[`use:${s.id}`] = now + DAY;
    lines.push(`You have a skill for jobs like this: "${s.title}". To use it, type $ in the message box and pick ${s.id}.${heavy(s)}${s.eachRepo && !isSetUp(projectRoot(cwd)) ? ' First time in this project? Run $setup-matt-pocock-skills once before it.' : ''}`);
  }
  if (s && !where(s.id) && !(now < (c.asked[s.id] || 0))) {
    // Codex must not offer it unasked: with "Approve for me", its reviewer stops that and the person never sees the question. So the person asks. This line can show up after the job, hence "jobs like this".
    c.asked[s.id] = now + 7 * DAY; offer = 1; // a "no" makes it longer
    lines.push(`There is a skill for jobs like this: "${s.title}".${heavy(s)} To add it, send: Add the WisePick skill ${s.id}`);
  } else if (s?.node && where(s.id) && !(useSkills && byItself(s.id))) { const h = hint(s); if (h) context = `WisePick: if you use the ${s.id} skill: ${h}`; }
  if (tips) { const t = tip(c, told, { prompt, hard: j.work === 'hard', first, compacted, quiet: lines.length > 0 || !!context, ctx, cwd, now }); if (t) lines.unshift(t); }
  for (const k of Object.keys(c.told)) if (now - c.told[k].at > 14 * DAY) delete c.told[k];
  save(c);
  return { lines: offer && lines.length > 2 ? [...lines.slice(0, 2), lines.at(-1)] : lines.slice(0, 2), context };
}
// The starter skills: one line in the chat, once, and a card in the panel until the person answers. '' = not told yet, 'shown', 'no', 'done'.
const UI = ['design-taste-frontend', 'impeccable', 'ui-ux-pro-max', 'frontend-design'], starterDue = c => !c.starter && starters().length > 0;
export const designSkill = () => UI.some(where);
export function starterLine() {
  const c = coach(); if (!starterDue(c)) return '';
  save({ ...c, starter: 'shown' }); const n = starters().length;
  return `${n === 1 ? 'One small free skill helps' : `${n} small free skills help`} from the first day. See ${n === 1 ? 'it' : 'them'} in the WisePick panel, or send: Add the WisePick starter skills`;
}
export const starterCard = c => (['no', 'done'].includes(c.starter) ? [] : starters());
export function starterAnswer(starter) { save({ ...coach(), starter }); }
// True once: on the first message after installing.
export function welcome() { const c = coach(); if (c.hello) return false; save({ ...c, hello: 1 }); return true; }
// For messages too short to judge: only the tip.
export function hintOnly({ chat, prompt, compacted = false, ctx = 0, cwd = '', now = Date.now() }) {
  const c = coach(), told = c.told[chat] ??= { at: now }, line = tip(c, told, { prompt, hard: false, first: false, compacted, quiet: false, ctx, cwd, now });
  save(c); return line;
}
// What Codex adds to the end of its answer, or ''.
export function teachAfter(o) {
  const c = coach(); try { if (o.file) c.concepts = remember(c.concepts, explained(o.file)); } catch { /* then an idea may come twice */ }
  const text = lesson(c, o); save(c); return text;
}
// Added once per chat, and again after the chat was shortened, because the text may be gone then.
export function styleFor({ prompt, chat, compacted, now = Date.now() }) {
  if (wantsForm(prompt)) return '';
  const c = coach(), told = c.told[chat] ??= { at: now }; if (told.style && !compacted) return '';
  told.style = 1; save(c); return STYLE;
}
// The one skill for this job, once per chat, and again after the chat was shortened. Both texts go out together or not at all.
export function skillFor({ prompt, chat, j, full, cwd, compacted, helper, now = Date.now() }) {
  const s = pick({ prompt, j, full, cwd }); if (!s) return null;
  const c = coach(), t = c.told[chat] ??= { at: now }; if (compacted) t.used = {};
  if (t.used?.[s.id]) return null;
  t.used = { ...t.used, [s.id]: 1 }; save(c); return { id: s.id, order: order(s, helper), line: toldSkill(s) };
}
// A big chat will be summed up soon after an answer. What the last answer says plainly is easier to keep. Once, and again after the chat was shortened.
export function wrapUp({ chat, compacted, now = Date.now() }) {
  const c = coach(), t = c.told[chat] ??= { at: now }; if (compacted) { if (t.wrap) { delete t.wrap; save(c); } return ''; }
  if (t.wrap) return ''; t.wrap = 1; save(c); return 'WisePick: this chat is long, and Codex may shorten it to a summary after an answer. Do the job as usual. Then end this one answer, and no later one, with "Where we are", at most four short lines: what is done, what was decided, what is next, and any rule the person gave that still counts.';
}
export function declined(id, now = Date.now()) { const c = coach(); c.asked[id] = now + 14 * DAY; save(c); }
export function learned({ lesson, practice }) {
  const c = coach();
  if (typeof lesson === 'string' && /^[a-z-]{2,20}$/.test(lesson) && EXPLORE.cards.some(x => x.id === lesson)) { if (!c.done.includes(lesson)) c.done.push(lesson); if (c.suggest === lesson) c.suggest = null; }
  if (practice && Number.isInteger(practice.right) && Number.isInteger(practice.of) && practice.of > 0 && practice.of <= 20 && practice.right >= 0 && practice.right <= practice.of) c.practice = { right: practice.right, of: practice.of, best: Math.max(practice.right, c.practice?.best || 0) };
  save(c);
}
