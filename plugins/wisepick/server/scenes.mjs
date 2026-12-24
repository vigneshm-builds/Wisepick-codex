// Clear signs in a message that one particular skill would help. Free and instant: no model reads the message.
// Only unmistakable wording counts. Anything else stays quiet.
import fs from 'node:fs';
import path from 'node:path';

const SCENES = [
  ['ask-matt', /\bmatt( pocock)?('?s)?\b.{0,20}\bskills?\b/],
  ['wait-what', /^(wait,? |sorry,? |hmm,? )?(i('m| am) (lost|confused)|i (don'?t|do not|didn'?t) (understand|get) (this|that|it|you|what you|a word|anything))\b/],
  ['diagnosing-bugs', /\b(bug|error|problem|issue|crash) (is|came|comes|keeps coming) back\b|\bstill (broken|failing|crashing|not working)\b.{0,30}\bafter\b/],
  ['tdd', /\btest[- ]driven\b|\btdd\b|\b(write|add|start with) (the |some |a )?tests? first\b/],
  ['code-review', /\breview (all )?(my|the|these|this) (last |latest |new )?(code|changes?|diff|branch|commits?|work)\b|\bcheck (my|the|these) (code|changes?|diff)\b.{0,20}\bbefore\b/],
  ['implement', /\b(build|implement|do|start|work on|pick up) (the )?(next|first|second|third|last) ticket\b|\bimplement (the|this) (spec|ticket)\b/],
  ['to-tickets', /\b(split|break|divide|cut|turn)\b.{0,40}\b(into|in to|in) (a list of )?(small |smaller |separate |a few )*(tickets?|tasks|issues|steps)\b/],
  ['to-spec', /\b(turn|write|make|put)\b.{0,40}\b(into |as |up )?(a|the) (short |full |written )?(spec|specification|prd)\b(?! (file|test|page|folder))/],
  ['triage', /\btriage\b|\b(sort|go through|look through|clean up)\b.{0,30}\b(open|github|gitlab|new) (issues|bug reports|tickets)\b/],
  ['pr', /\b(write|draft|make|improve)\b.{0,20}\b(pr|pull request|merge request) (description|body|text|message|summary)\b/],
  ['retro', /\bretro(spective)?\b|\bwhat (went wrong|did we learn|can we learn)\b.{0,40}\b(session|chat|time|today|learn)\b/],
  ['handoff', /\b(continue|carry on|finish|pick (this|it) up)\b.{0,30}\b(tomorrow|later|new chat|another chat|next chat)\b|\bhand ?(off|over) (this|the) (chat|work)\b/],
  ['wayfinder', /\b(project|idea|job|feature|this|it)('s| is| feels) (way |much |far )?too (big|large|huge)\b/],
  ['improve-codebase-architecture', /\b(code|codebase|project|app)\b.{0,15}\b(messy|a mess|spaghetti|hard to change)\b|\b(messy|spaghetti) (code|codebase|project)\b|\b(every|each) (small )?change breaks\b/],
  ['to-questionnaire', /\b(ask|questions? for) (my|the|our) (teacher|professor|client|customer|boss|manager|team|friend|teammates?)\b.{0,40}\b(questions?|project|app|about|what)\b/],
  ['prototype', /\b(quick|rough|throwaway) (prototype|mock ?up)\b|\bnot sure (if|whether) (this|the|my) (idea|design|layout)\b/],
  ['research', /\b(read|check|look (up|at|through)|research)\b.{0,20}\b(official |the )(docs|documentation|spec)\b/],
];
export function scene(prompt) {
  if (prompt.length > 600) return null; // long messages often hold pasted text
  const p = prompt.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  return SCENES.find(([, sign]) => sign.test(p))?.[0] || null;
}

// "What skills do I need?" is about WisePick's list, unless it is about a person's own skills.
export const asksForSkills = prompt => prompt.length <= 600 && /\b(what|which|any|suggest|recommend|best|good)\b[^.?!]{0,20}\bskills?\b/i.test(prompt) && !/\b(resume|cv|jobs?|career|interview|employers?|hiring|soft skills|my skills|skills (page|section|list|bar|table))\b/i.test(prompt);

// Matt Pocock's ticket skills need one setup in each project. This is the file that setup writes.
export const isSetUp = root => !root || fs.existsSync(path.join(root, 'docs', 'agents', 'issue-tracker.md'));
