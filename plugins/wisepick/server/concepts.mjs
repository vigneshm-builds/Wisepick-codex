// The ideas a beginner meets again and again. Codex picks the one the job really used, after doing the job.
// "say" is the simple explanation, so it stays right and easy. "sign" only finds likely ones from the message, as a hint.
import { tailLines } from './chat.mjs';

export const CONCEPTS = [
  { name: 'Frontend and backend', say: 'the frontend is what you see, the backend works behind it, like the dining room and kitchen of a restaurant', sign: /\b(front ?end|back ?end|servers?|full ?stack)\b/ },
  { name: 'HTML, CSS and JavaScript', say: 'they give a page its structure, its look and its actions, like the walls, paint and electricity of a house', sign: /\b(web ?(site|page)s?|landing|portfolio|html|css|styl\w+|fonts?|dark ?mode|theme|animations?)\b/ },
  { name: 'Component', say: 'a part of a page that you build once and use in many places, like a building block', sign: /\b(components?|nav ?bar|header|footer|side ?bar|cards?|buttons?|menu|pop ?up|modal|slider|carousel)\b/ },
  { name: 'Event', say: 'something happens, such as a click, and code answers it, like somebody opening the door when the bell rings', sign: /\b(buttons?|click\w*|tap\w*|press\w*|drag\w*|scroll\w*|keyboard|shortcuts?)\b/ },
  { name: 'State', say: 'what the app remembers right now, like the score during a game', sign: /\b(forgets?|refresh\w*|reset\w*|counter|timer|score|cart|toggle|dark ?mode|selected|quiz|game|total)\b/ },
  { name: 'Browser storage', say: 'a small memory in this browser on this device only, like a note on your own desk', sign: /\b(forgets?|refresh\w*|remember\w*|local ?storage|offline|close the (tab|browser)|dark ?mode)\b/ },
  { name: 'Database', say: 'an ordered place that keeps data after the app closes, like a filing cabinet', sign: /\b(databases?|db|sql|supabase|firebase|mongo\w*|tables?|store the|sav(e|es|ing)|history|records?|orders?|todos?|to-do)\b/ },
  { name: 'API', say: 'an agreed way for two programs to ask each other for something, like a waiter who carries orders to the kitchen', sign: /\b(apis?|fetch\w*|weather|maps?|connect\w*|integrat\w*|stripe|razorpay|payments?|endpoint|chat ?bot|ai)\b/ },
  { name: 'Waiting for data', say: 'some answers arrive later, so the page has to show that it is waiting, like food you ordered', sign: /\b(load\w*|spin\w*|slow|stuck|fetch\w*|async|await|blank)\b/ },
  { name: 'Login and permissions', say: 'login proves who you are, permissions decide what you may open, like an ID card and a set of keys', sign: /\b(log ?ins?|sign ?(in|up)|auth\w*|accounts?|users?|admin|roles?|passwords?)\b/ },
  { name: 'Input checking', say: 'the app looks at what people type before it uses it, like a ticket check at the door', sign: /\b(forms?|validat\w*|inputs?|email|submit\w*|fields?|upload\w*)\b/ },
  { name: 'Secret keys', say: 'passwords for programs that stay out of the code, like a house key you do not leave in the door', sign: /\b(api keys?|secrets?|tokens?|\.env|env)\b/ },
  { name: 'Function', say: 'a set of steps with a name that you can use again, like a recipe', sign: /\b(functions?|calculat\w*|convert\w*|total|sum|average|percent\w*|scripts?)\b/ },
  { name: 'Condition', say: 'the code chooses what to do, like taking an umbrella only if it rains', sign: /\b(if|only when|unless|hide|disable|allow|limit|at least|at most|discount)\b/ },
  { name: 'List and loop', say: 'the same steps for every item, like putting a stamp on each letter', sign: /\b(lists?|every|each|all|items?|products?|search|filter\w*|sort\w*|tables?|gallery)\b/ },
  { name: 'Responsive design', say: 'the layout fits itself to each screen, like water in any glass', sign: /\b(responsive|mobile|phones?|tablets?|small screens?|cut off)\b/ },
  { name: 'Route', say: 'an address that leads to one page of the app, like a room number', sign: /\b(routes?|routing|404|links?|new page|pages|urls?|navigat\w*)\b/ },
  { name: 'Error message', say: 'it says what went wrong and often where, like a warning light in a car', sign: /\b(errors?|crash\w*|exception|undefined|null|fail\w*|npm)\b/ },
  { name: 'Edge case', say: 'an unusual situation the code did not expect, such as an empty list, like a very tall guest at a low door', sign: /\b(sometimes|empty|wrong|twice|zero|negative|only the|same time)\b/ },
  { name: 'Package', say: 'code that others wrote and you can use, like buying a wheel and not making one', sign: /\b(install|npm|pip|packages?|librar\w+|dependenc\w+|tailwind|bootstrap)\b/ },
  { name: 'Automatic test', say: 'a small program that checks your app for you after each change, like tasting before you serve', sign: /\b(tests?|testing|jest|vitest|pytest)\b/ },
  { name: 'Git commit', say: 'a saved point of your project that you can go back to, like saving in a game', sign: /\b(git|github|commit|push|branch|undo)\b/ },
  { name: 'Putting an app online', say: 'your app runs on a computer that everybody can reach, like opening the door of a shop', sign: /\b(deploy\w*|online|host\w*|publish|vercel|netlify|domain|go live)\b/ },
  { name: 'Cache', say: 'a copy kept for speed that can be out of date, like yesterday\'s newspaper', sign: /\b(cach\w*|old version|not updat\w*|still shows?|speed up|faster)\b/ },
  { name: 'Refactoring', say: 'making code tidier without changing what it does, like tidying a kitchen', sign: /\b(refactor\w*|clean ?up|tidy|unused|duplicate\w*|messy)\b/ },
];
// Codex uses its own names too: "Event handlers", "Input validation". Those count as the same idea.
const ALSO = { 'Event': /^event/, 'Input checking': /validation|^input/, 'State': /\bstate\b/, 'Browser storage': /local ?storage|browser (storage|memory)/, 'Database': /database/, 'Component': /component/, 'API': /\bapis?\b/, 'Waiting for data': /async|loading/, 'Login and permissions': /log ?in|authentication|authorization|permission/, 'Secret keys': /secret|api key|environment variable/, 'Function': /^functions?$/, 'Condition': /condition/, 'List and loop': /\bloops?\b|^lists?$/, 'Responsive design': /responsive|media quer/, 'Route': /\brout(e|es|ing)\b/, 'Error message': /error (message|handling)/, 'Edge case': /edge case/, 'Package': /package|librar|dependenc/, 'Automatic test': /\btest/, 'Git commit': /\bgit\b|commit|version control/, 'Putting an app online': /deploy|hosting/, 'Cache': /cach/, 'Refactoring': /refactor/, 'Frontend and backend': /front ?end|back ?end|client and server/, 'HTML, CSS and JavaScript': /\bcss\b|\bhtml\b/ };
const same = (a, b) => a.toLowerCase().replace(/s\b/g, '') === b.toLowerCase().replace(/s\b/g, '');
// Up to two likely ideas that were not explained yet, read from the message.
export const hints = (prompt, taught = []) => { const p = String(prompt).toLowerCase(); return CONCEPTS.filter(c => c.sign.test(p) && !taught.some(t => same(t, c.name) || ALSO[c.name].test(t.toLowerCase()))).slice(0, 2); };

// Which ideas were already explained in this chat: Codex writes them as "Big idea: Name".
const IDEA = /Big idea:[\s*]*([A-Za-z][A-Za-z ,'\/-]{1,38}[A-Za-z])/g;
export function explained(file) {
  const out = [];
  for (const l of tailLines(file, 2e6)) {
    if (!l.includes('Big idea:') || !/"role":\s*"assistant"|"agent_message"/.test(l.slice(0, 400))) continue;
    for (const m of l.matchAll(IDEA)) if (m[1] !== 'NAME') out.push(m[1].trim());
  }
  return out;
}
export function remember(old = [], more = []) {
  const all = [...old]; for (const n of more) if (!all.some(t => same(t, n))) all.push(n);
  return all.slice(-60);
}
