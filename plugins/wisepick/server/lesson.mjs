// The lesson at the end of an answer. Nothing is held back: Codex does the job as it was asked, and only then adds a few lines about what it really found.
// Everything here is decided on this computer, from the message alone, so it needs no extra model call.
const WORK = /\b(fix|solve|debug|repair|add|make|build|create|change|update|remove|delete|implement|improve|write|refactor|move|connect|set ?up|finish|clean up|convert|replace|speed up|redesign|deploy|enable|disable|show (the|a|an|all|my|only))\b|\b(i|we)( also| really)?( want| need|'d like| would like)\b(?! (to (know|understand|learn|ask|see (if|how|why|what)|talk|discuss)|help|advice|(an? |some |your )?(\w+ )?(explanation|ideas?|opinions?|advice|summary|list|plan)\b))/; // "I want a history page" asks for work too
const BUG = /\b(fix|solve|debug|repair)\b|\b(crash(es|ed|ing)?|broken|fails?|failing|failed)\b|\b(there('s| is| are)|i('m| am)? (get|got|getting|see|have)|it|gives?|shows?|throws?|has|with|an?|this) (me )?(an? |the |some )?(\w+ )?(bugs?|errors?|issues?|problems?)\b|(\b(not|stopped|stops|won'?t|can'?t|cannot)|n'?t) (work|wrk|wrok|load|open|show|respond|sav|pay|send|updat)\w*/;
// What people see when something is wrong, without the word "bug".
const SEEN = /\b(do(es)?|did) nothing\b|\bnothing happens\b|\b(charged|billed|paid|pay|sent|added|saved|shown|shows?( up)?|appears?|ordered|booked)\b.{0,20}\b(twice|two times|double)\b|\b(is|are|goes|shows?|turns?|stays?) (just |only |all |completely )?(a )?(blank|white|empty|frozen|stuck)\b|\b(disappear|vanish|freez|hang)(e?s|ed|ing)\b|\bforgets?\b|\bgets? (lost|stuck|deleted)\b|\blogs? (me|people|users|them) out\b|\b(can ?not|can'?t|could ?n'?t|unable to) (log|sign) ?(in|on|up)\b|\b(can ?not|can'?t|unable to) (connect|upload|submit|download)\b|\bkeeps? (on )?(loading|spinning|closing|reloading|refreshing|buffering|logging)\b|\bstuck (on )?loading\b|\b(blank|white) (screen|page)\b|\b(screen|page|app|site) (just |all |completely )?(blank|frozen)\b|\bwrong (total|price|date|time|name|number|page|result|answer|score)\b/, NEW = /^(add|make|build|create|write|implement|show|i (want|need))\b/;
const ASKING = /^(what|how|who|which|when|where|is|are|does|do|did|was|were|should|explain|show me|tell me|list|summari[sz]e|review|describe)\b/; // wants an answer, not a change. "Why does it fail?" does want the cause.
const TINY = /\b(typos?|spelling|rename|heading|title|colou?rs?|wording|comment)\b/;
const EXACT = /\b(only|just) (reply|answer|say|output|return|print|give me)\b|\breply (only )?with\b|\bno (lesson|explanations?|explaining)\b|\b(don'?t|do not|without) explain|\b(json|csv|xml|yaml|sql|code|diff|one word|yes or no) only\b|\b(only|just|nothing but) (the |a |valid |raw )?(json|csv|xml|yaml|sql|code|diff)\b|\b(reply|answer|respond)\b.{0,12}\b(in|with|as) (valid |raw )?(json|csv|xml|yaml)\b/; // a wish about the form of the answer wins
const MONEY = /\b(payments?|pay|checkout|refunds?|billing|(over)?charge[sd]?|charging|billed|paid|paym\w*|payem\w*|stripe|razorpay|paypal|invoices?)\b/;

// The four things that make a request easy to do right. "say" finishes the sentence "their message did not say ...".
export const HABITS = [
  { id: 'goal', title: 'What should happen', say: 'what should happen when it works', sign: /\bshould(n'?t)?\b(?! (just )?work\b)|\bso (that|it|i|they|people|users|you)\b|\binstead of\b|\bexpect\w*\b|\berror (code )?\d|\b(when|whenever|after|if) (i|you|we|they|it|someone|people|a user|users?|customers?|students?|the \w+)\b|"[^"]{3,}"/ },
  { id: 'place', title: 'Where it is', say: 'which page or file it is about', sign: /[\w-]+\.(jsx?|tsx?|mjs|cjs|py|html|css|java|go|rs|json|md|sql|php|vue|svelte|c|cpp|cs|rb|kt|swift|ipynb)\b|\b(?!and\/or\b)[\w-]+\/[\w-]+|(^|\s)@\w|\b(page|screen|tab|form|button|menu|sidebar|header|footer|function|component|endpoint|route|table|folder|module|class|timer|panel|section|box)\b/ },
  { id: 'limits', title: 'What must not change', say: 'what must stay as it is', sign: /\b(only|don'?t|do not|never|without|keep|leave|except|must not|nothing else|no other)\b/ },
  { id: 'check', title: 'How to check it', say: 'how to check that it works', sign: /\b(click|press|tap|open|type|enter|refresh|reload|submit|pay|log in|go to|try)\b.{0,60}\b(expect|should (see|get|be|show|stay|keep)|and (i |you )?(see|get)\b)|\b(verify|prove|reproduce|make sure(?! (it|this|that|everything) (just )?works?\b)|confirm|run (it|the)|screenshots?|(check|test) (it|this|that|them|with|by|if|in|on|the)|(run|add|write|pass|passes|with) (the |a |all |unit |your )*(tests?|checks?))\b/ },
];
const clean = prompt => prompt.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').replace(/^(please|hi|hey|hello|ok|okay|so|and|now|can you|could you|can u|pls)[ ,]+/g, '').replace(/^(please|can you|could you|pls)[ ,]+/, '').trim();
// Holds even when there is no lesson.
export const careful = prompt => { const p = clean(prompt); return MONEY.test(p) && !ASKING.test(p) && (BUG.test(p) || SEEN.test(p) || WORK.test(p)) ? 'Test payment changes in test mode only, never with a real charge.' : ''; };
export const shown = prompt => { const p = clean(prompt); return HABITS.filter(h => h.sign.test(p)).map(h => h.id); };
// "Tell me why it fails" and "do not edit files" want an answer first. "Do not change anything else" is only a limit.
const LOOK = /\b(don'?t|do not|without|never) (edit|chang|touch|modify)\w* (anything|(any |the |my )?(files?|code))\b(?! (else|other|in|on|at|of|for|about|that|which|when|if|style|names?|structure|format\w*))|\b(don'?t|do not) fix (it|this|anything|them)\b(?! (with|by|like|in|using))|\b(no|without) (code |file )?(changes|edits)\b(?! (to|in|on|of|for))|\b(only|just) (investigate|explain|look(?! like)|tell me)\b|\b(stay|keep (it|this)|this is|work) read[- ]only\b|\bread[- ]only (review|check|look|investigation|please)\b/, WHY = /\b(tell me|explain|find out|figure out|show me) (why|what (causes|caused|is causing))\b/, DO = /\b(fix|solve|repair|and (change|update|correct))\b/;
export const looking = prompt => { const p = clean(prompt); return LOOK.test(p); };
export const asksWhy = prompt => { const p = clean(prompt); return LOOK.test(p) || /^why\b/.test(p) || (WHY.test(p) && !DO.test(p)); };
// 'bug', 'build', or null when this message does not ask for work.
export function kind(prompt) {
  const p = clean(prompt); if (!p || ASKING.test(p) || EXACT.test(p)) return null;
  if (TINY.test(p) && !/\b(bug|error|crash\w*|broken|fail\w*)\b/.test(p)) return null; // nothing to learn from a typo
  return BUG.test(p) || (SEEN.test(p) && !NEW.test(p)) ? 'bug' : WORK.test(p) ? 'build' : null;
}
const DAY = 86_400_000, PER_DAY = 3;
export const known = (c, id) => { const last = c.habits.slice(-5); return last.length >= 3 && last.filter(h => h.has.includes(id)).length >= 3; };

// Changes c (the coach's memory), and the caller saves it. Returns the text for Codex, or ''.
export function lesson(c, { prompt, chat, first, now = Date.now() }) {
  const what = kind(prompt); if (!what || (what === 'build' && looking(prompt))) return '';
  const has = shown(prompt), told = c.told[chat] ??= { at: now };
  if (first && !told.asked) { told.asked = 1; c.habits = [...c.habits, { at: now, has }].slice(-20); } // later messages are short because the chat knows the rest, so only the first one says something about how a person asks
  const today = c.lessons.filter(l => now - l.at < DAY);
  if (told.lesson || today.length >= PER_DAY) return '';
  // One habit at a time: the one taught least so far, of those that are missing here and not yet a habit.
  const times = id => c.lessons.filter(l => l.habit === id).length;
  const focus = first ? HABITS.filter(h => !has.includes(h.id) && !known(c, h.id)).sort((a, b) => times(a.id) - times(b.id))[0] : null;
  if (!focus && (what === 'build' || today.some(l => l.bug))) return '';
  told.lesson = 1; c.lessons = [...c.lessons, { at: now, habit: focus?.id || null, bug: what === 'bug' }].slice(-40);
  return words(what, focus, !!careful(prompt), asksWhy(prompt));
}
export const words = (what, focus, money, why) => [
  'WisePick lesson. First do the whole request as it is, without asking for a better message: find missing details in the project and say in one line what you assumed.',
  ...(why ? ['They want to know why. Explain the cause, and change code only if they also asked for that.'] : what === 'bug' ? ['A short report can fit several problems. Think of what the person sees, also after a refresh or lost connection. Fix what fits their words, and name in one line any other cause you saw and left alone.'] : []),
  ...(money ? ['Test payment changes in test mode only, never with a real charge.'] : []),
  'End this answer with the heading "Learn from this" and these bullets, each one or two short, plain sentences about this job:',
  ...(what === 'bug' ? ['- **Cause:** what was wrong and where, only if confirmed.', '- **Find it yourself:** the clicks that show the problem. Give a command only if nothing shows on screen, never a test you just wrote.']
    : ['- **Good to know:** one technical idea behind what you built, using a name from this code.', '- **Check it yourself:** the clicks that show it works. Give a command only if nothing shows on screen.']),
  ...(focus ? [`- **Ask better next time:** their message again in at most 35 words, now also saying ${focus.say}. Use only what they could see before you started, such as a page or a button, not the cause or the code.`] : []),
  `Do no extra steps for the lesson. Leave it out if you ${why ? 'found no cause' : 'changed nothing'}, and out of every later answer in this chat. Never include a password or key.`,
].join('\n');
