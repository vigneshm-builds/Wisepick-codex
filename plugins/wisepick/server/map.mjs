// A short list of what the project already has, given to Codex with the first message of a chat, so it reuses code instead of writing it again.
// The idea, and the patterns that find names, come from TokenWise's "Lean" (github.com/HKUDS/TokenWise, MIT; the notice is in CREDITS.md).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { HERE, projectRoot } from './tips.mjs';

const HEAD = 'Already in this project (reuse it; search for a name when you need the details):';
const MAX_CHARS = 1500, MAX_FILES = 1500, MAX_READ = 64 * 1024, MAX_MS = 600, SMALL = 8; // a project under 8 code files is quicker to just read
const SOURCE = /\.(py|jsx?|mjs|cjs|tsx?|go|rs|rb|java|kt|php|swift|cs|dart)$/;
const SKIP = /(^|\/)(node_modules|dist|build|out|vendor|venv|\.[^/]+|__pycache__|coverage|target|migrations|versions|fixtures|tests?|__tests__|spec|examples?|docs?|scripts?|benchmarks?)\/|(^|\/)(test_[^/]*|conftest\.py|setup\.py|[^/]*([._]test|\.spec|\.gen|\.generated|\.min|\.d|\.config|\.g|\.freezed)\.[a-z]+)$/;
const MADE = /(@generated|auto-?generated|do not edit|code generated)/i;
const SHARED = /(^|\/)(utils?|helpers?|lib|common|shared|services?|components?|ui|hooks?|core|models?|schemas?|api|store)(\/|$)/i;
const DULL = new Set('main init run get set setup index default route routes router columns config props app handler handle render create update delete load save start stop open close read write test meta styles logger log module exports'.split(' '));
const JS = [/^export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|interface|type|enum|abstract\s+class)\s+([A-Za-z_$][\w$]*)/gm, /^export\s*\{([^}]*)\}/gm];
const JVM = [/^\s*(?:public\s+)?(?:static\s+)?(?:final\s+)?(?:abstract\s+)?(?:class|interface|enum|record)\s+(\w+)/gm];
const KINDS = { py: [/^(?:async\s+)?def\s+([A-Za-z]\w*)/gm, /^class\s+([A-Za-z]\w*)/gm], js: JS, jsx: JS, mjs: JS, cjs: JS, ts: JS, tsx: JS, go: [/^func\s+(?:\([^)]*\)\s*)?([A-Z]\w*)/gm, /^type\s+([A-Z]\w*)/gm], rs: [/^pub\s+(?:async\s+)?(?:fn|struct|enum|trait|type)\s+(\w+)/gm], rb: [/^\s*(?:def|class|module)\s+([A-Za-z][\w.]*)/gm], java: JVM, kt: JVM, swift: JVM, cs: JVM, php: JVM, dart: [/^(?:(?:abstract|sealed|final|base|interface)\s+)*(?:class|enum|mixin|extension)\s+([A-Za-z]\w*)/gm] };

function namesIn(file, text) {
  const out = new Set();
  for (const re of KINDS[file.split('.').pop()]) for (const m of text.matchAll(re)) for (const part of m[1].split(',')) {
    const name = /^(?:type\s+)?(?:[\w$]+\s+as\s+)?([A-Za-z$][\w$]*)$/.exec(part.trim())?.[1];
    if (name && !DULL.has(name.toLowerCase())) out.add(name);
  }
  return [...out];
}

export function sourceFiles(root) {
  if (!root) return [];
  try {
    // Same care as in tips.mjs: nothing in the project gets run.
    const r = spawnSync('git', ['-c', 'core.fsmonitor=false', '-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: HERE, encoding: 'utf8', windowsHide: true, timeout: 1500, maxBuffer: 16e6, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
    if (r.status !== 0) return [];
    return [...new Set(r.stdout.split('\0'))].filter(f => SOURCE.test(f) && !SKIP.test(f));
  } catch { return []; }
}
export function codeMap(cwd, now = Date.now, list = null) { // list: the project's code files, when they are known already
  try {
    const root = projectRoot(cwd); if (!root) return '';
    const files = [...(list || sourceFiles(root))];
    if (files.length < SMALL) return '';
    const dir = f => (f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '.'), depth = d => d.split('/').length;
    files.sort((a, b) => SHARED.test(dir(b)) - SHARED.test(dir(a)) || depth(dir(a)) - depth(dir(b)) || (a < b ? -1 : 1));
    const folders = new Map(), seen = new Set(), end = now() + MAX_MS, buf = Buffer.alloc(MAX_READ);
    for (const f of files.slice(0, MAX_FILES)) {
      if (now() > end) break;
      let text = '';
      try {
        const full = path.join(root, f); if (!fs.lstatSync(full).isFile()) continue; // a link could lead out of the project
        const fd = fs.openSync(full, 'r'); try { text = buf.toString('utf8', 0, fs.readSync(fd, buf, 0, MAX_READ, 0)); } finally { fs.closeSync(fd); }
      } catch { continue; }
      if (MADE.test(text.slice(0, 400))) continue;
      const list = folders.get(dir(f)) || []; folders.set(dir(f), list);
      const fresh = namesIn(f, text).filter(n => !seen.has(n)).slice(0, 3); fresh.forEach(n => seen.add(n)); if (fresh.length) list.push(fresh);
    }
    let out = HEAD, left = 0;
    for (const [d, lists] of folders) {
      const names = lists.flatMap(l => (lists.length > 8 ? l.slice(0, 1) : l)); if (!names.length) continue;
      const line = `\n${d}/: ${names.slice(0, 30).join(', ')}${names.length > 30 ? ', ...' : ''}`;
      if (out.length + line.length > MAX_CHARS - 40) left++; else out += line;
    }
    return out === HEAD ? '' : out + (left ? `\n(${left} more folders not listed)` : '');
  } catch { return ''; }
}
