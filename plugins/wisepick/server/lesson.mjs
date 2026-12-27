// The lesson at the end of an answer. Nothing is held back: Codex does the job as it was asked, and only then adds a few lines about what it really found.
// Everything here is decided on this computer, from the message alone, so it needs no extra model call.
const WORK = /\b(fix|solve|debug|repair|add|make|build|create|change|update|remove|delete|implement|improve|write|refactor|move|connect|set ?up|finish|clean up|convert|replace|speed up|redesign|deploy|enable|disable|show (the|a|an|all|my|only))\b|\b(i|we)( also| really)?( want| need|'d like| would like)\b(?! (to (know|understand|learn|ask|see (if|how|why|what)|talk|discuss)|help|advice|(an? |some |your )?(\w+ )?(explanation|ideas?|opinions?|advice|summary|list|plan)\b))/; // "I want a history page" asks for work too
const BUG = /\b(fix|solve|debug|repair)\b|\b(crash(es|ed|ing)?|broken|fails?|failing|failed)\b|\b(there('s| is| are)|i('m| am)? (get|got|getting|see|have)|it|gives?|shows?|throws?|has|with|an?|this) (me )?(an? |the |some )?(\w+ )?(bugs?|errors?|issues?|problems?)\b|(\b(not|stopped|stops|won'?t|can'?t|cannot)|n'?t) (work|wrk|wrok|load|open|show|respond|sav|pay|send|updat)\w*/;
// What people see when something is wrong, without the word "bug".
const SEEN = /\b(do(es)?|did) nothing\b|\bnothing happens\b|\b(charged|billed|paid|pay|sent|added|saved|shown|shows?( up)?|appears?|ordered|booked)\b.{0,20}\b(twice|two times|double)\b|\b(is|are|goes|shows?|turns?|stays?) (just |only |all |completely )?(a )?(blank|white|empty|frozen|stuck)\b|\b(disappear|vanish|freez|hang)(e?s|ed|ing)\b|\bforgets?\b|\bgets? (lost|stuck|deleted)\b|\blogs? (me|people|users|them) out\b|\b(can ?not|can'?t|could ?n'?t|unable to) (log|sign) ?(in|on|up)\b|\b(can ?not|can'?t|unable to) (connect|upload|submit|download)\b|\bkeeps? (on )?(loading|spinning|closing|reloading|refreshing|buffering|logging)\b|\bstuck (on )?loading\b|\b(blank|white) (screen|page)\b|\b(screen|page|app|site) (just |all |completely )?(blank|frozen)\b|\bwrong (total|price|date|time|name|number|page|result|answer|score)\b|\bkeeps (on )?\w+ing\b|\b(won'?t|doesn'?t|does not|will not|can'?t|cannot) (stop|start|close|end|finish|scroll|go away|turn off|reset|disappear|move|fit)\b|\bnever (stops|starts|closes|ends|finishes|loads|shows|appears|updates|changes|saves|moves|opens|resets|goes away)\b|\b(just|only) (spins|blinks|flickers|sits there)\b|\bspins forever\b|\bnothing (works|happens|loads|shows)\b|\b(never|sometimes|barely|hardly) works\b|\bworks (only|sometimes)\b|^only .{3,40} works\b|\b(is|looks) a mess\b|\b(is|are|looks?|comes?( out)?) (wrong|incorrect|cut off|upside down|messed up|off (the )?screen)\b|\b(covers|overlaps|hides) (the|my|over|on|with|up)\b/, NEW = /^(add|make|build|create|write|implement|show|i (want|need))\b/;
const ASKING = /^(what|how|who|which|when(?! (i|the|my|we|you) \w+)|where|is|are|does|do(?! not\b| (?:it|this|that) yourself\b)|did|was|were|should|explain|show me|tell me|list|summari[sz]e|review|describe)\b/; // wants an answer, not a change. "Why does it fail?" does want the cause.
const TINY = /\b(typos?|spelling|rename|heading|title|colou?rs?|wording|comments?(?! (box|section|form|feature|system|field|button|list|area|page|thread)))\b/;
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
// Telling about the project, or that it works now, asks for nothing.
const ABOUT = /^(this|it|my|the|our)\b( (first|new|whole|little))*( (project|app|site|website|web ?page|game|code|program|thing))?( is|'s| are| was) (my|our|for|about|made|written|built|called|based|(a|an) [^.,;]{0,40}\b(project|app|site|website|game|store|shop|blog|quiz|tool|program|list|assignment|homework)\b)/, FINE = /\b(worked|works)( (this time|now|again|today|finally|at last|great|fine|well))?$|^(it|that|this|everything|all)( is|'s| are)?( all)? (worked|works|fine|good|ok|okay|done|ready|finished|perfect|fixed)\b/;
// "Only the first button works" and "this app is a mess" are complaints, whatever they look like.
const LIMIT = /\b(only|never|nothing|none|nobody|not|no|sometimes|half|barely|hardly|still|but|except|until|unless|when|if|mess|too|blank|empty|wrong|slow|bad|ugly|weird|broken|please)\b|n't\b/;
const ADMIN = /\bwisepick\b|^\W*((hi|hello|hey|good (morning|afternoon|evening))\b.{0,12})?$/i;
// 'bug', 'build', 'maybe', or null when this message does not ask for work.
// "make the heading blue and add a counter": the second half is a real job, unless it is tiny too.
const also = p => { const m = /(?:\b(?:and|then|also|plus)|,)\s+(?:also\s+|then\s+)?(?:add|build|create|implement)\s+(.{4,})/.exec(p); return !!m && !TINY.test(m[1]) && !/\b(comma|dot|full stop|space|spaces|letter|emoji|period)\b/.test(m[1]); };
export function kind(prompt) {
  const p = clean(prompt); if (!p || asking(p) || EXACT.test(p)) return null;
  if (TINY.test(p) && (START.test(p) || /\b(typos?|spelling|wording)\b/.test(p)) && !/\b(bug|error|crash\w*|broken|fail\w*)\b/.test(p)) return also(p) ? 'build' : null; // nothing to learn from a typo
  return BUG.test(p) || (SEEN.test(p) && !NEW.test(p)) ? 'bug' : WORK.test(p) || /^(put|let|allow|give|set|turn)\b.{8,}/.test(p) ? 'build' : p.split(' ').length >= 4 && !OTHER.test(p) && (LIMIT.test(p) || (!ABOUT.test(p) && !FINE.test(p))) ? 'maybe' : null;
}
const DAY = 86_400_000, PER_DAY = 3;
export const known = (c, id) => { const last = c.habits.slice(-5); return last.length >= 3 && last.filter(h => h.has.includes(id)).length >= 3; };

// Changes c (the coach's memory), and the caller saves it. Returns the text for Codex, or ''.
// every: a full lesson when there is more to learn, and one or two sentences after every other job.
export function lesson(c, o) {
  const full = fullLesson(c, o); if (full || !o.every) return full;
  const what = kind(o.prompt); if (!what || looking(o.prompt)) return '';
  return short(what, !!careful(o.prompt), asksWhy(o.prompt));
}
function fullLesson(c, { prompt, chat, first, improved, now = Date.now() }) { // improved: they already saw a clearer version of their message
  const what = kind(prompt);
  // Opening the panel, "hi" or "this is my first project" is not a request yet, so the next message still counts as the first one.
  if (!what && first && (ADMIN.test(prompt) || ABOUT.test(clean(prompt)))) (c.told[chat] ??= { at: now }).start = 1;
  if (!what || (what === 'build' && looking(prompt))) return '';
  const has = shown(prompt), told = c.told[chat] ??= { at: now };
  if (told.start) { first = true; delete told.start; }
  if (first && !told.asked) { told.asked = 1; c.habits = [...c.habits, { at: now, has }].slice(-20); } // later messages are short because the chat knows the rest, so only the first one says something about how a person asks
  if (told.lesson && (!told.maybe || what === 'maybe')) return '';
  const past = told.maybe ? c.lessons.filter(l => l.at !== told.maybe) : c.lessons; // that message may have been no request at all, so a clear one still gets its lesson
  const today = past.filter(l => now - l.at < DAY);
  if (today.length >= PER_DAY) return '';
  // One habit at a time: the one taught least so far, of those that are missing here and not yet a habit.
  const times = id => past.filter(l => l.habit === id).length;
  const focus = first || told.maybe ? HABITS.filter(h => !has.includes(h.id) && !known(c, h.id)).sort((a, b) => times(a.id) - times(b.id))[0] : null;
  if (!focus && (what === 'build' || today.some(l => l.bug))) return '';
  told.lesson = 1; if (what === 'maybe') told.maybe = now; else delete told.maybe;
  c.lessons = [...past, { at: now, habit: improved ? null : focus?.id || null, bug: what !== 'build' }].slice(-40);
  return words(what, improved ? null : focus, !!careful(prompt), asksWhy(prompt), improved);
}
// "Now" is a promise. Codex often cannot open the app, and then it only knows what should happen.
const SEEN_NOW = '"Before:" what went wrong, "Now:" only if you saw it run, otherwise "What should happen:".';
const FIX = ['- **Cause:** what was wrong and where, only if confirmed.', `- **Try it yourself:** what to click, ${SEEN_NOW}`], NEWS = ['- **How it works:** one technical idea behind what you built, using a name from this code.', '- **Try it yourself:** the clicks that show it works.'];
const WHY_ONLY = ['- **Cause:** what is wrong and where, only if confirmed.', '- **See it yourself:** what to click to see the problem. Say it is fixed only if you fixed it.'];
const EITHER = ['- **Cause:** what was wrong and where, only if confirmed. For something new instead **How it works:** one technical idea behind it.', `- **Try it yourself:** what to click. For a repair also ${SEEN_NOW}`];
export const short = (what, money, why) => [
  'WisePick short lesson. Do the whole request first.',
  ...(money ? ['Test payment changes in test mode only, never with a real charge.'] : []),
  `Then end this answer with "**Learn from this:**" and one or two short sentences for somebody who has never coded, in everyday words, about what they can see: ${why || what === 'bug' ? 'the cause you confirmed, and the sign that would have shown it to them' : what === 'build' ? 'a choice you made for them and why, or one idea behind it, with a name from this code' : 'for a repair the cause you confirmed, for something new a choice you made for them and why'}. Pick what helps in their next job and is new in this chat.`,
  `Do no extra steps for it. Leave it out if you ${why ? 'found no cause' : 'changed nothing'} or if there is nothing real to learn. Never include a password or key.`,
].join('\n');
// Once per chat, because it stays in the chat. The form a person asks for always wins.
export const STYLE = [
  'WisePick answer style, for every answer in this chat. A form the person asks for comes first.',
  '- The person may be new to coding. Use plain words, and explain a technical word the first time.',
  '- Start with the result in one or two sentences, not with your steps. Then how to see it. Say what you did not check.',
  '- Some choices are theirs, even if the request sounds complete: putting something online, what costs money or needs an account, which service, login or database to use, where data is kept, and what is hard to undo. Before you do one, stop and give two or three options, what each means for them, and the one you recommend. Then wait. If they already named one, or told you to decide, go on with that. Repairs, ordinary features and saving in the browser are not such choices: just do them.',
  '- Decide small things yourself and say so in one line.',
  '- After a job, name one or two useful next steps, before any "Learn from this".',
].join('\n');
export const wantsForm = prompt => EXACT.test(clean(prompt));
export const words = (what, focus, money, why, later) => [
  'WisePick lesson. First do the whole request as it is, without asking for a better message: find missing details in the project and say in one line what you assumed.',
  ...(why ? ['They want to know why. Explain the cause, and change code only if they also asked for that.'] : what !== 'build' ? ['A short report can fit several problems. Think of what the person sees, also after a refresh or lost connection. Fix what fits their words, and name in one line any other cause you saw and left alone.'] : []),
  ...(money ? ['Test payment changes in test mode only, never with a real charge.'] : []),
  'End this answer with the heading "Learn from this" and these bullets, each one or two short sentences in everyday words:',
  ...(why ? WHY_ONLY : what === 'bug' ? FIX : what === 'build' ? NEWS : EITHER),
  ...(focus ? [`- **A useful detail next time:** their message again in at most 35 words, now also saying ${focus.say}. Use only what they saw before you started, not the cause or the code.`] : []),
  ...(later ? ['If you ask the person something first, leave the lesson out of that question and add it to the answer that finishes the job.'] : []),
  `Do no extra steps for the lesson. Leave it out if you ${why ? 'found no cause' : 'changed nothing'}, or if this chat already has one. A command only if nothing shows on screen, never your own new test. Never include a password or key.`,
].join('\n');
