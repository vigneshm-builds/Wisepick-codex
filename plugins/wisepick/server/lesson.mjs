// The lesson at the end of an answer. Nothing is held back: Codex does the job as it was asked, and only then adds a few lines about what it really found.
// Everything here is decided on this computer, from the message alone, so it needs no extra model call.
const WORK = /\b(fix|solve|debug|repair|add|make|build|create|change|update|remove|delete|implement|improve|write|refactor|move|connect|set ?up|finish|clean up|convert|replace|speed up|redesign|deploy|enable|disable|show (the|a|an|all|my|only))\b|\b(i|we)( also| really)?( want| need|'d like| would like)\b(?! (to (know|understand|learn|ask|see (if|how|why|what)|talk|discuss)|help|advice|(an? |some |your )?(\w+ )?(explanation|ideas?|opinions?|advice|summary|list|plan)\b))/; // "I want a history page" asks for work too
const BUG = /\b(fix|solve|debug|repair)\b|\b(crash(es|ed|ing)?|broken|fails?|failing|failed)\b|\b(there('s| is| are)|i('m| am)? (get|got|getting|see|have)|it|gives?|shows?|throws?|has|with|an?|this) (me )?(an? |the |some )?(\w+ )?(bugs?|errors?|issues?|problems?)\b|(\b(not|stopped|stops|won'?t|can'?t|cannot)|n'?t) (work|wrk|wrok|load|open|show|respond|sav|pay|send|updat)\w*/;
// What people see when something is wrong, without the word "bug".
const SEEN = /\b(do(es)?|did) nothing\b|\bnothing happens\b|\b(charged|billed|paid|pay|sent|added|saved|shown|shows?( up)?|appears?|ordered|booked)\b.{0,20}\b(twice|two times|double)\b|\b(is|are|goes|shows?|turns?|stays?) (just |only |all |completely )?(a )?(blank|white|empty|frozen|stuck)\b|\b(disappear|vanish|freez|hang)(e?s|ed|ing)\b|\bforgets?\b|\bgets? (lost|stuck|deleted)\b|\blogs? (me|people|users|them) out\b|\b(can ?not|can'?t|could ?n'?t|unable to) (log|sign) ?(in|on|up)\b|\b(can ?not|can'?t|unable to) (connect|upload|submit|download)\b|\bkeeps? (on )?(loading|spinning|closing|reloading|refreshing|buffering|logging)\b|\bstuck (on )?loading\b|\b(blank|white) (screen|page)\b|\b(screen|page|app|site) (just |all |completely )?(blank|frozen)\b|\bwrong (total|price|date|time|name|number|page|result|answer|score)\b/, NEW = /^(add|make|build|create|write|implement|show|i (want|need))\b/;
const ASKING = /^(what|how|who|which|when(?! (i|the|my|we|you) \w+)|where|is|are|does|do(?! not\b| (?:it|this|that) yourself\b)|did|was|were|should|explain|show me|tell me|list|summari[sz]e|review|describe)\b/; // wants an answer, not a change. "Why does it fail?" does want the cause.
const TINY = /\b(typos?|spelling|rename|heading|title|colou?rs?|wording|comment)\b/;
const EXACT = /\b(only|just) (reply|answer|say|output|return|print|give me)\b|\breply (only )?with\b|\bno (lesson|explanations?|explaining)\b|\b(don'?t|do not|without) explain|\b(json|csv|xml|yaml|sql|code|diff|one word|yes or no) only\b|\b(only|just|nothing but) (the |a |valid |raw )?(json|csv|xml|yaml|sql|code|diff)\b|\b(reply|answer|respond)\b.{0,12}\b(in|with|as) (valid |raw )?(json|csv|xml|yaml)\b/; // a wish about the form of the answer wins
const MONEY = /\b(payments?|pay|checkout|refunds?|billing|(over)?charge[sd]?|charging|billed|paid|paym\w*|payem\w*|stripe|razorpay|paypal|invoices?)\b/;

// The four things that make a request easy to do right. "say" finishes the sentence "their message did not say ...".
export const HABITS = [
  { id: 'goal', title: 'What should happen', say: 'what should happen when it works', sign: /\bshould(n'?t)?\b(?! (just )?work\b)|\bso that\b|\binstead of\b|\bexpect\w*\b|\bso (it|i|they|people|users|you)\b(?!.{0,40}(\b(crash|fail|break|broke|never|cannot|not)|n't))/, loose: /\b(when|whenever|after|if) (i|you|we|they|it|someone|people|a user|users?|customers?|students?|the \w+)\b|"[^"]{3,}"/ },
  { id: 'place', title: 'Where it is', say: 'which page or file it is about', sign: /[\w-]+\.(jsx?|tsx?|mjs|cjs|py|html|css|java|go|rs|json|md|sql|php|vue|svelte|c|cpp|cs|rb|kt|swift|ipynb)\b|\b(?!and\/or\b)[\w-]+\/[\w-]+|(^|\s)@\w|\b(page|screen|tab|form|button|menu|sidebar|header|footer|function|component|endpoint|route|table|folder|module|class|timer|panel|section|box)\b/ },
  { id: 'limits', title: 'What must not change', say: 'what must stay as it is', sign: /(?<!\b(it|that|this|which|works?|happens?|loads?|shows?) )\bonly\b(?! (works?|shows?|loads?|saves?|opens?|adds?|happens?)\b)|\b(without|except|must not|nothing else|no other)\b|\bkeep\b(?! on\b| (?!(every|any)thing|styling|spacing|existing)\w+ing\b)|(?<!\b(i|you|we|they|people|users?|to) )\bleave\b|(?<!\b(i|we|you|they|it|which|that|who|people|\w+s) )\b(don'?t|do not)\b(?! (know|understand|see|get|have|work|load|open|show up|appear|delegat\w*|explain|use (any |an |other |another )*(helpers?|sub-?agents?|agents?|models?))\b)|\b(don'?t|do not|never) (touch|change|edit|modify|remove|delete|break|rename) (the|my|our|any|anything|other|this|that|it)\b|\b(i|we) (don'?t|do not) want\b|(^|[.,;:!?] ?|\bplease )never\b/ },
  { id: 'check', title: 'How to check it', say: 'how to check that it works', sign: /\b(click|press|tap|open|type|enter|refresh|reload|submit|pay|log in|go to|try)\b.{0,60}\b(expect|should (see|get|be|show|stay|keep))|\b(verify|prove|reproduce|make sure(?! (it|this|that|everything) (just )?works?\b)|confirm|run (the )?(build|lint\w*)|screenshots?|(check|test) (it|this|that|them|with|by|if|in|on|the)|(run|add|write|pass|passes|with) (the |a |all |unit |your )*(tests?|checks?))\b/, loose: /\b(click|press|tap|open|type|enter|refresh|reload|submit|pay|log in|go to|try)\b.{0,60}\band (i |you )?(see|get)\b/ },
];
// "Do not delegate." says who does the work, not what the work is.
const WISH = /^((do not|don'?t|never) (delegat\w*|(hand|give|pass) (this|it)\b|use (any |an |other |another )*(helpers?|sub-?agents?|agents?|models?)\b)[^.,;:!?]*|(do|handle) (it|this) yourself|use (astra|sol|luna))[.,;:!]+ */;
const clean = prompt => prompt.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').replace(/^(please|hi|hey|hello|ok|okay|so|and|now|can you|could you|can u|pls)[ ,]+/g, '').replace(/^(please|can you|could you|pls)[ ,]+/, '').trim().replace(WISH, '').replace(/^(please|pls)[ ,]+/, '');
// "Do not write code. What is a loop?" is a question too.
const asking = p => ASKING.test(p) || ASKING.test(p.replace(/^(do not|don'?t)\b[^.!;:]*[.!;:]+ */, ''));
// Wants an answer, or an answer in a fixed form. Nothing to improve there.
export const talk = prompt => { const p = clean(prompt); return !p || asking(p) || EXACT.test(p) || LOOK.test(p) || /^why\b/.test(p); };
// Holds even when there is no lesson.
export const careful = prompt => { const p = clean(prompt); return MONEY.test(p) && !asking(p) && (BUG.test(p) || SEEN.test(p) || WORK.test(p)) ? 'Test payment changes in test mode only, never with a real charge.' : ''; };
// "When I click Save, the score stays at 0" tells what goes wrong. The same words in a wish for something new tell what should happen.
const WRONG = /\b(stays?|still|no longer|wrong|crash\w*)\b/;
export const shown = prompt => { const p = clean(prompt), wrong = BUG.test(p) || SEEN.test(p) || WRONG.test(p); return HABITS.filter(h => h.sign.test(p) || (!wrong && h.loose?.test(p))).map(h => h.id); };
// A few words on the screen: Codex finds them with one search and needs no list of the code.
export const tiny = prompt => { const p = clean(prompt); return p.length <= 90 && /^((change|make|update|set) (the|this|that|my|our|it)|rename|fix|correct)\b/.test(p) && /\b(typos?|spelling|heading|title|colou?rs?|wording)\b/.test(p) && !/\b(page|form|picker|game|screen|when|if|where|add|build|create|new|every|all|not|bugs?|errors?|broken|crash\w*|fail\w*)\b|n't\b/.test(p); };
// "Tell me why it fails" and "do not edit files" want an answer first. "Do not change anything else" is only a limit.
const LOOK = /\b(don'?t|do not|without|never) (edit|chang|touch|modify)\w* (anything|(any |the |my )?(files?|code))\b(?! (else|other|in|on|at|of|for|about|that|which|when|if|style|names?|structure|format\w*))|\b(don'?t|do not) fix (it|this|anything|them)\b(?! (with|by|like|in|using))|\b(no|without) (code |file )?(changes|edits)\b(?! (to|in|on|of|for))|\b(only|just) (investigate|explain|look(?! like)|tell me)\b|\b(stay|keep (it|this)|this is|work) read[- ]only\b|\bread[- ]only (review|check|look|investigation|please)\b/, WHY = /\b(tell me|explain|find out|figure out|show me) (why|what (causes|caused|is causing))\b/, DO = /\b(fix|solve|repair|and (change|update|correct))\b/;
export const looking = prompt => { const p = clean(prompt); return LOOK.test(p); };
export const asksWhy = prompt => { const p = clean(prompt); return LOOK.test(p) || /^why\b/.test(p) || (WHY.test(p) && !DO.test(p)); };
// "The timer keeps running" names no bug and asks for nothing, but somebody who writes it wants it repaired. No list of words covers all of these, so what is left counts as 'maybe', and Codex picks the bullets that fit what it did.
const START = /^(add|make|build|create|change|update|put|let|allow|set|turn|use|give|fix|correct|rename|remove|delete|move|replace|write)\b/;
const OTHER = /^[$\/]|\b(issues?|tickets?|pull requests?)\b|^(why|run|open|start|stop|commit|push|pull|install|continue|go|read|look|find|search (for|the|in|online)|check|test|try|tell|help|teach|compare|plan|think|remember|undo|revert|yes|no|yeah|nope|sure|thanks?|thank|great|good|nice|cool|perfect|looks?|works?|that|that's|you|we|i|i'm|i've|my (exam|teacher|friend|class|college|plan|idea|goal|question)|which|let's|lets)\b|\b(works? (now|fine|well|great|perfectly)|looks? (good|great|fine|nice)|thanks|thank you|for now|never mind)\b/;
// 'bug', 'build', 'maybe', or null when this message does not ask for work.
export function kind(prompt) {
  const p = clean(prompt); if (!p || asking(p) || EXACT.test(p)) return null;
  if (TINY.test(p) && (START.test(p) || /\b(typos?|spelling|wording)\b/.test(p)) && !/\b(bug|error|crash\w*|broken|fail\w*)\b/.test(p)) return null; // nothing to learn from a typo
  return BUG.test(p) || (SEEN.test(p) && !NEW.test(p)) ? 'bug' : WORK.test(p) || /^(put|let|allow|give|set|turn)\b.{8,}/.test(p) ? 'build' : p.split(' ').length >= 4 && !OTHER.test(p) ? 'maybe' : null;
}
const DAY = 86_400_000, PER_DAY = 3;
export const known = (c, id) => { const last = c.habits.slice(-5); return last.length >= 3 && last.filter(h => h.has.includes(id)).length >= 3; };

// Changes c (the coach's memory), and the caller saves it. Returns the text for Codex, or ''.
export function lesson(c, { prompt, chat, first, improved, now = Date.now() }) { // improved: they already saw a clearer version of their message
  const what = kind(prompt); if (!what || (what === 'build' && looking(prompt))) return '';
  const has = shown(prompt), told = c.told[chat] ??= { at: now };
  if (first && !told.asked) { told.asked = 1; c.habits = [...c.habits, { at: now, has }].slice(-20); } // later messages are short because the chat knows the rest, so only the first one says something about how a person asks
  const today = c.lessons.filter(l => now - l.at < DAY);
  if (told.lesson || today.length >= PER_DAY) return '';
  // One habit at a time: the one taught least so far, of those that are missing here and not yet a habit.
  const times = id => c.lessons.filter(l => l.habit === id).length;
  const focus = first ? HABITS.filter(h => !has.includes(h.id) && !known(c, h.id)).sort((a, b) => times(a.id) - times(b.id))[0] : null;
  if (!focus && (what === 'build' || today.some(l => l.bug))) return '';
  told.lesson = 1; c.lessons = [...c.lessons, { at: now, habit: improved ? null : focus?.id || null, bug: what !== 'build' }].slice(-40);
  return words(what, improved ? null : focus, !!careful(prompt), asksWhy(prompt), improved);
}
const FIX = ['- **Cause:** what was wrong and where, only if confirmed.', '- **Find it yourself:** what to click, "Before:" what went wrong, "Now:" what happens. A command only if nothing shows on screen, never your own new test.'], NEWS = ['- **Good to know:** one technical idea behind what you built, using a name from this code.', '- **Check it yourself:** the clicks that show it works. Give a command only if nothing shows on screen.'];
export const words = (what, focus, money, why, later) => [
  'WisePick lesson. First do the whole request as it is, without asking for a better message: find missing details in the project and say in one line what you assumed.',
  ...(why ? ['They want to know why. Explain the cause, and change code only if they also asked for that.'] : what !== 'build' ? ['A short report can fit several problems. Think of what the person sees, also after a refresh or lost connection. Fix what fits their words, and name in one line any other cause you saw and left alone.'] : []),
  ...(money ? ['Test payment changes in test mode only, never with a real charge.'] : []),
  'End this answer with the heading "Learn from this" and these bullets, each one or two short, plain sentences about this job:',
  ...(what === 'bug' ? FIX : what === 'build' ? NEWS : ['If something was wrong:', ...FIX, 'If you built something new instead:', ...NEWS, ...(focus ? ['In both cases:'] : [])]),
  ...(focus ? [`- **Ask better next time:** their message again in at most 35 words, now also saying ${focus.say}. Use only what they could see before you started, such as a page or a button, not the cause or the code.`] : []),
  ...(later ? ['If you ask the person something first, leave the lesson out of that question and add it to the answer that finishes the job.'] : []),
  `Do no extra steps for the lesson. Leave it out if you ${why ? 'found no cause' : 'changed nothing'}, and give it only once in this chat. Never include a password or key.`,
].join('\n');
