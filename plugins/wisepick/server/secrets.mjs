// Passwords and keys in text. What matches is never sent to a helper model and never kept in our own files.
const KEYS = String.raw`\b(?:sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|xox[abprs]-[\w-]{10,})`;
const SAID = String.raw`(\b(?:my |the )?[\w-]{0,30}?(?:password|passwd|passcode|api[ _-]?key|secret(?:[ _-]key)?|token)["']?\s*(?:is|to|=|:)\s*["']?)(?!(?:user|req|request|res|response|process|cfg|config|this|self|env|os|data|body|props|state|session|auth|settings|options|params)\??\.)(?=\S*\d)(?=\S*[a-z])[^\s"'<>{}()]{8,}(?=["'\s]|$)`;
// In code, "token = user.token2" only names where the value is.
// "My password is sunflower" has no digit to give it away. Words such as "wrong" or "required" are not passwords.
const TOLD = String.raw`(\b(?:my|our|the|his|her|their) (?:\w+ ){0,2}(?:password|passcode|pin)(?: is|:|=) ?["']?)(?!(?:not|never|always|also|still|too|wrong|correct|incorrect|invalid|valid|missing|forgotten|hidden|visible|shown|empty|weak|strong|case|sent|kept|at|in|on|for|from|the|this|that|what|only|just|\w+ed|\w+ing)\b)[^\s"'<>{}()]{6,}`;
// "password=Sunflower" has no digit and no "my". In code the same place often holds a type or another name, so those are left alone.
const GIVEN = String.raw`(\b(?:[\w-]{0,30}[_-])?(?:password|passwd|passcode|passphrase|pwd)["']?\s*[=:]\s*["']?)(?!(?:string|str|text|varchar|char|bool|boolean|int|number|true|false|null|none|nil|undefined|required|optional|hidden|password|passwd|pwd|input|value|hash|hashed|field|wrong|correct|incorrect|invalid|missing|must|should|the|a|an|at|not|is|new|await|user|req|request|props|state|form|data|body|params|config|process|env|self|this)\b)(?:(?<=["'])[^\s"']{4,}(?=["'])|(?<!["'])(?![$%]|[a-z_][\w$]*(?:\??\.[a-z_]|[(\[]))(?:[^\s"'<>{}()\[\],;]|[,;](?=\S)){4,})`;
// A PIN is short, so only digits count, and only after the word itself.
const PIN = String.raw`(\b(?:pin|otp|cvv|cvc)(?: (?:code|number))?["']?(?: is|\s*[=:]) ?["']?)\d{3,8}\b`;
const SECRET = new RegExp(`${KEYS}|-----BEGIN [A-Z ]*PRIVATE KEY|${SAID}|${TOLD}|${GIVEN}|${PIN}`, 'i');
export const secret = text => SECRET.test(text);
const BLOCK = /-----BEGIN [A-Z ]*PRIVATE KEY[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, ALL_KEYS = new RegExp(KEYS, 'g'), ALL_SAID = new RegExp(SAID, 'gi'), ALL_TOLD = new RegExp(TOLD, 'gi'), ALL_GIVEN = new RegExp(GIVEN, 'gi'), ALL_PIN = new RegExp(PIN, 'gi');
// Keeps the number of lines, because notes point at line numbers.
export const redact = text => String(text).replace(BLOCK, m => '[hidden]' + '\n'.repeat(m.split('\n').length - 1)).replace(ALL_KEYS, '[hidden]').replace(ALL_SAID, '$1[hidden]').replace(ALL_TOLD, '$1[hidden]').replace(ALL_GIVEN, '$1[hidden]').replace(ALL_PIN, '$1[hidden]');
