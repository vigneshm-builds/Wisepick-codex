// Three well-known tools by other people that save tokens. WisePick shows their own install commands and never runs them:
// each one adds a hook or a program, so the person decides, step by step, with Codex or by hand.
// Every command here was run in a separate test folder (December 2026), except winget: RTK's own download was used instead.
// RTK and Caveman are fixed to the tested version. Ponytail's own list always points to its newest files, so a version there would promise too much.
import fs from 'node:fs';
import path from 'node:path';
import { CODEX_HOME, findCodex } from './core.mjs';
import { hasPlugin } from './skills.mjs';

// Without a terminal version of Codex, "codex" is not a known command, but the app brings its own copy.
export function codexCommand(PATH = process.env.PATH || '', exe = findCodex) {
  if (PATH.split(path.delimiter).some(d => d && ['codex.exe', 'codex.cmd'].some(n => fs.existsSync(path.join(d, n))))) return 'codex';
  const f = exe(); return f ? `& "${f}"` : 'codex';
}
const hooked = word => { try { return new RegExp(word, 'i').test(fs.readFileSync(path.join(CODEX_HOME, 'hooks.json'), 'utf8')); } catch { return false; } }; // no hooks yet
const FIND = "$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"; // a new program is otherwise only found after a restart; on the same line, because Codex runs each command in a fresh shell

const LIST = [
  { id: 'rtk', name: 'RTK', title: 'RTK: shorter command output', repo: 'rtk-ai/rtk', by: 'RTK (Apache licence, 91k stars on GitHub)',
    what: 'Long output from commands such as git status is cut to what matters before Codex reads it.',
    when: 'Codex runs many commands or tests in your project.',
    changes: 'It installs a small program, adds a hook, and adds a line to your AGENTS.md file for Codex.',
    note: 'If nothing gets shorter, Windows may be blocking the program for Codex. The RTK install guide shows the fix under "Access is denied".',
    needs: '', steps: () => ['winget install --id rtk-ai.rtk --exact --version 1.4.0 --source winget', `${FIND}; rtk init -g --codex`],
    undo: () => ['rtk init -g --codex --uninstall', 'winget uninstall --id rtk-ai.rtk --exact'], on: () => hooked('rtk(\\.exe)?\\W+hook') },
  { id: 'ponytail', name: 'Ponytail', title: 'Ponytail: less code to write', repo: 'DietrichGebert/ponytail', by: 'Dietrich Gebert (MIT licence, 220k stars on GitHub)',
    what: 'Codex looks for the smallest change that does the job, in every chat.',
    when: 'Codex often builds more than you asked for.',
    changes: 'It adds a plugin with seven skills and three hooks. You always get its newest version.',
    note: 'The skill "Write only the code you need" is its small version without hooks. You need only one of the two.',
    needs: 'Git and Node.js', steps: c => [`${c} plugin marketplace add DietrichGebert/ponytail`, `${c} plugin add ponytail@ponytail`],
    undo: c => [`${c} plugin remove ponytail@ponytail`, `${c} plugin marketplace remove ponytail`], on: () => hasPlugin('ponytail') },
  { id: 'caveman', name: 'Caveman', title: 'Caveman: very short answers', repo: 'JuliusBrussee/caveman', by: 'Julius Brussee (Apache licence, 129k stars on GitHub)',
    what: 'Codex answers in as few words as possible, in every chat.',
    when: 'You already know the subject and want only the facts.',
    changes: 'It adds 22 skills and a hook.',
    note: 'Not the best start for a beginner. Explanations and WisePick lessons get very short too, and Snyk, a safety checker, rates four of its skills as high or critical risk. The skill "Get very short answers" is one small, checked part of it, and enough for most people. The undo commands also remove Caveman from other coding tools, such as Claude Code.',
    needs: 'Git and Node.js', steps: () => ['npx.cmd -y github:JuliusBrussee/caveman#v5.1.0 -- --only codex'],
    undo: () => ['npx.cmd -y github:JuliusBrussee/caveman#v5.1.0 -- --uninstall', 'npx.cmd -y skills remove JuliusBrussee/caveman -g --yes'], on: () => hooked('caveman') },
];
// Says everything by itself, so it also works while WisePick's own hook is off.
export const message = (t, steps) => `Help me install ${t.name} for Codex on Windows. It comes from https://github.com/${t.repo}. First tell me in two simple sentences what it changes.${t.needs ? ` Then check that ${t.needs} are installed, and tell me if one is missing.` : ''} Then run only these PowerShell commands, one at a time, and ask me before each one:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\nIf one fails, stop and explain it. Do not try another way without asking me. At the end, tell me to close and open the ChatGPT app, and to read and trust the new hook under Settings > Hooks.`;
export const tools = () => { const c = codexCommand(); return LIST.map(({ steps, undo, on, ...t }) => ({ ...t, link: `https://github.com/${t.repo}`, state: on() ? 'yours' : null, steps: steps(c), undo: undo(c), message: message(t, steps(c)) })); };
