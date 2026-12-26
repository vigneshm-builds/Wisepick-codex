// The working rules: short habits Codex follows in every project. They are written on their cards, so the panel and Codex always see the same words.
// They live in the general AGENTS.md. Codex reads a project's own AGENTS.md after it, so the project wins.
// The lines about handing work to helpers are a block of their own, so that switching the helpers off takes them away.
import fs from 'node:fs';
import path from 'node:path';
import { CODEX_HOME } from './core.mjs';
import { EXPLORE } from './tips.mjs';

const FILE = path.join(CODEX_HOME, 'AGENTS.md'), OVERRIDE = path.join(CODEX_HOME, 'AGENTS.override.md');
const BEGIN = '<!-- wisepick-rules:begin -->', END = '<!-- wisepick-rules:end -->', H_BEGIN = '<!-- wisepick-helpers:begin -->', H_END = '<!-- wisepick-helpers:end -->';
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
export const RULES = `## Working rules\nWhat the person asks for, and a project's own AGENTS.md, come before these.\n${EXPLORE.cards.filter(c => c.rule).map(c => `- ${c.rule}`).join('\n')}`;
export const HELPERS = fs.readFileSync(new URL('./helpers.md', import.meta.url), 'utf8').trim();
function without(t, begin, end) {
  const i = t.indexOf(begin), j = t.indexOf(end, i);
  if (i < 0 || j < 0) return t;
  const a = t.slice(0, i).trimEnd(), b = t.slice(j + end.length).trimStart();
  return a && b ? `${a}\n\n${b}` : a ? `${a}\n` : b;
}
const withBlock = (t, begin, end, body) => { const rest = without(t, begin, end).trimEnd(); return `${rest ? `${rest}\n\n` : ''}${begin}\n${body}\n${end}\n`; };
export const withoutRules = t => without(t, BEGIN, END), withoutHelpers = t => without(t, H_BEGIN, H_END);
export const withRules = t => withBlock(t, BEGIN, END, RULES);
// 'hidden': the person has an AGENTS.override.md, and Codex then skips the general AGENTS.md.
export const rulesState = () => (!read(FILE).includes(BEGIN) ? 'off' : read(OVERRIDE).trim() ? 'hidden' : 'on');
export const helpersOn = () => read(FILE).includes(H_BEGIN);
export const setRules = on => change(on ? withRules : withoutRules);
export const setHelpers = on => change(on ? t => withBlock(t, H_BEGIN, H_END, HELPERS) : withoutHelpers);
function change(edit) {
  const was = read(FILE), next = edit(was);
  if (next === was) return;
  fs.mkdirSync(CODEX_HOME, { recursive: true });
  if (was) fs.writeFileSync(`${FILE}.bak-wisepick-rules`, was); // one backup, however often the switch is used
  fs.writeFileSync(FILE, next);
}
