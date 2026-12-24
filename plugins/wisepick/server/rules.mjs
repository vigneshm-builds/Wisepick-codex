// The working rules: short habits Codex follows in every project. They are written on their cards, so the panel and Codex always see the same words.
// They live in the general AGENTS.md. Codex reads a project's own AGENTS.md after it, so the project wins.
import fs from 'node:fs';
import path from 'node:path';
import { CODEX_HOME } from './core.mjs';
import { EXPLORE } from './tips.mjs';

const FILE = path.join(CODEX_HOME, 'AGENTS.md'), OVERRIDE = path.join(CODEX_HOME, 'AGENTS.override.md');
const BEGIN = '<!-- wisepick-rules:begin -->', END = '<!-- wisepick-rules:end -->';
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
export const RULES = `## Working rules\nWhat the person asks for, and a project's own AGENTS.md, come before these.\n${EXPLORE.cards.filter(c => c.rule).map(c => `- ${c.rule}`).join('\n')}`;
export function withoutRules(t) {
  const i = t.indexOf(BEGIN), j = t.indexOf(END, i);
  if (i < 0 || j < 0) return t;
  const a = t.slice(0, i).trimEnd(), b = t.slice(j + END.length).trimStart();
  return a && b ? `${a}\n\n${b}` : a ? `${a}\n` : b;
}
export const withRules = t => { const rest = withoutRules(t).trimEnd(); return `${rest ? `${rest}\n\n` : ''}${BEGIN}\n${RULES}\n${END}\n`; };
// 'hidden': the person has an AGENTS.override.md, and Codex then skips the general AGENTS.md.
export const rulesState = () => (!read(FILE).includes(BEGIN) ? 'off' : read(OVERRIDE).trim() ? 'hidden' : 'on');
export function setRules(on) {
  const was = read(FILE), next = on ? withRules(was) : withoutRules(was);
  if (next === was) return;
  fs.mkdirSync(CODEX_HOME, { recursive: true });
  if (was) fs.writeFileSync(`${FILE}.bak-wisepick-rules`, was); // one backup, however often the switch is used
  fs.writeFileSync(FILE, next);
}
