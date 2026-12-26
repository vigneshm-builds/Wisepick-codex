// Passwords and keys in text. What matches is never sent to a helper model and never kept in our own files.
const KEYS = String.raw`\b(?:sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|xox[abprs]-[\w-]{10,})`;
const SAID = String.raw`(\b(?:my |the )?[\w-]{0,30}?(?:password|passwd|passcode|api[ _-]?key|secret(?:[ _-]key)?|token)["']?\s*(?:is|to|=|:)\s*["']?)(?!(?:user|req|request|res|response|process|cfg|config|this|self|env|os|data|body|props|state|session|auth|settings|options|params)\??\.)(?=\S*\d)(?=\S*[a-z])[^\s"'<>{}()]{8,}(?=["'\s]|$)`;
// In code, "token = user.token2" only names where the value is.
// "My password is sunflower" has no digit to give it away. Words such as "wrong" or "required" are not passwords.
const TOLD = String.raw`(\b(?:my|our|the|his|her|their) (?:\w+ ){0,2}(?:password|passcode|pin)(?: is|:|=) ?["']?)(?!(?:not|never|always|also|still|too|wrong|correct|incorrect|invalid|valid|missing|forgotten|hidden|visible|shown|empty|weak|strong|case|sent|kept|at|in|on|for|from|the|this|that|what|only|just|\w+ed|\w+ing)\b)[^\s"'<>{}()]{6,}`;
const SECRET = new RegExp(`${KEYS}|-----BEGIN [A-Z ]*PRIVATE KEY|${SAID}|${TOLD}`, 'i');
export const secret = text => SECRET.test(text);
const BLOCK = /-----BEGIN [A-Z ]*PRIVATE KEY[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, ALL_KEYS = new RegExp(KEYS, 'g'), ALL_SAID = new RegExp(SAID, 'gi'), ALL_TOLD = new RegExp(TOLD, 'gi');
// Keeps the number of lines, because notes point at line numbers.
export const redact = text => String(text).replace(BLOCK, m => '[hidden]' + '\n'.repeat(m.split('\n').length - 1)).replace(ALL_KEYS, '[hidden]').replace(ALL_SAID, '$1[hidden]').replace(ALL_TOLD, '$1[hidden]');
