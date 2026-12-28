// Picks at most one skill for a job, only from the skills that are already on this computer. Codex pays for every page it reads,
// so ordinary small jobs get none, and a skill that would hold the work up or uses a lot is only named to the person (coach.mjs).
import { find, hint, pathOf, where } from './skills.mjs';
import { hasDesign } from './scenes.mjs';
import { projectRoot } from './tips.mjs';
import { kind as jobKind, tiny } from './lesson.mjs';

const NEW_PAGE = ['design-taste-frontend', 'frontend-design', 'impeccable', 'ui-ux-pro-max'], SCREEN = ['impeccable', 'frontend-design', 'design-taste-frontend', 'ui-ux-pro-max'];
export const DESIGN = new Set(NEW_PAGE);
const NEED = { security: ['security-and-hardening'], database: ['supabase-best-practices'], react: ['react-best-practices'], video: ['hyperframes', 'remotion-best-practices'], slides: ['frontend-slides'], diagram: ['diagram-design'], research: ['last30days'], write: ['humanizer'], skills: ['find-skills'], git: ['git-workflow-and-versioning'], debug: ['systematic-debugging'], code: ['ponytail'] };
const EASY = ['video', 'slides', 'diagram', 'research', 'write', 'skills']; // a skill helps here even when the job is easy
// Not in here on purpose: skills that ask many questions, that need a setup in each project, that use a lot, or that the person starts as a way of working.
const SCENE = new Set(['code-review', 'diagnosing-bugs', 'tdd', 'pr', 'performance-optimization', 'stripe-best-practices', 'accessibility-engineering', 'flutter-apply-architecture-best-practices', 'expo-native-ui', 'phaser-core', 'seo-audit', 'create-readme', 'ci-cd-and-automation', 'deploy-to-vercel', 'playwright-cli', 'web-design-guidelines', 'gsap-core', 'animate']);
export const byItself = id => SCENE.has(id) || DESIGN.has(id) || Object.values(NEED).some(l => l.includes(id));

const low = t => t.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const NOT = /\b(no|without( any)?|(don'?t|do not|never) (use|open|read)( any| a)?) (other )?skills?\b/;
const CHOSEN = /\$[a-z]|\b(use|using|with|follow|open)\b.{0,25}\bskills?\b|\b(install|add|get|set ?up)\b.{0,50}\bskills?\b|\b(use|using|with|follow)\b.{0,30}\b(taste|impeccable|ui[ -]ux[ -]pro[ -]max|(anthropic'?s? )?frontend[ -]design|ponytail|hyperframes?|remotion|humanizer|playwright)\b/; // the person named one, or wants to add one
// A question gets an answer, and taking something away or dropping an idea needs no guide.
const TALK = /^\W*(?:(?:hi|hey|hello|ok|okay|so|and|but|please)\W+)*(what|why|how|when|where|who|which|is|are|do|does|did|should|tell me|explain|show me|delete|remove|rename|move|undo|revert)\b|\b(forget|leave|drop) (that|this|the) (idea|page|design|plan)\b/;
const PART = /\b(add|put|move|change|make|place)\b (a|an|the|this|that|one|another) ((?!page|site|website|screen|dashboard)[\w-]+ ){0,4}(button|link|icon|label|tooltip|heading|title|counter|badge|text|colou?r|logo)s?\b/; // one piece of a page
const WORD = '(?:(?!(?:on|in|to|for|at|of|from|with|that|which|and|or|into|inside)\\b)[\\w-]+ ){0,4}?', A = '(?:an?|another|my|our|new|two|three|some|the) ';
const PAGE = new RegExp(`\\b(?:add|build|create|make|design|code)(?: me| us)? ${A}${WORD}(?:landing page|home ?page|web ?site|web ?page|web ?app|portfolio|site|page|screen|dashboard)s?\\b(?!'| (?:number|count|title|view counter|load|loads|work|works|faster|quick|online|public|live|name|link)\\b)`);
const FRESH = new RegExp(`\\b(?:build|create|make|design|code)(?: me| us)? ${A}${WORD}(?:landing page|home ?page|web ?site|portfolio|site)\\b`);
const NICER = /\b(redesign|restyle)\b|\b(look|looks)\b.{0,12}\b(better|nicer|modern|professional|beautiful|cleaner|bad|ugly|boring|cheap|messy|cramped|plain|old)\b|\b(ugly|boring|cramped) (page|site|website|screen|design|layout|app)\b|\bimprove (the |my |our |this )?(ui|design|look|layout)\b/;

// j: what the check found (full: Luna read the message; without it only clear words count). Returns { id, title, path } or null.
export function pick({ prompt, j, full = false, cwd = '' }) {
  const p = low(prompt), short = p.length <= 600; if (!p || tiny(prompt) || NOT.test(p) || CHOSEN.test(p) || TALK.test(p)) return null;
  const first = ids => { for (const id of ids) { const path = where(id) && pathOf(id); if (path) return { id, title: find(id).title, path }; } return null; };
  if (j.scene) return SCENE.has(j.scene) ? first([j.scene]) : null;
  if (j.stuck) return first(['diagnosing-bugs', 'systematic-debugging']);
  const nicer = short && NICER.test(p), bug = jobKind(prompt) === 'bug' && !nicer, page = short && PAGE.test(p);
  const real = full && j.steps === 'many' && j.work !== 'basic';
  if (!bug && j.need !== 'security' && !EASY.includes(j.need) && (nicer || page || (j.need === 'ui' && (real || !full) && (j.big || !(short && PART.test(p)))))) {
    const root = projectRoot(cwd); // a project with its own design rules keeps them. Impeccable works from that file, the others bring a look of their own
    return first(root && hasDesign(root) ? ['impeccable'] : (short && FRESH.test(p)) || (full && j.big) ? NEW_PAGE : SCREEN);
  }
  if (!NEED[j.need]) return null;
  if (EASY.includes(j.need)) return first(NEED[j.need]);
  if (j.need === 'security') return !full || real ? first(NEED.security) : null;
  if (j.need === 'debug') return j.work === 'hard' ? first(NEED.debug) : null; // an ordinary bug needs no extra reading
  if (j.need === 'code') return real && j.big ? first(NEED.code) : null;
  return real ? first(NEED[j.need]) : null;
}
export const order = (s, helper) => { const extra = hint(find(s.id)); return [
  `WisePick: the skill "${s.id}" fits this job. ${helper ? `Do not open it yourself: name ${s.path} in the helper's task.` : `Read ${s.path} before you start.`} Of its other files, read only what this job needs, and nothing twice. Start no helpers or extra checks because of it, set nothing up for it, and do not question the person for it: the work must not wait. If it does not fit after all, leave it and do the job.`,
  'Open no second skill for the same purpose. What the person asked for and the project\'s own rules come first.', extra].filter(Boolean).join(' '); };
export const told = s => `Codex is asked to use your skill "${s.id}" for this job. If you do not want that, write "no skills" in your message.`;
