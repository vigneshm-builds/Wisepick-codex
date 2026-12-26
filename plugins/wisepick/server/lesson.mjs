// The lesson at the end of an answer. Nothing is held back: Codex does the job as it was asked, and only then adds a few lines about what it really found.
// Everything here is decided on this computer, from the message alone, so it needs no extra model call.
const WORK = /\b(fix|solve|debug|repair|add|make|build|create|change|update|remove|delete|implement|improve|write|refactor|move|connect|set ?up|finish|clean up|convert|replace|speed up|redesign|deploy)\b/;
const BUG = /\b(fix|solve|debug|repair)\b|\b(crash(es|ed|ing)?|broken|fails?|failing|failed)\b|\b(there('s| is| are)|i('m| am)? (get|got|getting|see|have)|it|gives?|shows?|throws?|has|with|an?|this) (me )?(an? |the |some )?(\w+ )?(bugs?|errors?|issues?|problems?)\b|(\b(not|stopped|stops|won'?t|can'?t|cannot)|n'?t) (work|load|open|show|respond|sav|pay|send|updat)\w*/;
const ASKING = /^(what|how|who|which|when|where|is|are|does|do|did|was|were|should|explain|show me|tell me|list|summari[sz]e|review|describe)\b/; // wants an answer, not a change. "Why does it fail?" does want the cause.
const TINY = /\b(typos?|spelling|rename|heading|title|colou?rs?|wording|comment)\b/;
const EXACT = /\b(only|just) (reply|answer|say|output|return|print|give me)\b|\breply (only )?with\b|\bno (lesson|explanations?|explaining)\b|\b(don'?t|do not|without) explain/; // a wish about the form of the answer wins
const MONEY = /\b(payments?|pay|checkout|refunds?|billing|charge[sd]?|charging|stripe|razorpay|paypal|invoices?)\b/;

// The four things that make a request easy to do right. "say" finishes the sentence "their message did not say ...".
export const HABITS = [
  { id: 'goal', title: 'What should happen', say: 'what should happen when it works', sign: /\bshould(n'?t)?\b|\bso (that|it|i|they|people|users|you)\b|\binstead of\b|\bexpect\w*\b|\berror (code )?\d|\b(when|whenever|after|if) (i|you|we|they|it|someone|people|a user|users?|customers?|students?|the \w+)\b|"[^"]{3,}"/ },
  { id: 'place', title: 'Where it is', say: 'which page or file it is about', sign: /[\w-]+\.(jsx?|tsx?|mjs|cjs|py|html|css|java|go|rs|json|md|sql|php|vue|svelte|c|cpp|cs|rb|kt|swift|ipynb)\b|\b(?!and\/or\b)[\w-]+\/[\w-]+|(^|\s)@\w|\b(page|screen|tab|form|button|menu|sidebar|header|footer|function|component|endpoint|route|table|folder|module|class|timer|panel|section|box)\b/ },
  { id: 'limits', title: 'What must not change', say: 'what must stay as it is', sign: /\b(only|don'?t|do not|never|without|keep|leave|except|must not|nothing else|no other)\b/ },
  { id: 'check', title: 'How to check it', say: 'how to check that it works', sign: /\b(tests?|verify|check|prove|reproduce|make sure|confirm|run (it|the)|screenshot)\b/ },
];
const clean = prompt => prompt.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').replace(/^(please|hi|hey|hello|ok|okay|so|and|now|can you|could you|can u|pls)[ ,]+/g, '').replace(/^(please|can you|could you|pls)[ ,]+/, '').trim();
export const shown = prompt => { const p = clean(prompt); return HABITS.filter(h => h.sign.test(p)).map(h => h.id); };
// 'bug', 'build', or null when this message does not ask for work.
export function kind(prompt) {
  const p = clean(prompt); if (!p || ASKING.test(p) || EXACT.test(p)) return null;
  if (TINY.test(p) && !/\b(bug|error|crash\w*|broken|fail\w*)\b/.test(p)) return null; // nothing to learn from a typo
  return BUG.test(p) ? 'bug' : WORK.test(p) ? 'build' : null;
}
const DAY = 86_400_000, PER_DAY = 3;
export const known = (c, id) => { const last = c.habits.slice(-5); return last.length >= 3 && last.filter(h => h.has.includes(id)).length >= 3; };

// Changes c (the coach's memory), and the caller saves it. Returns the text for Codex, or ''.
export function lesson(c, { prompt, chat, first, now = Date.now() }) {
  const what = kind(prompt); if (!what) return '';
  const has = shown(prompt), told = c.told[chat] ??= { at: now };
  if (first && !told.asked) { told.asked = 1; c.habits = [...c.habits, { at: now, has }].slice(-20); } // later messages are short because the chat knows the rest, so only the first one says something about how a person asks
  const today = c.lessons.filter(l => now - l.at < DAY);
  if (told.lesson || today.length >= PER_DAY) return '';
  // One habit at a time: the one taught least so far, of those that are missing here and not yet a habit.
  const times = id => c.lessons.filter(l => l.habit === id).length;
  const focus = first ? HABITS.filter(h => !has.includes(h.id) && !known(c, h.id)).sort((a, b) => times(a.id) - times(b.id))[0] : null;
  if (!focus && (what === 'build' || today.some(l => l.bug))) return '';
  told.lesson = 1; c.lessons = [...c.lessons, { at: now, habit: focus?.id || null, bug: what === 'bug' }].slice(-40);
  return words(what, focus, MONEY.test(clean(prompt)));
}
export const words = (what, focus, money) => [
  'WisePick lesson. First do the whole request as it is. Do not hold work back and do not ask the person to write it better: when a detail is missing, find it in the project, choose the safest reading, and say in one line what you assumed.',
  ...(money ? ['Check payment changes in test mode only, never with a real charge.'] : []),
  'When the work is finished, end your final answer with the heading "Learn from this" and these bullets. Each is one or two short, plain sentences for a student, about what you really found or changed here:',
  ...(what === 'bug' ? ['- **Cause:** what was wrong and where. Only if you confirmed it.', '- **Find it yourself:** one thing to open, click or run in this project that shows the problem.']
    : ['- **Good to know:** one technical idea behind what you built, using a name from this code.', '- **Check it yourself:** one thing to open, click or run to see that it works.']),
  ...(focus ? [`- **Ask better next time:** their message again in at most 35 words. Theirs may not have said ${focus.say}, so make the new one say that. Use only what they could see or know before you started, such as a page, a button or what they clicked, not the cause or the code you found.`] : []),
  'Do no extra steps for the lesson. Leave it out if you found and changed nothing. Never put a password or key in it.',
].join('\n');
