// Before 2.0 this mod was called Token Saver. The only place with its old names, so an update carries everything over and leaves no second copy.
import fs from 'node:fs';
import path from 'node:path';
export const OLD = { market: 'token-saver-local', id: 'token-saver@token-saver-local', data: 'token-saver-data', folder: 'TokenSaver', plugin: 'token-saver', skillMark: '.token-saver.json' };
export const isOld = config => config.includes(OLD.market);
// Our marks in config.toml and AGENTS.md get the new name. After that, the normal code finds and replaces them.
export const adopt = t => t.replaceAll('# added by token-saver', '# added by wisepick').replace(/<!-- token-saver(-rules)?:(begin|end) -->/g, '<!-- wisepick$1:$2 -->');
// Codex keeps the old hook's trust in config.toml after the plugin is gone.
export const dropOld = t => t.split(/^(?=\[)/m).filter(s => !s.split('\n')[0].includes(OLD.id)).join('');
// Copies settings, progress and history. A file that already exists under the new name is newer, so it stays.
export function copyData(home, to) {
  const from = path.join(home, OLD.data); let n = 0;
  if (!fs.existsSync(from)) return 0;
  fs.cpSync(from, to, { recursive: true, force: false, errorOnExist: false, filter: f => { if (path.basename(f) === 'hook-last.json') return false; if (!fs.existsSync(path.join(to, path.relative(from, f)))) n++; return true; } });
  return n;
}
