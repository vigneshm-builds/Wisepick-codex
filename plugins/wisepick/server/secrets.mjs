// Passwords and keys in text. What matches is never sent to a helper model and never kept in our own files.
const KEYS = String.raw`\b(?:sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|xox[abprs]-[\w-]{10,})`;
const SAID = String.raw`(\b(?:my |the )?(?:password|passcode|api[ _-]?key|secret key|token)\s*(?:is|to|=|:)\s*["']?)(?=\S*\d)(?=\S*[a-z])[^\s"'<>{}()]{8,}(?=["'\s]|$)`;
const SECRET = new RegExp(`${KEYS}|-----BEGIN [A-Z ]*PRIVATE KEY|${SAID}`, 'i');
export const secret = text => SECRET.test(text);
const BLOCK = /-----BEGIN [A-Z ]*PRIVATE KEY[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, ALL_KEYS = new RegExp(KEYS, 'g'), ALL_SAID = new RegExp(SAID, 'gi');
// Keeps the number of lines, because notes point at line numbers.
export const redact = text => String(text).replace(BLOCK, m => '[hidden]' + '\n'.repeat(m.split('\n').length - 1)).replace(ALL_KEYS, '[hidden]').replace(ALL_SAID, '$1[hidden]');
