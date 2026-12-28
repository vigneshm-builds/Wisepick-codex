// Clear signs in a message that one particular skill would help. Free and instant: no model reads the message.
// Only unmistakable wording counts. Anything else stays quiet.
import fs from 'node:fs';
import path from 'node:path';

const SCENES = [
  ['ask-matt', /\bmatt( pocock)?('?s)?\b.{0,20}\bskills?\b/],
  ['wait-what', /^(wait,? |sorry,? |hmm,? )?(i('m| am) (lost|confused)|i (don'?t|do not|didn'?t) (understand|get) (what you|you|a word|anything|(this|that|it)( at all)?[.!?]*$))/],
  ['diagnosing-bugs', /\b(bug|error|problem|issue|crash) (is|came|comes|keeps coming) back\b|\bstill (broken|failing|crashing|not working)\b.{0,30}\bafter\b/],
  ['tdd', /\btest[- ]driven\b|\btdd\b|\b(write|add|start with) (the |some |a )?tests? first\b/],
  ['code-review', /\breview (all )?(my|the|these|this) (last |latest |new )?(code|changes?|diff|branch|commits?|work)\b|\bcheck (my|the|these) (code|changes?|diff)\b.{0,20}\bbefore\b/],
  ['implement', /\b(build|implement|do|start|work on|pick up) (the )?(next|first|second|third|last) ticket\b|\bimplement (the|this) (spec|ticket)\b/],
  ['to-tickets', /\b(split|break|divide|cut|turn)\b.{0,40}\b(into|in to|in) (a list of )?(small |smaller |separate |a few )*(tickets?|tasks|issues|small steps)\b/],
  ['to-spec', /\b(turn|write|make|put)\b.{0,40}\b(into |as |up )?(a|the) (short |full |written )?(spec|specification|prd)\b(?! (file|test|page|folder))/],
  ['triage', /\btriage\b|\b(sort|go through|look through|clean up)\b.{0,30}\b(open|github|gitlab|new) (issues|bug reports|tickets)\b/],
  ['pr', /\b(write|draft|make|improve)\b.{0,20}\b(pr|pull request|merge request) (description|body|text|message|summary)\b/],
  ['retro', /\bretrospective\b|\b(do|run|hold) a retro\b|\bretro (on|of) (this|the|our)\b|\bwhat (went wrong|did we learn|can we learn)\b.{0,40}\b(session|chat|time|today|learn)\b/],
  ['handoff', /\b(continue|carry on|finish|pick (this|it) up)\b.{0,30}\b(tomorrow|new chat|another chat|next chat)\b|\bhand ?(off|over) (this|the) (chat|work)\b/],
  ['wayfinder', /\b(project|idea|job|feature)('s| is| feels) (way |much |far )?too (big|large|huge)\b/],
  ['improve-codebase-architecture', /\b(code|codebase|project) (is|gets|got|feels|has become) (so |very |really |too )?(messy|a mess|spaghetti|hard to change)\b|\b(messy|spaghetti) (code|codebase)\b|\b(every|each) (small )?change breaks\b/],
  ['to-questionnaire', /\bi (need|want|have|should|must)\b.{0,20}\bask (my|the|our) (teacher|professor|client|customer|boss|manager|team|friend|teammates?)\b|\bquestions? (for|to ask) (my|the|our) (teacher|professor|client|customer|boss|manager|team|friend|teammates?)\b/],
  ['prototype', /\b(quick|rough|throwaway) (prototype|mock ?up)\b|\bnot sure (if|whether) (this|the|my) (idea|design|layout)\b/],
  ['research', /\b(read|check|look (up|at|through)|research)\b.{0,20}\b(official |the )(docs|documentation)\b/],
  // One kind of job, named in clear words.
  ['stripe-best-practices', /\b(add|use|with|set ?up|integrate|connect|accept|take)\b.{0,30}\bstripe\b(?! (of|pattern|background|colou?r|on)\b)/],
  ['create-readme', /\b(write|create|make|generate|improve|rewrite)\b.{0,20}\bread ?me\b(?! (page|button|link|section|badge))/],
  ['seo-audit', /\bseo\b(?! (page|title|field|column|tag|button)\b)|\b(find|show|appear|rank)\w*\b.{0,25}\b(on|in) (google|search engines)\b/],
  ['ci-cd-and-automation', /\bgithub actions?\b(?! (menu|button))|\b(set ?up|add|create) (a )?ci(\/cd)?\b|\brun (the |my |all )?tests (automatically|on every (push|commit|change))\b/],
  ['deploy-to-vercel', /\bdeploy\b.{0,40}\bvercel\b|\bvercel\b.{0,20}\bdeploy\b/],
  ['playwright-cli', /\bplaywright\b.{0,30}\btests?\b|\b(browser|e2e|end[- ]to[- ]end) tests?\b/],
  ['gsap-core', /\bgsap\b/],
  ['phaser-core', /\bphaser\b|\b(make|build|create)\b (a|an|my) (\w+ ){0,2}(2d|platformer|arcade) game\b/],
  ['flutter-apply-architecture-best-practices', /\b(build|create|make|start|organi[sz]e|structure)\b.{0,30}\bflutter\b/],
  ['expo-native-ui', /\b(build|create|make|start|design)\b.{0,30}\b(expo|react native)\b/],
  ['accessibility-engineering', /\b(accessibility|a11y|wcag|screen readers?)\b(?! (page|menu|button|link|statement|tab)\b)/],
  ['web-design-guidelines', /\b(review|check|audit) (my|the|this|our) (ui|page|design|site|website|layout)\b(?! (load|works?|number|count|title|link|for (errors|bugs)))/],
  ['animate', /\banimations? (is|are|feels?|looks?) (too |very |so |a bit )?(slow|stiff|laggy|jumpy|choppy|janky|cheap)\b|\b(add|make) (some |small |smooth |nice )*(micro-?interactions|animations)\b/],
  ['performance-optimization', /\b(app|site|website|page|dashboard|list|game|code|query|script)( (is|are|feels?|gets?|loads?|runs?|became))+ (so |too |very |really |a bit )?(slow(ly)?|laggy)\b|\bmake\b.{0,30}\b(load |run )?faster\b|\bspeed up (the|my|this|our)\b|\b(improve|optimi[sz]e)\b.{0,20}\b(performance|loading time|load time|speed)\b/],
];
export function scene(prompt) {
  if (prompt.length > 600) return null; // long messages often hold pasted text
  const p = prompt.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  // "Do not add tests first" is the opposite of a sign.
  return SCENES.find(([, sign]) => { const m = sign.exec(p); return m && !/\b(do not|don'?t|never|no need to|without) (\w+ ){0,2}$/.test(p.slice(0, m.index)); })?.[0] || null;
}

// "What skills do I need?" is about WisePick's list, unless it is about a person's own skills.
const ASKS = /\b(what|which|any)( \w+){0,2} skills?\b.{0,15}\b(i|we|you)\b|\b(what|which) skills?\b.{0,20}\b(fit|help|useful|good|best)\b.{0,8}\bhere\b|\b(suggest|recommend)\b( \w+){0,3} skills?\b.{0,8}\b(here|to use|(this|my) (project|app|repo|task))\b/i;
const NOT_ASKS = /^\s*(show|list|display|add|make|build|create|fix)\b|\b(resume|cv|jobs?|career|interview|employers?|hiring|soft skills|my skills|skills (page|section|list|bar|table))\b/i;
export const asksForSkills = prompt => prompt.length <= 600 && ASKS.test(prompt) && !NOT_ASKS.test(prompt);

// Matt Pocock's ticket skills need one setup in each project. This is the file that setup writes.
export const hasDesign = root => !!root && ['DESIGN.md', 'design.md', 'docs/DESIGN.md'].some(f => fs.existsSync(path.join(root, f)));
export const isSetUp = root => !root || fs.existsSync(path.join(root, 'docs', 'agents', 'issue-tracker.md'));

// Superpowers is a careful but costly set of skills that WisePick does not hold. Codex can install it, so a clear request to do that makes Codex say first what it costs.
const NAMED = /\bobra\/superpowers\b|\bsuperpowers (plugins?|skills?|pack)\b/i; // surely the plugin, whatever else the message is about
const GET_IT = /\b(install|enable|download|set ?up|turn on|activate|clone)\b((?!\buse\b)[^?!\n]){0,60}\bsuperpowers\b|\b(add|get)\b((?!\buse\b)[^?!\n]){0,40}(\bobra\/superpowers\b|\bsuperpowers (plugins?|skills?|pack)\b)|\b(add|get)\b( me)?( the)?( full| whole)? superpowers( (to|for|in|on|from) (codex|chatgpt|here|this|my (codex|app|project))\b.*| please| now)?\W*$/i;
const NOT_IT = /\b(uninstall|remove|disable|delete|don'?t|do not|never|instead of|without|should i|what (is|are|does)|is it|how much|worth|skip)\b|superpowers\/(tree|blob)\/|WisePick skill/i;
const STORY = /\b(hero|player|character|enemy|enemies|game|comic|story)\b/i;
export function wantsSuperpowers(prompt) {
  const p = prompt.replace(/[\u2018\u2019]/g, "'").trim();
  return p.length <= 600 && GET_IT.test(p) && !NOT_IT.test(p) && (NAMED.test(p) || !STORY.test(p));
}
